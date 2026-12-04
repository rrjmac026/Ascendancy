<?php

namespace App\Services\Business;

use App\Enums\Business\BusinessType;
use App\Enums\Business\ProductionStatus;
use App\Enums\Economy\TransactionType;
use App\Exceptions\GameRuleException;
use App\Models\Business\Business;
use App\Models\Business\ProductionJob;
use App\Models\Business\ProductionRecipe;
use App\Models\Economy\FinancialTransaction;
use App\Models\Items\ItemDefinition;
use App\Models\Life\Character;
use App\Models\World\Location;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Items\InventoryService;
use App\Services\World\PropertyService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Services\Core\GameSettings;

class BusinessService
{
    public function __construct(
        private readonly TransferService $transfers,
        private readonly WalletService $wallets,
        private readonly InventoryService $inventory,
        private readonly OutboxService $outbox,
        private readonly GameSettings $settings,
    ) {}

    public function foundingCost(): int
    {
        return (int) $this->settings->get('business.founding_cost', 150_000);
    }

    public function maxPerCharacter(): int
    {
        return (int) $this->settings->get('business.max_per_character', 1);
    }

    public function ownedCount(Character $character): int
    {
        return Business::where('owner_character_id', $character->id)->count();
    }

    /** Buildings this character owns for business use that no business occupies yet. */
    public function availableLocations(Character $character)
    {
        return Location::with('district:id,name')
            ->where('owner_type', Character::class)
            ->where('owner_id', $character->id)
            ->where('purpose', PropertyService::PURPOSE_BUSINESS)
            ->whereNotIn('id', Business::whereNotNull('location_id')->select('location_id'))
            ->orderBy('name')
            ->get();
    }

    public function create(
        Character $founder,
        string $name,
        BusinessType $type,
        ?string $description,
        string $idempotencyKey,
        ?int $locationId = null,
    ): Business {
        try {
            return DB::transaction(function () use ($founder, $name, $type, $description, $idempotencyKey, $locationId) {
                // Serializes concurrent attempts by the same character.
                Character::whereKey($founder->id)->lockForUpdate()->firstOrFail();

                if ($this->ownedCount($founder) >= $this->maxPerCharacter()) {
                    throw new GameRuleException('You already own the maximum number of businesses.');
                }
                if (Business::where('name', $name)->exists()) {
                    throw new GameRuleException('That business name is already taken.');
                }

                $location = null;
                if ($locationId !== null) {
                    $location = Location::whereKey($locationId)->lockForUpdate()->first();

                    if ($location === null
                        || $location->owner_type !== Character::class
                        || (int) $location->owner_id !== $founder->id
                        || $location->purpose !== PropertyService::PURPOSE_BUSINESS) {
                        throw new GameRuleException('Pick one of your own buildings that is set aside for business.');
                    }
                    if (Business::where('location_id', $location->id)->exists()) {
                        throw new GameRuleException('That building already hosts a business.');
                    }
                }

                $wallet = $founder->wallets()->with('currency')->firstOrFail();

                $business = Business::create([
                    'owner_character_id' => $founder->id,
                    'location_id' => $location?->id,
                    'name' => $name,
                    'slug' => $this->uniqueSlug($name),
                    'type' => $type,
                    'description' => $description,
                ]);

                // Business treasury, in the same currency as the founder's wallet.
                $this->wallets->openFor($business, $wallet->currency);

                $this->transfers->burn(
                    $wallet,
                    $this->foundingCost(),
                    TransactionType::BusinessFounding,
                    "Founded {$name}",
                    "business-found:{$founder->id}:{$idempotencyKey}",
                    $founder->id,
                    ['business_id' => $business->id, 'location_id' => $location?->id],
                );

                $this->outbox->record('business.created', [
                    'business_id' => $business->id,
                    'type' => $type->value,
                    'owner_character_id' => $founder->id,
                    'location_id' => $location?->id,
                ], 'business', $business->id);

                return $business;
            });
        } catch (UniqueConstraintViolationException) {
            throw new GameRuleException('Could not found the business. The name or building was just taken.');
        }
    }

    /* ---------- treasury ---------- */

    public function depositFunds(Character $actor, Business $business, int $amount, string $key): FinancialTransaction
    {
        $this->requireOwner($actor, $business);

        return $this->transfers->transfer(
            $actor->wallets()->firstOrFail(),
            $business->treasury()->firstOrFail(),
            $amount,
            TransactionType::BusinessDeposit,
            "Deposit to {$business->name}",
            "business-deposit:{$actor->id}:{$key}",
            $actor->id,
            ['business_id' => $business->id],
        );
    }

    public function withdrawFunds(Character $actor, Business $business, int $amount, string $key): FinancialTransaction
    {
        $this->requireOwner($actor, $business);

        return $this->transfers->transfer(
            $business->treasury()->firstOrFail(),
            $actor->wallets()->firstOrFail(),
            $amount,
            TransactionType::BusinessWithdrawal,
            "Withdrawal from {$business->name}",
            "business-withdraw:{$actor->id}:{$key}",
            $actor->id,
            ['business_id' => $business->id],
        );
    }

    /* ---------- stock ---------- */

    /** Move items from the owner's backpack into the business stock. */
    public function depositStock(Character $actor, Business $business, string $itemSlug, int $quantity): void
    {
        $this->requireOwner($actor, $business);
        $item = $this->findItem($itemSlug);

        DB::transaction(function () use ($actor, $business, $item, $quantity) {
            $this->inventory->remove($actor, $item, $quantity, 'business_stock_deposit', ['business_id' => $business->id]);
            $this->inventory->add($business, $item, $quantity, 'business_stock_deposit', ['character_id' => $actor->id]);
        });
    }

    /** Move items from the business stock into the owner's backpack. */
    public function withdrawStock(Character $actor, Business $business, string $itemSlug, int $quantity): void
    {
        $this->requireOwner($actor, $business);
        $item = $this->findItem($itemSlug);

        DB::transaction(function () use ($actor, $business, $item, $quantity) {
            $this->inventory->remove($business, $item, $quantity, 'business_stock_withdrawal', ['character_id' => $actor->id]);
            $this->inventory->add($actor, $item, $quantity, 'business_stock_withdrawal', ['business_id' => $business->id]);
        });
    }

    /* ---------- production ---------- */

    public function startProduction(Character $actor, Business $business, ProductionRecipe $recipe): ProductionJob
    {
        try {
            return DB::transaction(function () use ($actor, $business, $recipe) {
                $business = Business::whereKey($business->id)->lockForUpdate()->firstOrFail();
                $this->requireOwner($actor, $business);

                if (! $recipe->is_active || $recipe->business_type !== $business->type) {
                    throw new GameRuleException('This business cannot make that.');
                }
                if (ProductionJob::where('active_business_id', $business->id)->exists()) {
                    throw new GameRuleException('This business is already producing something.');
                }

                foreach ($recipe->inputs as $input) {
                    $item = $this->findItem($input['item']);
                    $this->inventory->remove(
                        $business,
                        $item,
                        (int) $input['qty'],
                        'production_input',
                        ['recipe' => $recipe->slug],
                    );
                }

                $output = $recipe->outputItem()->firstOrFail();
                $outQty = $recipe->output_quantity;

                // Checked after inputs are removed, so freed slots count.
                if (! $this->inventory->canAdd($business, $output, $outQty)) {
                    throw new GameRuleException("There is no room in storage for {$outQty} x {$output->name}.");
                }

                $job = ProductionJob::create([
                    'business_id' => $business->id,
                    'recipe_id' => $recipe->id,
                    'status' => ProductionStatus::Pending,
                    'payload' => [
                        'recipe_slug' => $recipe->slug,
                        'recipe_name' => $recipe->name,
                        'output_item_id' => $output->id,
                        'output_name' => $output->name,
                        'output_quantity' => $outQty,
                        'inputs' => $recipe->inputs,
                    ],
                    'starts_at' => now(),
                    'due_at' => now()->addMinutes($recipe->duration_minutes),
                    'active_business_id' => $business->id,
                ]);

                $this->outbox->record('business.production.started', [
                    'business_id' => $business->id,
                    'job_id' => $job->id,
                    'recipe' => $recipe->slug,
                ], 'production_job', $job->id);

                return $job;
            });
        } catch (UniqueConstraintViolationException) {
            throw new GameRuleException('This business is already producing something.');
        }
    }

    /* ---------- helpers ---------- */

    public function requireOwner(Character $actor, Business $business): void
    {
        if ($business->owner_character_id !== $actor->id) {
            throw new GameRuleException('Only the owner can do that.');
        }
    }

    private function findItem(string $slug): ItemDefinition
    {
        $item = ItemDefinition::where('slug', $slug)->where('is_active', true)->first();

        if ($item === null) {
            throw new GameRuleException('Unknown item.');
        }

        return $item;
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'business';
        $slug = $base;
        $i = 2;

        while (Business::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}