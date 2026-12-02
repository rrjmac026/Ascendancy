<?php

namespace App\Services\Life;

use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\World\Location;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Houses on the map: who lives where, and moving in. One house holds one resident. */
class HomeService
{
    /**
     * Every house with its owner, for the picker.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function houses(): Collection
    {
        $occupied = Character::whereNotNull('home_location_id')->pluck('name', 'home_location_id');

        return Location::with('district:id,name')
            ->where('type', 'home')
            ->orderBy('name')
            ->get()
            ->map(fn (Location $l) => [
                'slug' => $l->slug,
                'name' => $l->name,
                'district' => $l->district->name,
                'map_x' => $l->map_x,
                'map_y' => $l->map_y,
                'taken' => $occupied->has($l->id),
                'owner' => $occupied->get($l->id),
            ])
            ->values();
    }

    public function claim(Character $character, string $slug): Location
    {
        try {
            return DB::transaction(function () use ($character, $slug) {
                $house = Location::where('slug', $slug)->where('type', 'home')->lockForUpdate()->first();
                if ($house === null) {
                    throw new GameRuleException('That house does not exist.');
                }

                $char = Character::whereKey($character->id)->lockForUpdate()->firstOrFail();
                if ($char->home_location_id !== null) {
                    throw new GameRuleException('You already have a home.');
                }
                if (Character::where('home_location_id', $house->id)->exists()) {
                    throw new GameRuleException('Someone already lives there. Pick another house.');
                }

                $char->update([
                    'home_location_id' => $house->id,
                    'location_id' => $house->id,
                    'district_id' => $house->district_id,
                ]);

                return $house;
            });
        } catch (UniqueConstraintViolationException) {
            throw new GameRuleException('Someone just moved in there. Pick another house.');
        }
    }
}