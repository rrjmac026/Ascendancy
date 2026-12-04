<?php

namespace App\Http\Controllers\Organizations;

use App\Enums\Organizations\FactionType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organizations\StoreFactionRequest;
use App\Http\Requests\Organizations\TreasuryRequest;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Services\Organizations\FactionService;
use App\Services\Organizations\MembershipService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Enums\Conflict\ConflictStatus;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\DistrictInfluence;
use App\Services\Conflict\ArmyService;
use App\Services\Conflict\DistrictIncomeService;

class FactionController extends Controller
{
    public function index(Request $request, FactionService $service): Response|RedirectResponse
    {
        $character = $request->user()->character;
        $mine = FactionMembership::with('faction')->where('active_character_id', $character->id)->first();
        $all = $request->query('scope') === 'all';

        // My view: members go straight to their own faction.
        if (! $all && $mine !== null && $mine->status === FactionMembership::ACTIVE) {
            return redirect()->route('factions.show', $mine->faction);
        }

        return Inertia::render('factions/index', [
            'scope' => $all ? 'all' : 'mine',
            'factions' => ! $all ? [] : Faction::query()
                ->withCount('activeMembers')
                ->orderBy('name')
                ->get()
                ->map(fn (Faction $f) => [
                    'slug' => $f->slug,
                    'name' => $f->name,
                    'type' => $f->type->value,
                    'type_label' => $f->type->label(),
                    'description' => $f->description,
                    'members' => $f->active_members_count,
                ])
                ->values(),
            'mine' => $mine ? [
                'faction_slug' => $mine->faction->slug,
                'faction_name' => $mine->faction->name,
                'status' => $mine->status,
            ] : null,
            'founding_cost' => $service->foundingCost(),
        ]);
    }

    public function create(Request $request, FactionService $service): Response|RedirectResponse
    {
        if (FactionMembership::where('active_character_id', $request->user()->character->id)->exists()) {
            return redirect()->route('factions.index')->with('status', 'Leave your current organization before founding a new one.');
        }

        return Inertia::render('factions/create', [
            'types' => collect(FactionType::cases())
                ->filter(fn (FactionType $t) => $t->playerCreatable())
                ->map(fn (FactionType $t) => ['value' => $t->value, 'label' => $t->label()])
                ->values(),
            'founding_cost' => $service->foundingCost(),
        ]);
    }

    public function store(StoreFactionRequest $request, FactionService $service): RedirectResponse
    {
        $data = $request->validated();

        $faction = $service->create(
            $request->user()->character,
            $data['name'],
            FactionType::from($data['type']),
            $data['description'] ?? null,
            $data['idempotency_key'],
        );

        return redirect()->route('factions.show', $faction)->with('status', "{$faction->name} founded.");
    }

   public function show(Request $request, Faction $faction, DistrictIncomeService $income, ArmyService $army): Response
    {
        $character = $request->user()->character;
        $faction->load('founder:id,name');

        $own = FactionMembership::with('rank')->where('active_character_id', $character->id)->first();
        $inThis = $own !== null && $own->faction_id === $faction->id;
        $isActive = $inThis && $own->status === FactionMembership::ACTIVE;

        $canApprove = $isActive && $own->rank?->can(FactionRank::APPROVE_MEMBERS);
        $canKick = $isActive && $own->rank?->can(FactionRank::KICK);
        $canWithdraw = $isActive && $own->rank?->can(FactionRank::WITHDRAW_TREASURY);

        $members = $faction->memberships()
            ->with(['character:id,name', 'rank'])
            ->where('status', FactionMembership::ACTIVE)
            ->get()
            ->sortByDesc(fn (FactionMembership $m) => $m->rank?->level ?? 0)
            ->map(fn (FactionMembership $m) => [
                'membership_id' => $m->id,
                'character_name' => $m->character->name,
                'rank' => $m->rank?->name,
                'level' => $m->rank?->level ?? 0,
                'is_me' => $m->character_id === $character->id,
                'joined_at' => $m->joined_at?->toIso8601String(),
            ])
            ->values();

        $applications = $canApprove
            ? $faction->memberships()
                ->with('character:id,name')
                ->where('status', FactionMembership::PENDING)
                ->orderBy('applied_at')
                ->get()
                ->map(fn (FactionMembership $m) => [
                    'membership_id' => $m->id,
                    'character_name' => $m->character->name,
                    'applied_at' => $m->applied_at?->toIso8601String(),
                ])
                ->values()
            : [];
        $war = $this->warStats($faction);
        
        return Inertia::render('factions/show', [
            'faction' => [
                'slug' => $faction->slug,
                'name' => $faction->name,
                'type' => $faction->type->value,
                'type_label' => $faction->type->label(),
                'description' => $faction->description,
                'founder_name' => $faction->founder?->name,
            ],
            'members' => $members,
            'record' => $war['record'],
            'recent_wars' => $war['recent'],
            'districts_held' => $this->districtsHeld($faction, $income),
            // Members only: rivals must not be able to scout your army.
            'reserve' => $isActive ? $army->reserve($faction->id) : null,
            'applications' => $applications,
            // Only members see the treasury.
            'treasury' => $isActive ? ['balance' => (int) $faction->treasury()->value('balance')] : null,
            'me' => [
                'status' => $inThis ? $own->status : null,
                'rank' => $own?->rank?->name,
                'level' => $own?->rank?->level ?? 0,
                'can_approve' => (bool) $canApprove,
                'can_kick' => (bool) $canKick,
                'can_withdraw' => (bool) $canWithdraw,
            ],
            'in_other_faction' => $own !== null && ! $inThis,
        ]);
    }

    public function apply(Request $request, Faction $faction, MembershipService $service): RedirectResponse
    {
        $service->apply($request->user()->character, $faction);

        return back()->with('status', "Application sent to {$faction->name}.");
    }

    public function approve(Request $request, FactionMembership $membership, MembershipService $service): RedirectResponse
    {
        $service->approve($request->user()->character, $membership);

        return back()->with('status', 'Member approved.');
    }

    public function reject(Request $request, FactionMembership $membership, MembershipService $service): RedirectResponse
    {
        $service->reject($request->user()->character, $membership);

        return back()->with('status', 'Application rejected.');
    }

    public function kick(Request $request, FactionMembership $membership, MembershipService $service): RedirectResponse
    {
        $service->kick($request->user()->character, $membership);

        return back()->with('status', 'Member removed.');
    }

    public function leave(Request $request, MembershipService $service): RedirectResponse
    {
        $service->leave($request->user()->character);

        return redirect()->route('factions.index')->with('status', 'You left the organization.');
    }

    public function deposit(TreasuryRequest $request, Faction $faction, FactionService $service): RedirectResponse
    {
        $data = $request->validated();
        $service->deposit($request->user()->character, $faction, (int) $data['amount'], $data['idempotency_key']);

        return back()->with('status', 'Deposited into the treasury.');
    }

    public function withdraw(TreasuryRequest $request, Faction $faction, FactionService $service): RedirectResponse
    {
        $data = $request->validated();
        $service->withdraw($request->user()->character, $faction, (int) $data['amount'], $data['idempotency_key']);

        return back()->with('status', 'Withdrawn from the treasury.');
    }
        /** @return array{record: array<string, mixed>, recent: \Illuminate\Support\Collection} */
    private function warStats(Faction $faction): array
    {
        $wars = Conflict::with(['attacker:id,name', 'defender:id,name', 'district:id,name'])
            ->where('status', ConflictStatus::Resolved->value)
            ->where(fn ($q) => $q->where('attacker_faction_id', $faction->id)->orWhere('defender_faction_id', $faction->id))
            ->orderByDesc('resolved_at')
            ->get();

        $rows = $wars->map(function (Conflict $c) use ($faction) {
            $attacking = $c->attacker_faction_id === $faction->id;
            $result = $c->winner_faction_id === null ? 'draw' : ($c->winner_faction_id === $faction->id ? 'win' : 'loss');

            return [
                'id' => $c->id,
                'opponent' => ($attacking ? $c->defender : $c->attacker)->name,
                'district' => $c->district->name,
                'role' => $attacking ? 'attacker' : 'defender',
                'result' => $result,
            ];
        });

        $count = fn (string $role, string $result) => $rows->where('role', $role)->where('result', $result)->count();
        $wins = $rows->where('result', 'win')->count();
        $losses = $rows->where('result', 'loss')->count();

        // Current win streak: newest first, stalemates are skipped, the first loss ends it.
        $streak = 0;
        foreach ($rows->where('result', '!=', 'draw') as $r) {
            if ($r['result'] !== 'win') {
                break;
            }
            $streak++;
        }

        return [
            'record' => [
                'wins' => $wins,
                'losses' => $losses,
                'stalemates' => $rows->where('result', 'draw')->count(),
                'total' => $rows->count(),
                'win_rate' => $rows->count() > 0 ? (int) round($wins / $rows->count() * 100) : null,
                'streak' => $streak,
                'as_attacker' => ['wins' => $count('attacker', 'win'), 'losses' => $count('attacker', 'loss')],
                'as_defender' => ['wins' => $count('defender', 'win'), 'losses' => $count('defender', 'loss')],
            ],
            'recent' => $rows->take(5)->values(),
        ];
    }

    /** Districts this faction clearly leads (a tie at the top counts as nobody), with the hourly income each pays. */
    private function districtsHeld(Faction $faction, DistrictIncomeService $income): \Illuminate\Support\Collection
    {
        $districtIds = DistrictInfluence::where('faction_id', $faction->id)->where('points', '>', 0)->pluck('district_id');

        return DistrictInfluence::with('district:id,name')
            ->whereIn('district_id', $districtIds)
            ->where('points', '>', 0)
            ->orderByDesc('points')
            ->get()
            ->groupBy('district_id')
            ->map(function ($rows) use ($faction, $income) {
                $top = $rows->first();
                $tied = $rows->count() > 1 && $rows->get(1)->points === $top->points;

                return $top->faction_id === $faction->id && ! $tied
                    ? ['name' => $top->district->name, 'points' => $top->points, 'income' => $income->incomeFor($top->points)]
                    : null;
            })
            ->filter()
            ->values();
    }
}