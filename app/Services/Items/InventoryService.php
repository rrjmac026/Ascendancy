<?php

namespace App\Services\Items;

use App\Exceptions\GameRuleException;
use App\Models\Items\InventoryItem;
use App\Models\Items\InventoryMovement;
use App\Models\Items\ItemDefinition;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * The only place inventories change. Locks the owner row first, so all
 * inventory writes for one owner are serialized (this also protects the
 * "create a new slot row" race).
 */
class InventoryService
{
    /** Distinct item types the owner can hold. null = unlimited. */
    public function slotCapacity(Model $owner): ?int
    {
        return match ($owner->getMorphClass()) {
            'character' => (int) config('ascendancy.inventory.character_slots'),
            'business' => (int) config('ascendancy.business.inventory_slots'),
            default => null,
        };
    }

    public function quantityOf(Model $owner, ItemDefinition $item): int
    {
        return (int) InventoryItem::forOwner($owner)
            ->where('item_definition_id', $item->id)
            ->value('quantity');
    }

    /** Would add() succeed right now? (Stack limit and free slot.) */
    public function canAdd(Model $owner, ItemDefinition $item, int $quantity): bool
    {
        $current = $this->quantityOf($owner, $item);

        if ($current + $quantity > $item->max_stack) {
            return false;
        }

        if ($current === 0) {
            $capacity = $this->slotCapacity($owner);
            if ($capacity !== null && InventoryItem::forOwner($owner)->count() >= $capacity) {
                return false;
            }
        }

        return true;
    }

    public function add(Model $owner, ItemDefinition $item, int $quantity, string $reason, ?array $meta = null): InventoryItem
    {
        $this->assertPositive($quantity);

        return DB::transaction(function () use ($owner, $item, $quantity, $reason, $meta) {
            $this->lockOwner($owner);

            $row = InventoryItem::forOwner($owner)
                ->where('item_definition_id', $item->id)
                ->lockForUpdate()
                ->first();

            $newQuantity = ($row?->quantity ?? 0) + $quantity;

            if ($newQuantity > $item->max_stack) {
                throw new GameRuleException("You can carry at most {$item->max_stack} x {$item->name}.");
            }

            if ($row === null) {
                $capacity = $this->slotCapacity($owner);
                if ($capacity !== null && InventoryItem::forOwner($owner)->count() >= $capacity) {
                    throw new GameRuleException('Your inventory is full.');
                }

                $row = InventoryItem::create([
                    'owner_type' => $owner->getMorphClass(),
                    'owner_id' => $owner->getKey(),
                    'item_definition_id' => $item->id,
                    'quantity' => $newQuantity,
                ]);
            } else {
                $row->quantity = $newQuantity;
                $row->save();
            }

            $this->log($owner, $item, $quantity, $newQuantity, $reason, $meta);

            return $row;
        });
    }

    /** @return int quantity remaining */
    public function remove(Model $owner, ItemDefinition $item, int $quantity, string $reason, ?array $meta = null): int
    {
        $this->assertPositive($quantity);

        return DB::transaction(function () use ($owner, $item, $quantity, $reason, $meta) {
            $this->lockOwner($owner);

            $row = InventoryItem::forOwner($owner)
                ->where('item_definition_id', $item->id)
                ->lockForUpdate()
                ->first();

            if ($row === null || $row->quantity < $quantity) {
                throw new GameRuleException("You do not have enough {$item->name}.");
            }

            $remaining = $row->quantity - $quantity;

            if ($remaining === 0) {
                $row->delete();
            } else {
                $row->quantity = $remaining;
                $row->save();
            }

            $this->log($owner, $item, -$quantity, $remaining, $reason, $meta);

            return $remaining;
        });
    }

    private function lockOwner(Model $owner): void
    {
        $owner::query()->whereKey($owner->getKey())->lockForUpdate()->first();
    }

    private function assertPositive(int $quantity): void
    {
        if ($quantity <= 0) {
            throw new GameRuleException('Quantity must be greater than zero.');
        }
    }

    private function log(Model $owner, ItemDefinition $item, int $delta, int $after, string $reason, ?array $meta): void
    {
        InventoryMovement::create([
            'owner_type' => $owner->getMorphClass(),
            'owner_id' => $owner->getKey(),
            'item_definition_id' => $item->id,
            'delta' => $delta,
            'quantity_after' => $after,
            'reason' => $reason,
            'meta' => $meta,
        ]);
    }
}