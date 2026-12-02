<?php

namespace App\Services\Business;

use App\Enums\Economy\TransactionType;
use App\Exceptions\GameRuleException;
use App\Models\Business\Business;
use App\Models\Business\BusinessListing;
use App\Models\Economy\FinancialTransaction;
use App\Models\Items\ItemDefinition;
use App\Models\Life\Character;
use App\Services\Economy\TransferService;
use App\Services\Items\InventoryService;
use Illuminate\Support\Facades\DB;

class MarketService
{
    public function __construct(
        private readonly BusinessService $businesses,
        private readonly TransferService $transfers,
        private readonly InventoryService $inventory,
    ) {}

    /** Owner sets (or changes) the price of an item. Stock stays in the business storage. */
    public function setListing(Character $actor, Business $business, string $itemSlug, int $unitPrice): BusinessListing
    {
        $this->businesses->requireOwner($actor, $business);

        $item = ItemDefinition::where('slug', $itemSlug)->where('is_active', true)->first();
        if ($item === null || ! $item->is_tradable) {
            throw new GameRuleException('That item cannot be sold.');
        }
        if ($unitPrice < 1) {
            throw new GameRuleException('The price must be greater than zero.');
        }

        return BusinessListing::updateOrCreate(
            ['business_id' => $business->id, 'item_definition_id' => $item->id],
            ['unit_price' => $unitPrice, 'is_active' => true],
        );
    }

    public function removeListing(Character $actor, Business $business, ItemDefinition $item): void
    {
        $this->businesses->requireOwner($actor, $business);

        BusinessListing::where('business_id', $business->id)
            ->where('item_definition_id', $item->id)
            ->delete();
    }

    /**
     * A player buys from a business. Atomic: items move and money moves together or not at all.
     * Idempotent: the buyer's character row is locked, then the key is checked before anything moves.
     */
    public function buy(Character $buyer, BusinessListing $listing, int $quantity, string $key): FinancialTransaction
    {
        if ($quantity < 1) {
            throw new GameRuleException('Quantity must be at least 1.');
        }

        $txKey = "market-buy:{$buyer->id}:{$key}";

        return DB::transaction(function () use ($buyer, $listing, $quantity, $txKey) {
            Character::whereKey($buyer->id)->lockForUpdate()->firstOrFail();

            $existing = FinancialTransaction::where('idempotency_key', $txKey)->first();
            if ($existing !== null) {
                if ((int) ($existing->meta['listing_id'] ?? 0) !== $listing->id
                    || (int) ($existing->meta['quantity'] ?? 0) !== $quantity) {
                    throw new GameRuleException('That request key was already used for a different purchase.');
                }

                return $existing;
            }

            $listing = BusinessListing::whereKey($listing->id)->lockForUpdate()->firstOrFail();
            if (! $listing->is_active) {
                throw new GameRuleException('That item is no longer for sale.');
            }

            $business = Business::findOrFail($listing->business_id);
            if ($business->owner_character_id === $buyer->id) {
                throw new GameRuleException('You cannot buy from your own business.');
            }

            $item = ItemDefinition::findOrFail($listing->item_definition_id);

            if ($this->inventory->quantityOf($business, $item) < $quantity) {
                throw new GameRuleException('The seller does not have enough in stock.');
            }

            $total = $listing->unit_price * $quantity;

            $this->inventory->remove($business, $item, $quantity, 'market_sale', [
                'buyer_character_id' => $buyer->id,
                'listing_id' => $listing->id,
            ]);
            $this->inventory->add($buyer, $item, $quantity, 'market_purchase', [
                'business_id' => $business->id,
                'listing_id' => $listing->id,
            ]);

            return $this->transfers->transfer(
                $buyer->wallets()->firstOrFail(),
                $business->treasury()->firstOrFail(),
                $total,
                TransactionType::Sale,
                "Bought {$quantity} x {$item->name} from {$business->name}",
                $txKey,
                $buyer->id,
                [
                    'listing_id' => $listing->id,
                    'business_id' => $business->id,
                    'item' => $item->slug,
                    'quantity' => $quantity,
                    'unit_price' => $listing->unit_price,
                ],
            );
        });
    }
}