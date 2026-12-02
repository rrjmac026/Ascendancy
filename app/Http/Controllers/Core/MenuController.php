<?php

namespace App\Http\Controllers\Core;

use App\Enums\Conflict\ConflictStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CharacterResource;
use App\Http\Resources\WalletResource;
use App\Models\Conflict\Conflict;
use App\Models\World\District;
use App\Models\World\Location;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The town-map menu. Same props as the dashboard, plus map data. */
class MenuController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $character = $request->user()->character()->with(['city', 'district', 'stats'])->firstOrFail();
        $wallet = $character->wallets()->with('currency')->firstOrFail();
        $cityId = $character->city->id;

        $districts = District::query()
            ->where('city_id', $cityId)
            ->get()
            ->map(fn (District $d) => [
                'slug' => $d->slug,
                'name' => $d->name,
                'map_x' => $d->map_x !== null ? (float) $d->map_x : null,
                'map_y' => $d->map_y !== null ? (float) $d->map_y : null,
                'map_radius' => $d->map_radius !== null ? (float) $d->map_radius : null,
            ])
            ->values();

        $locations = Location::query()
            ->whereHas('district', fn ($q) => $q->where('city_id', $cityId))
            ->with('district:id,slug')
            ->get()
            ->map(fn (Location $l) => [
                'slug' => $l->slug,
                'name' => $l->name,
                'type' => $l->type,
                'district_slug' => $l->district->slug,
                'is_open' => (bool) $l->is_open,
                'map_x' => $l->map_x !== null ? (float) $l->map_x : null,
                'map_y' => $l->map_y !== null ? (float) $l->map_y : null,
            ])
            ->values();

        $conflicts = Conflict::query()
            ->with('district:id,slug')
            ->where('status', '!=', ConflictStatus::Resolved->value)
            ->whereHas('district', fn ($q) => $q->where('city_id', $cityId))
            ->get()
            ->map(fn (Conflict $c) => [
                'district_slug' => $c->district->slug,
                'label' => $c->phase() === 'preparation' ? 'Tension' : 'War',
            ])
            ->values();

        return Inertia::render('menu', [
            'character' => (new CharacterResource($character))->resolve(),
            'wallet' => (new WalletResource($wallet))->resolve(),
            'districts' => $districts,
            'locations' => $locations,
            'dots' => $this->dotCounts(),
            'active_conflicts' => $conflicts,
        ]);
    }

    /**
     * Cosmetic walker counts by faction kind. Time-of-day stub; later this can use faction influence.
     *
     * @return array<string, int>
     */
    private function dotCounts(): array
    {
        $hour = (int) now()->format('G');
        $day = $hour >= 7 && $hour < 20;

        return [
            'civilian' => $day ? 14 : 4,
            'government' => $day ? 3 : 0,
            'police' => $day ? 3 : 2,
            'gang' => $day ? 2 : 4,
            'business' => $day ? 3 : 0,
        ];
    }
}