<?php

namespace App\Services\Items;

use App\Enums\Economy\TransactionType;
use App\Exceptions\Economy\InvalidTransferException;
use App\Exceptions\GameRuleException;
use App\Models\Economy\FinancialTransaction;
use App\Models\Items\ItemDefinition;
use App\Models\Items\Shop;
use App\Models\Items\ShopItem;
use App\Models\Life\Character;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use Illuminate\Support\Facades\DB;

class ShopService
{
    public function __construct(
        private readonly WalletService $wallets,
        private readonly TransferService $transfers,
        private readonly InventoryService $inventory,
    ) {}

    /**
     * Payment and delivery are one DB transaction: either you pay and get the items,
     * or nothing happens. Replaying the same key returns the original purchase
     * without delivering items twice.
     */
    public function buy(Character $character, Shop $shop, ItemDefinition $item, int $quantity, string $clientKey): FinancialTransaction
    {
        $key = sprintf('shop:%d:%s', $character->id, $clientKey);

        return DB::transaction(function () use ($character, $shop, $item, $quantity, $key) {
            // Lock first: serializes this character's purchases and makes the replay check race-free.
            Character::whereKey($character->id)->lockForUpdate()->firstOrFail();

            $existing = FinancialTransaction::where('idempotency_key', $key)->first();
            if ($existing !== null) {
                $meta = $existing->meta ?? [];
                $same = ($meta['shop'] ?? null) === $shop->slug
                    && ($meta['item'] ?? null) === $item->slug
                    && ($meta['quantity'] ?? null) === $quantity;

                if (! $same) {
                    throw new InvalidTransferException('Idempotency key was already used for a different purchase.');
                }

                return $existing;
            }

            if (! $shop->is_open) {
                throw new GameRuleException('This shop is closed.');
            }

            $listing = ShopItem::with('definition')
                ->where('shop_id', $shop->id)
                ->where('item_definition_id', $item->id)
                ->first();

            if ($listing === null || ! $item->is_active) {
                throw new GameRuleException('This shop does not sell that item.');
            }

            $unitPrice = $listing->unitPrice();
            $total = $unitPrice * $quantity;

            // Deliver first: a full inventory fails before any money moves (and it all rolls back anyway).
            $this->inventory->add($character, $item, $quantity, 'purchase', ['shop' => $shop->slug]);

            return $this->transfers->burn(
                from: $this->wallets->openFor($character),
                amount: $total,
                type: TransactionType::Purchase,
                reason: "Bought {$quantity} x {$item->name}",
                idempotencyKey: $key,
                actorCharacterId: $character->id,
                meta: [
                    'shop' => $shop->slug,
                    'item' => $item->slug,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                ],
            );
        });
    }
}