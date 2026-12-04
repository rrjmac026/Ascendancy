<?php

namespace App\Http\Controllers\Core;

use App\Enums\Conflict\ConflictStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CharacterResource;
use App\Http\Resources\WalletResource;
use App\Models\Business\Business;
use App\Models\Conflict\Conflict;
use App\Models\Life\Employment;
use App\Models\Organizations\FactionMembership;
use App\Services\Economy\WalletService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Enums\Economy\TransactionType;
use App\Models\Economy\FinancialTransaction;
use App\Models\Organizations\FactionRank;

class DashboardController extends Controller
{
    public function __invoke(Request $request, WalletService $wallets): Response
    {
        $character = $request->user()
            ->character()
            ->with(['city', 'district', 'stats'])
            ->firstOrFail();

        $wallet = $wallets->openFor($character)->load('currency');

        $mine = FactionMembership::with(['faction', 'rank'])
            ->where('active_character_id', $character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();

        $wars = $mine === null
            ? collect()
            : Conflict::with(['attacker:id,name', 'defender:id,name', 'district:id,name'])
                ->where('status', '!=', ConflictStatus::Resolved->value)
                ->where(fn ($w) => $w
                    ->where('attacker_faction_id', $mine->faction_id)
                    ->orWhere('defender_faction_id', $mine->faction_id))
                ->get();

        $job = Employment::with('position.location')
            ->where('active_character_id', $character->id)
            ->first();

        $businesses = Business::query()
            ->where('owner_character_id', $character->id)
            ->orderBy('name')
            ->get();

        $income = null;
        if ($mine !== null && ($mine->rank?->level ?? 0) >= FactionRank::LEADER_LEVEL) {
            $treasuryId = $mine->faction->treasury()->value('id');

            if ($treasuryId !== null) {
                $since = now()->startOfHour()->subHours(23);

                $rows = FinancialTransaction::query()
                    ->where('to_wallet_id', $treasuryId)
                    ->where('type', TransactionType::DistrictIncome->value)
                    ->where('created_at', '>=', $since)
                    ->get(['amount', 'created_at']);

                $hours = collect(range(0, 23))->map(function (int $i) use ($since, $rows) {
                    $start = $since->copy()->addHours($i);
                    $end = $start->copy()->endOfHour();

                    return [
                        'hour' => $start->toIso8601String(),
                        'amount' => (int) $rows->filter(fn ($r) => $r->created_at->between($start, $end))->sum('amount'),
                    ];
                })->values();

                $income = [
                    'faction_name' => $mine->faction->name,
                    'total' => (int) $hours->sum('amount'),
                    'hours' => $hours,
                ];
            }
        }

        return Inertia::render('dashboard', [
            'character' => (new CharacterResource($character))->resolve(),
            'wallet' => (new WalletResource($wallet))->resolve(),
            'faction' => $mine ? [
                'slug' => $mine->faction->slug,
                'name' => $mine->faction->name,
                'rank' => $mine->rank?->name,
            ] : null,
            'wars' => $wars->map(fn (Conflict $c) => [
                'id' => $c->id,
                'attacker' => $c->attacker->name,
                'defender' => $c->defender->name,
                'district' => $c->district->name,
                'phase' => $c->phase(),
            ])->values(),
            'job' => $job ? [
                'name' => $job->position->name,
                'wage' => (int) $job->position->wage,
                'location' => $job->position->location?->name,
            ] : null,
            'businesses' => $businesses->map(fn (Business $b) => [
                'slug' => $b->slug,
                'name' => $b->name,
                'type_label' => $b->type->label(),
            ])->values(),
            'income' => $income,
        ]);
    }
}