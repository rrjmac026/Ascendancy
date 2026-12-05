<?php

namespace App\Http\Controllers\Core;

use App\Enums\Conflict\ConflictStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CharacterResource;
use App\Http\Resources\WalletResource;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\TroopMovement;
use App\Models\World\District;
use App\Models\World\Location;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Models\Conflict\ConflictEvent;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;

/** The town-map menu. Same props as the dashboard, plus map data. */
class MenuController extends Controller
{
    public function __construct(private readonly \App\Services\World\PropertyService $properties) {}
    
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $character = $request->user()->character()->with(['city', 'district', 'stats', 'home'])->firstOrFail();

        // Characters made before houses existed pick one first.
        if ($character->home === null) {
            return redirect()->route('home.choose');
        }

        $wallet = $character->wallets()->with('currency')->firstOrFail();
        $cityId = $character->city->id;
        $home = $character->home;

        // A partial reload (the map refreshing itself) only needs the war data.
        $conflicts = $this->conflicts($cityId);

        if ($request->header('X-Inertia-Partial-Data') === 'active_conflicts') {
            return Inertia::render('menu', ['active_conflicts' => $conflicts]);
        }

        $cityDistricts = District::query()->where('city_id', $cityId)->get();

        // Top faction per district; a tie at the top means nobody controls it.
        $leaders = DistrictInfluence::with('faction:id,name')
            ->whereIn('district_id', $cityDistricts->pluck('id')->all())
            ->where('points', '>', 0)
            ->orderByDesc('points')
            ->get()
            ->groupBy('district_id');

        $districts = $cityDistricts
            ->map(function (District $d) use ($leaders) {
                $rows = $leaders->get($d->id);
                $top = $rows?->first();
                $second = $rows?->get(1);
                $contested = $top !== null && $second !== null && $second->points === $top->points;

                return [
                    'slug' => $d->slug,
                    'name' => $d->name,
                    'map_x' => $d->map_x !== null ? (float) $d->map_x : null,
                    'map_y' => $d->map_y !== null ? (float) $d->map_y : null,
                    'map_radius' => $d->map_radius !== null ? (float) $d->map_radius : null,
                    'controller' => $top !== null && ! $contested
                        ? ['name' => $top->faction->name, 'points' => $top->points]
                        : null,
                    'contested' => $contested,
                ];
            })
            ->values();

        // How many characters live in each house (a house with someone else in it cannot be bought).
        $residentCounts = \App\Models\Life\Character::query()
            ->whereNotNull('home_location_id')
            ->selectRaw('home_location_id, count(*) as c')
            ->groupBy('home_location_id')
            ->pluck('c', 'home_location_id');

        $memberCounts = FactionMembership::query()
            ->where('status', FactionMembership::ACTIVE)
            ->selectRaw('faction_id, count(*) as c')
            ->groupBy('faction_id')
            ->pluck('c', 'faction_id');

        $locations = Location::query()
            ->whereHas('district', fn ($q) => $q->where('city_id', $cityId))
            ->with(['district:id,slug', 'owner'])
            ->get()
            ->map(function (Location $l) use ($character, $residentCounts, $memberCounts) {
                $owner = $l->owner;
                $isMyHome = $character->home_location_id === $l->id;
                $residents = (int) ($residentCounts[$l->id] ?? 0);

                return [
                    'id' => $l->id,
                    'slug' => $l->slug,
                    'name' => $l->name,
                    'type' => $l->type->value,
                    'is_open' => (bool) $l->is_open,
                    'map_x' => $l->map_x,
                    'map_y' => $l->map_y,
                    'price' => $l->price,
                    'residents' => $residents,
                    'owner_name' => $owner?->name,
                    'owner_kind' => $owner === null ? null : ($owner instanceof \App\Models\Organizations\Faction ? 'faction' : 'player'),
                    'faction_slug' => $owner instanceof Faction ? $owner->slug : null,
                    'faction_members' => $owner instanceof Faction ? (int) ($memberCounts[$owner->id] ?? 0) : null,
                    'purpose' => $l->purpose,
                    'is_mine' => $owner instanceof \App\Models\Life\Character && $owner->id === $character->id,
                    'is_my_home' => $isMyHome,
                    'others_live_here' => ($residents - ($isMyHome ? 1 : 0)) > 0,
                    'district_slug' => $l->district->slug,
                ];
            })
            // The "My Apartment" pin follows the player's own house.
            ->map(fn (array $row) => $row['slug'] === 'riverside-apartments'
                ? [
                    ...$row,
                    'name' => 'My Home',
                    'is_open' => true,
                    'map_x' => $home->map_x,
                    'map_y' => $home->map_y,
                    'capacity' => $home->capacity,
                    'residents' => (int) ($residentCounts[$home->id] ?? 0),
                ]
                : $row)
            ->values();

        return Inertia::render('menu', [
            'character' => (new CharacterResource($character))->resolve(),
            'wallet' => (new WalletResource($wallet))->resolve(),
            'districts' => $districts,
            'locations' => $locations,
            'dots' => $this->dotCounts(),
            'active_conflicts' => $conflicts,
            'property_me' => $this->properties->context($character),
        ]);
    }

        /**
     * Open wars in this city. Each march starts at the home of the character who sent the troops.
     *
     * @return \Illuminate\Support\Collection<int, array<string, mixed>>
     */
    private function conflicts(int $cityId)
    {
        return Conflict::query()
            ->with(['district:id,slug', 'attacker:id,name', 'defender:id,name', 'movements.sentBy.home'])
            ->where('status', '!=', ConflictStatus::Resolved->value)
            ->whereHas('district', fn ($q) => $q->where('city_id', $cityId))
            ->get()
            ->map(fn (Conflict $c) => [
                'id' => $c->id,
                'district_slug' => $c->district->slug,
                'label' => $c->phase() === 'preparation' ? 'Tension' : 'War',
                'attacker_name' => $c->attacker->name,
                'defender_name' => $c->defender->name,
                'attacker_troops' => $c->attacker_troops,
                'defender_troops' => $c->defender_troops,
                'marches' => $c->movements
                    ->filter(fn (TroopMovement $m) => $m->arrived_at === null)
                    ->map(fn (TroopMovement $m) => [
                        'side' => $m->faction_id === $c->attacker_faction_id ? 'attacker' : 'defender',
                        'troops' => $m->troops,
                        'seconds_left' => max(0, (int) ceil(now()->diffInSeconds($m->arrives_at, false))),
                        'total_seconds' => max(1, (int) $m->created_at->diffInSeconds($m->arrives_at)),
                        'from_x' => $m->sentBy?->home?->map_x,
                        'from_y' => $m->sentBy?->home?->map_y,
                    ])
                    ->values(),
                // Latest fights and battle rounds; the map turns new ones into floating popups.
                'events' => ConflictEvent::with('character:id,name')
                    ->where('conflict_id', $c->id)
                    ->orderByDesc('id')
                    ->limit(8)
                    ->get()
                    ->reverse()
                    ->map(fn (ConflictEvent $e) => [
                        'id' => $e->id,
                        'kind' => $e->kind,
                        'side' => $e->side,
                        'attacker_lost' => $e->attacker_lost,
                        'defender_lost' => $e->defender_lost,
                        'character_name' => $e->character?->name,
                    ])
                    ->values(),
            ])
            ->values();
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