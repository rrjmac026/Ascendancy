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
use App\Services\Conflict\ConflictProcessor;
use App\Services\Conflict\ConflictService;
use App\Services\Conflict\DistrictIncomeService;
use App\Services\Conflict\WarRosterService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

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

    public function show(Request $request, Conflict $conflict, ConflictProcessor $processor, WarRosterService $roster): Response
    {
        $character = $request->user()->character;

        // Only advance the war when it can actually change state, and at most once
        // every 2s per conflict, so many viewers/pollers don't stack up on the same lock.
        // (Before starts_at the processor does nothing; the scheduler remains the backstop.)
        if ($conflict->status !== ConflictStatus::Resolved && $conflict->phase() !== 'preparation') {
            if (Cache::add("conflict-tick:{$conflict->id}", 1, 2)) {
                $processor->process($conflict->id);
                $conflict->refresh();
            }
        }

        $conflict->load(['attacker:id,name,slug', 'defender:id,name,slug', 'district:id,name', 'winner:id,name']);
        $phase = $conflict->phase();

        // Odds are public once the war has started (power is snapshotted by then).
        // The rosters themselves stay hidden until it's over.
        $odds = null;
        if ($phase !== 'preparation') {
            $sums = ConflictContribution::query()
                ->where('conflict_id', $conflict->id)
                ->where('in_roster', true)
                ->selectRaw('faction_id, COUNT(*) as fighters, COALESCE(SUM(points), 0) as power')
                ->groupBy('faction_id')
                ->get()
                ->keyBy('faction_id');

            $a = $sums->get($conflict->attacker_faction_id);
            $d = $sums->get($conflict->defender_faction_id);
            $aCount = (int) ($a->fighters ?? 0);
            $dCount = (int) ($d->fighters ?? 0);

            $chance = match (true) {
                $aCount === 0 && $dCount === 0 => null,
                $aCount === 0 => 0.0,
                $dCount === 0 => 100.0,
                default => $roster->attackerChance((int) $a->power, (int) $d->power),
            };

            $odds = $chance === null ? null : [
                'attacker' => round($chance, 1),
                'defender' => round(100 - $chance, 1),
            ];
        }

        $contributors = [];
        if ($phase === 'resolved') {
            $contributors = ConflictContribution::with(['character:id,name', 'faction:id,name'])
                ->where('conflict_id', $conflict->id)
                ->where('in_roster', true)
                ->orderByDesc('points')
                ->limit(10)
                ->get()
                ->map(fn (ConflictContribution $c) => [
                    'character_name' => $c->character->name,
                    'faction_name' => $c->faction->name,
                    'points' => $c->points,
                    'is_me' => $c->character_id === $character->id,
                ])
                ->values();
        }

        return Inertia::render('conflicts/show', [
            'conflict' => $this->detail($conflict),
            'roster' => $roster->panel($character, $conflict),
            'odds' => $odds,
            'contributors' => $contributors,
        ]);
    }

    public function join(Request $request, Conflict $conflict, WarRosterService $roster): RedirectResponse
    {
        $roster->join($request->user()->character, $conflict);

        return back()->with('status', "You're on the roster.");
    }

    public function withdraw(Request $request, Conflict $conflict, WarRosterService $roster): RedirectResponse
    {
        $roster->withdraw($request->user()->character, $conflict);

        return back()->with('status', 'You left the roster.');
    }

    public function bench(Request $request, Conflict $conflict, WarRosterService $roster): RedirectResponse
    {
        $data = $request->validate([
            'character_id' => ['required', 'integer'],
            'benched' => ['required', 'boolean'],
        ]);

        $roster->setBench($request->user()->character, $conflict, (int) $data['character_id'], (bool) $data['benched']);

        return back()->with('status', $data['benched'] ? 'Member benched.' : 'Member back on the roster.');
    }

    private function detail(Conflict $conflict): array
    {
        return [
            'id' => $conflict->id,
            'district' => $conflict->district->name,
            'phase' => $conflict->phase(),
            'seconds_left' => $conflict->secondsLeft(),
            'attacker' => ['slug' => $conflict->attacker->slug, 'name' => $conflict->attacker->name],
            'defender' => ['slug' => $conflict->defender->slug, 'name' => $conflict->defender->name],
            'winner_name' => $conflict->winner?->name,
            'summary' => $conflict->summary,
        ];
    }

    private function row(Conflict $c): array
    {
        return [
            'id' => $c->id,
            'attacker' => ['slug' => $c->attacker->slug, 'name' => $c->attacker->name],
            'defender' => ['slug' => $c->defender->slug, 'name' => $c->defender->name],
            'district' => $c->district->name,
            'phase' => $c->phase(),
            'seconds_left' => $c->secondsLeft(),
            'winner_name' => $c->winner?->name,
            'upset' => (bool) ($c->summary['upset'] ?? false),
        ];
    }
}