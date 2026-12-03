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
        ]);
    }
}