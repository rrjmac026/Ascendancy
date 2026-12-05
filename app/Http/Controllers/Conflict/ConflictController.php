<?php

namespace App\Http\Controllers\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Exceptions\GameRuleException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Conflict\DeclareConflictRequest;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Models\World\District;
use App\Services\Conflict\ArmyService;
use App\Services\Conflict\ConflictService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Models\Conflict\ConflictEvent;
use App\Services\Conflict\DistrictIncomeService;
use App\Services\Conflict\ConflictProcessor;
use App\Services\Core\GameSettings;


class ConflictController extends Controller
{
    public function index(Request $request, ConflictService $service, DistrictIncomeService $income): Response
    {
        $character = $request->user()->character;

        $mine = FactionMembership::with(['faction', 'rank'])
            ->where('active_character_id', $character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();
        $isLeader = $mine !== null && ($mine->rank?->level ?? 0) >= FactionRank::LEADER_LEVEL;

        $relations = ['attacker:id,name,slug', 'defender:id,name,slug', 'district:id,name', 'winner:id,name'];

        $all = $request->query('scope') === 'all';
        $mineOnly = fn ($q) => $mine !== null
            ? $q->where(fn ($w) => $w->where('attacker_faction_id', $mine->faction_id)->orWhere('defender_faction_id', $mine->faction_id))
            : $q->whereRaw('1 = 0');

        $open = Conflict::with($relations)
            ->where('status', '!=', ConflictStatus::Resolved->value)
            ->when(! $all, $mineOnly)
            ->orderBy('starts_at')
            ->get();

        $recent = Conflict::with($relations)
            ->where('status', ConflictStatus::Resolved->value)
            ->when(! $all, $mineOnly)
            ->orderByDesc('resolved_at')
            ->limit(10)
            ->get();

        $hasOpen = $mine !== null && $open->contains(
            fn (Conflict $c) => in_array($mine->faction_id, [$c->attacker_faction_id, $c->defender_faction_id], true),
        );

        $districts = District::where('city_id', $character->city_id)->orderBy('name')->get();
        $influence = DistrictInfluence::with('faction:id,name')
            ->whereIn('district_id', $districts->pluck('id')->all())
            ->where('points', '>', 0)
            ->orderByDesc('points')
            ->get()
            ->groupBy('district_id');

        $blocked = match (true) {
            $mine === null => 'Join or found a faction to take part in conflicts.',
            ! $isLeader => 'Only your faction leader can declare a conflict.',
            $hasOpen => 'Your faction is already in a conflict.',
            default => null,
        };

        $targets = $mine
            ? Faction::where('id', '!=', $mine->faction_id)->orderBy('name')->get()
                ->filter(fn (Faction $f) => $f->type->playerCreatable())
                ->map(fn (Faction $f) => ['slug' => $f->slug, 'name' => $f->name, 'stake' => $service->stakeFor($f)])
                ->values()
            : [];

        return Inertia::render('conflicts/index', [
            'open' => $open->map(fn (Conflict $c) => $this->row($c))->values(),
            'recent' => $recent->map(fn (Conflict $c) => $this->row($c))->values(),
            'districts' => $districts->map(function (District $d) use ($influence, $income) {
                $rows = $influence[$d->id] ?? collect();
                $top = $rows->first();
                $tied = $top !== null && $rows->count() > 1 && $rows->get(1)->points === $top->points;

                return [
                    'slug' => $d->slug,
                    'name' => $d->name,
                    'leaders' => $rows->take(3)->map(fn (DistrictInfluence $i) => [
                        'faction_name' => $i->faction->name,
                        'points' => $i->points,
                    ])->values(),
                    // Who gets paid each hour, and how much. Null when nobody leads or the top is tied.
                    'pays' => $top !== null && ! $tied
                        ? ['faction_name' => $top->faction->name, 'amount' => $income->incomeFor($top->points)]
                        : null,
                ];
            })->values(),
            'targets' => $targets,
            'my_faction' => $mine ? ['slug' => $mine->faction->slug, 'name' => $mine->faction->name, 'is_leader' => $isLeader] : null,
            'can_declare' => $blocked === null,
            'blocked_reason' => $blocked,
            'declare_cost' => $service->declarationCost(),
            'scope' => $all ? 'all' : 'mine',
        ]);
    }

    public function store(DeclareConflictRequest $request, ConflictService $service): RedirectResponse
    {
        $data = $request->validated();
        $character = $request->user()->character;

        $mine = FactionMembership::with('faction')
            ->where('active_character_id', $character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();
        if ($mine === null) {
            throw new GameRuleException('Join or found a faction first.');
        }

        $conflict = $service->declare(
            $character,
            $mine->faction,
            Faction::where('slug', $data['target'])->firstOrFail(),
            District::where('slug', $data['district'])->firstOrFail(),
            $data['idempotency_key'],
        );

        return redirect()->route('conflicts.show', $conflict)->with('status', 'Conflict declared. Prepare your forces.');
    }

    public function show(Request $request, Conflict $conflict, ArmyService $army, ConflictProcessor $processor, GameSettings $settings): Response
    {
        // Move the war forward right now, so the fight is live without waiting for the scheduler.
        if ($conflict->status !== ConflictStatus::Resolved) {
            $processor->process($conflict->id);
            $conflict->refresh();
        }

        $character = $request->user()->character;
        $conflict->load(['attacker:id,name,slug', 'defender:id,name,slug', 'district:id,name', 'winner:id,name']);

        $membership = FactionMembership::where('character_id', $character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();

        $side = null;
        if ($membership !== null) {
            $side = match ($membership->faction_id) {
                $conflict->attacker_faction_id => 'attacker',
                $conflict->defender_faction_id => 'defender',
                default => null,
            };
        }

        $eligible = $side !== null
            && ($membership->joined_at === null || ! $membership->joined_at->greaterThan($conflict->created_at));
        $phase = $conflict->phase();

        $contributions = ConflictContribution::with(['character:id,name', 'faction:id,name'])
            ->where('conflict_id', $conflict->id)
            ->orderByDesc('points')
            ->get();
        $own = $contributions->firstWhere('character_id', $character->id);
        $down = $own !== null && $own->hp !== null && $own->hp <= 0;

        return Inertia::render('conflicts/show', [
            'conflict' => $this->detail($conflict),
            'me' => [
                'side' => $side,
                'can_fight' => $eligible && $phase === 'active' && ! $down,
                'hp' => $own?->hp,
                'max_hp' => $own?->max_hp,
                'down' => $down,
                'energy_cost' => (int) $settings->get('conflict.action_energy_cost', 10),
                'points' => (int) ($own?->points ?? 0),
                'actions' => (int) ($own?->actions ?? 0),
            ],
            'army' => $army->panel($character, $conflict),
            'contributors' => $contributions->take(10)->map(fn (ConflictContribution $c) => [
                'character_name' => $c->character->name,
                'faction_name' => $c->faction->name,
                'points' => $c->points,
                'actions' => $c->actions,
                'is_me' => $c->character_id === $character->id,
            ])->values(),
            'feed' => $this->feed($conflict)
        ]);
    }

    public function fight(Request $request, Conflict $conflict, ConflictService $service): RedirectResponse
    {
        $result = $service->fight($request->user()->character, $conflict);

        $msg = "You earned {$result['points']} points for your side.";
        if ($result['kills'] > 0) {
            $msg .= " Your attack took out {$result['kills']} enemy troops.";
        }

        return back()->with('status', $msg);
    }

        public function battle(Request $request, Conflict $conflict, ConflictProcessor $processor): Response
    {
        if ($conflict->status !== ConflictStatus::Resolved) {
            $processor->process($conflict->id);
            $conflict->refresh();
        }

        $conflict->load(['attacker:id,name,slug', 'defender:id,name,slug', 'district:id,name', 'winner:id,name']);

        $membership = FactionMembership::where('character_id', $request->user()->character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();

        $side = match ($membership?->faction_id) {
            $conflict->attacker_faction_id => 'attacker',
            $conflict->defender_faction_id => 'defender',
            default => null,
        };

        return Inertia::render('conflicts/battle', [
            'conflict' => $this->detail($conflict),
            'feed' => $this->feed($conflict),
            'my_side' => $side,
        ]);
    }

    /** @return array<string, mixed> */
    private function detail(Conflict $conflict): array
    {
        return [
            'id' => $conflict->id,
            'district' => $conflict->district->name,
            'phase' => $conflict->phase(),
            'seconds_left' => $conflict->secondsLeft(),
            'attacker' => [
                'slug' => $conflict->attacker->slug,
                'name' => $conflict->attacker->name,
                'score' => $conflict->attacker_score,
                'troops' => $conflict->attacker_troops,
            ],
            'defender' => [
                'slug' => $conflict->defender->slug,
                'name' => $conflict->defender->name,
                'score' => $conflict->defender_score,
                'troops' => $conflict->defender_troops,
            ],
            'winner_name' => $conflict->winner?->name,
            'summary' => $conflict->summary,
        ];
    }

    /** @return \Illuminate\Support\Collection<int, array<string, mixed>> */
    private function feed(Conflict $conflict)
    {
        return ConflictEvent::with('character:id,name')
            ->where('conflict_id', $conflict->id)
            ->orderByDesc('id')
            ->limit(15)
            ->get()
            ->map(fn (ConflictEvent $e) => [
                'id' => $e->id,
                'kind' => $e->kind,
                'side' => $e->side,
                'attacker_lost' => $e->attacker_lost,
                'defender_lost' => $e->defender_lost,
                'character_name' => $e->character?->name,
                'created_at' => $e->created_at?->toIso8601String(),
            ])
            ->values();
    }

    /** @return array<string, mixed> */
    private function row(Conflict $c): array
    {
        // After resolution the survivors go back to their reserves, so the live counters are 0.
        // The summary keeps how many were left standing.
        $resolved = $c->status === ConflictStatus::Resolved;
        $summary = is_array($c->summary) ? $c->summary : [];

        return [
            'id' => $c->id,
            'attacker' => ['slug' => $c->attacker->slug, 'name' => $c->attacker->name],
            'defender' => ['slug' => $c->defender->slug, 'name' => $c->defender->name],
            'district' => $c->district->name,
            'phase' => $c->phase(),
            'seconds_left' => $c->secondsLeft(),
            'attacker_troops' => (int) ($resolved ? ($summary['attacker_troops_left'] ?? 0) : $c->attacker_troops),
            'defender_troops' => (int) ($resolved ? ($summary['defender_troops_left'] ?? 0) : $c->defender_troops),
            'attacker_score' => $c->attacker_score,
            'defender_score' => $c->defender_score,
            'winner_name' => $c->winner?->name,
        ];
    }
}