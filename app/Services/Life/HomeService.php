<?php

namespace App\Services\Life;

use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\World\Location;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Houses on the map: who lives where, and moving in. A house holds up to its capacity (1 for normal houses). */
class HomeService
{
    /**
     * Every house with its residents, for the picker.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function houses(): Collection
    {
        $residents = Character::whereNotNull('home_location_id')
            ->get(['name', 'home_location_id'])
            ->groupBy('home_location_id');

        return Location::with('district:id,name')
            ->where('type', 'home')
            ->orderBy('name')
            ->get()
            ->map(function (Location $l) use ($residents) {
                $people = $residents->get($l->id, collect());
                $count = $people->count();
                $capacity = max(1, (int) $l->capacity);

                $owner = null;
                if ($count > 0) {
                    $owner = $capacity === 1
                        ? $people->first()->name
                        : $people->pluck('name')->take(3)->implode(', ').($count > 3 ? ' +'.($count - 3).' more' : '');
                }

                return [
                    'slug' => $l->slug,
                    'name' => $l->name,
                    'district' => $l->district->name,
                    'map_x' => $l->map_x,
                    'map_y' => $l->map_y,
                    'capacity' => $capacity,
                    'residents' => $count,
                    'taken' => $count >= $capacity,
                    'owner' => $owner,
                ];
            })
            ->values();
    }

    public function claim(Character $character, string $slug): Location
    {
        return DB::transaction(function () use ($character, $slug) {
            // Locking the house row makes two people moving in at the same time take turns.
            $house = Location::where('slug', $slug)->where('type', 'home')->lockForUpdate()->first();
            if ($house === null) {
                throw new GameRuleException('That house does not exist.');
            }

            $char = Character::whereKey($character->id)->lockForUpdate()->firstOrFail();
            if ($char->home_location_id !== null) {
                throw new GameRuleException('You already have a home.');
            }

            $capacity = max(1, (int) $house->capacity);
            if (Character::where('home_location_id', $house->id)->count() >= $capacity) {
                throw new GameRuleException($capacity === 1
                    ? 'Someone already lives there. Pick another house.'
                    : 'That building is full. Pick another one.');
            }

            $char->update([
                'home_location_id' => $house->id,
                'location_id' => $house->id,
                'district_id' => $house->district_id,
            ]);

            return $house;
        });
    }
}