<?php

namespace App\Services\World;

use App\Enums\Economy\TransactionType;
use App\Enums\World\LocationType;
use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Models\World\Location;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use Illuminate\Support\Facades\DB;

/**
 * Buying buildings: houses, warehouses, docks, offices, shops...
 * Public buildings (bank, hospital, police, prison, government) are never for sale.
 * Homes can only be bought by a player for themselves.
 */
class PropertyService
{
    /** Location types that can be bought. */
    public const BUYABLE_TYPES = ['home', 'business', 'workplace', 'market', 'training', 'strategic'];

    public const PURPOSE_HQ = 'hq';
    public const PURPOSE_BUSINESS = 'business';
    public const PURPOSE_HOME = 'home';

    public function __construct(
        private readonly TransferService $transfers,
        private readonly OutboxService $outbox,
    ) {}

    public function maxPerCharacter(): int
    {
        return (int) config('ascendancy.property.max_per_character', 5);
    }

    /**
     * The buyer's money / limits / faction context. Used by the Properties page and the Town Map.
     *
     * @return array<string, mixed>
     */
    public function context(Character $character): array
    {
        [$faction, $canBuy] = $this->factionContext($character);
        $wallet = $character->wallets()->firstOrFail();

        return [
            'available' => $wallet->available(),
            'owned' => $this->ownedByCharacter($character),
            'max_owned' => $this->maxPerCharacter(),
            'faction' => $faction === null ? null : [
                'name' => $faction->name,
                'can_buy' => $canBuy,
                'treasury' => (int) ($faction->treasury()->first()?->balance ?? 0),
                'has_hq' => $this->factionHasHq($faction),
            ],
        ];
    }

    /**
     * Everything for the properties page.
     *
     * @return array<string, mixed>
     */
    public function overview(Character $character): array
    {
        [$faction] = $this->factionContext($character);

        $properties = Location::with(['district:id,name', 'owner'])
            ->whereIn('type', self::BUYABLE_TYPES)
            ->whereNotNull('price')
            ->orderBy('district_id')
            ->orderBy('name')
            ->get()
            ->map(function (Location $l) use ($character, $faction) {
                $owner = $l->owner;
                $isMine = $owner instanceof Character
                    ? $owner->id === $character->id
                    : ($owner instanceof Faction && $faction?->id === $owner->id);

                return [
                    'id' => $l->id,
                    'name' => $l->name,
                    'type' => $l->type->value,
                    'district' => $l->district->name,
                    'price' => $l->price,
                    'map_x' => $l->map_x,
                    'map_y' => $l->map_y,
                    'owner_name' => $owner?->name,
                    'owner_kind' => $owner === null ? null : ($owner instanceof Faction ? 'faction' : 'player'),
                    'purpose' => $l->purpose,
                    'is_mine' => $isMine,
                ];
            })
            ->values();

        return [
            'properties' => $properties,
            'me' => $this->context($character),
        ];
    }

    /**
     * Buy a building for yourself ('me') or for your faction ('faction').
     */
    public function buy(Character $actor, int $locationId, string $buyer, string $purpose, string $idempotencyKey): Location
    {
        $purposes = [self::PURPOSE_HQ, self::PURPOSE_BUSINESS, self::PURPOSE_HOME];

        if (! in_array($buyer, ['me', 'faction'], true) || ! in_array($purpose, $purposes, true)) {
            throw new GameRuleException('Invalid purchase request.');
        }
        if ($buyer === 'me' && $purpose === self::PURPOSE_HQ) {
            throw new GameRuleException('Only a faction can have a headquarters.');
        }

        return DB::transaction(function () use ($actor, $locationId, $buyer, $purpose, $idempotencyKey) {
            // Lock the character, then the building: two buyers take turns.
            $char = Character::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $loc = Location::whereKey($locationId)->lockForUpdate()->first();

            if ($loc === null || ! in_array($loc->type->value, self::BUYABLE_TYPES, true) || $loc->price === null) {
                throw new GameRuleException('That building is not for sale.');
            }

            // Homes are personal; everything else is a business site or an HQ.
            $isHome = $loc->type === LocationType::Home;
            if ($isHome) {
                if ($buyer !== 'me') {
                    throw new GameRuleException('A home can only be bought by a player, not a faction.');
                }
                $purpose = self::PURPOSE_HOME;
            } elseif ($purpose === self::PURPOSE_HOME) {
                throw new GameRuleException('Only a house can be bought as a home.');
            }

            if ($buyer === 'faction') {
                [$faction, $canBuy] = $this->factionContext($char);
                if ($faction === null) {
                    throw new GameRuleException('You are not in a faction.');
                }
                if (! $canBuy) {
                    throw new GameRuleException('Your rank cannot spend the faction treasury.');
                }
                $owner = $faction;
                $payer = $faction->treasury()->firstOrFail();
            } else {
                $owner = $char;
                $payer = $char->wallets()->firstOrFail();
            }

            // Replaying the same purchase is harmless.
            if ($loc->owner_type === $owner->getMorphClass() && (int) $loc->owner_id === $owner->id) {
                return $loc;
            }
            if ($loc->owner_id !== null) {
                throw new GameRuleException('Someone already owns that building.');
            }

            // Nobody can be bought out of their own home.
            if ($isHome && Character::where('home_location_id', $loc->id)->where('id', '!=', $char->id)->exists()) {
                throw new GameRuleException('Someone lives there, so it is not for sale.');
            }

            if ($buyer === 'me' && $this->ownedByCharacter($char) >= $this->maxPerCharacter()) {
                throw new GameRuleException('You already own the maximum number of buildings.');
            }
            if ($purpose === self::PURPOSE_HQ && $this->factionHasHq($owner)) {
                throw new GameRuleException('Your faction already has a headquarters.');
            }

            $this->transfers->burn(
                $payer,
                $loc->price,
                TransactionType::PropertyPurchase,
                "Bought {$loc->name}",
                "property-buy:{$loc->id}:{$char->id}:{$idempotencyKey}",
                $char->id,
                ['location_id' => $loc->id, 'buyer' => $buyer, 'purpose' => $purpose],
            );

                $loc->forceFill([
                'owner_type' => $owner->getMorphClass(),
                'owner_id' => $owner->id,
                'purpose' => $purpose,
                'purchased_at' => now(),
            ])->save();

            $this->outbox->record('property.purchased', [
                'location_id' => $loc->id,
                'owner_type' => $owner->getMorphClass(),
                'owner_id' => $owner->id,
                'purpose' => $purpose,
                'price' => $loc->price,
            ], 'location', $loc->id);

            return $loc;
        });
    }

    /* ---------- helpers ---------- */

    /** @return array{0: ?Faction, 1: bool} the character's faction and whether they may spend its treasury */
    private function factionContext(Character $character): array
    {
        $membership = FactionMembership::where('active_character_id', $character->id)->first();
        if ($membership === null) {
            return [null, false];
        }

        $faction = Faction::find($membership->faction_id);
        $rank = FactionRank::find($membership->rank_id);

        return [$faction, $faction !== null && $rank?->can(FactionRank::WITHDRAW_TREASURY) === true];
    }

    private function ownedByCharacter(Character $character): int
    {
        return Location::where('owner_type', $character->getMorphClass())->where('owner_id', $character->id)->count();
    }

    private function factionHasHq(Faction|Character $owner): bool
    {
        return $owner instanceof Faction
            && Location::where('owner_type', $owner->getMorphClass())
                ->where('owner_id', $owner->id)
                ->where('purpose', self::PURPOSE_HQ)
                ->exists();
    }
}