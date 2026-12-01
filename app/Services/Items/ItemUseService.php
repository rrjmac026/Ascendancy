<?php

namespace App\Services\Items;

use App\Exceptions\GameRuleException;
use App\Models\Items\ItemDefinition;
use App\Models\Life\Character;
use App\Models\Life\CharacterCooldown;
use App\Services\Life\EnergyService;
use Illuminate\Support\Facades\DB;

class ItemUseService
{
    public function __construct(
        private readonly InventoryService $inventory,
        private readonly EnergyService $energy,
    ) {}

    public function use(Character $character, ItemDefinition $item, int $quantity = 1): array
    {
        return DB::transaction(function () use ($character, $item, $quantity) {
            $character = Character::whereKey($character->id)->lockForUpdate()->firstOrFail();

            if (! $item->isUsable()) {
                throw new GameRuleException('This item cannot be used.');
            }

            $hasCooldown = $item->cooldown_key !== null && $item->cooldown_seconds > 0;

            if ($hasCooldown) {
                if ($quantity !== 1) {
                    throw new GameRuleException('This item can only be used one at a time.');
                }

                $cooldown = CharacterCooldown::where('character_id', $character->id)
                    ->where('cooldown_key', $item->cooldown_key)
                    ->first();

                if ($cooldown !== null && $cooldown->expires_at->isFuture()) {
                    $wait = $cooldown->expires_at->timestamp - now()->timestamp;
                    throw new GameRuleException("You must wait {$wait} seconds before using another {$item->cooldown_key} item.");
                }
            }

            $remaining = $this->inventory->remove($character, $item, $quantity, 'used');

            $applied = [];
            if (isset($item->effects['energy'])) {
                $applied['energy_restored'] = $this->energy->restore(
                    $character,
                    (int) $item->effects['energy'] * $quantity,
                );
            }

            if ($hasCooldown) {
                CharacterCooldown::updateOrCreate(
                    ['character_id' => $character->id, 'cooldown_key' => $item->cooldown_key],
                    ['expires_at' => now()->addSeconds($item->cooldown_seconds)],
                );
            }

            return [
                'item' => $item->slug,
                'quantity_used' => $quantity,
                'remaining' => $remaining,
                'effects' => (object) $applied,
                'energy' => $this->energy->current($character),
            ];
        });
    }
}