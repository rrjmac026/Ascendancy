<?php

use App\Enums\Economy\TransactionType;
use App\Enums\Organizations\FactionType;
use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\User;
use App\Models\World\Location;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Life\CharacterService;
use App\Services\Organizations\FactionService;
use App\Services\World\PropertyService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\PropertySeeder;
use Database\Seeders\WorldSeeder;

beforeEach(function () {
    $this->seed([CurrencySeeder::class, WorldSeeder::class, PropertySeeder::class]);
    config(['ascendancy.property.max_per_character' => 5]);
});

/** A real character living in the n-th seeded home, with extra cash on top of the starter money. */
function propBuyer(int $homeIndex, int $extraCash = 5_000_000): Character
{
    $home = Location::where('type', 'home')->orderBy('id')->get()[$homeIndex];

    $c = app(CharacterService::class)->create(
        User::factory()->create(),
        ['name' => 'Buyer'.$homeIndex.'x'.random_int(100, 999), 'home' => $home->slug],
    );

    if ($extraCash > 0) {
        app(TransferService::class)->mint(
            app(WalletService::class)->forOwner($c),
            $extraCash,
            TransactionType::AdminAdjustment,
            'test',
            'prop-fund-'.uniqid(),
            null,
            [],
        );
    }

    return $c->fresh();
}

/** A faction led by $leader, with a funded treasury. */
function propFaction(Character $leader, string $name = 'Estate Co', int $treasury = 5_000_000): Faction
{
    $f = app(FactionService::class)->create($leader, $name, FactionType::from('gang'), null, 'found-'.uniqid());

    app(TransferService::class)->mint(
        $f->treasury()->first(),
        $treasury,
        TransactionType::AdminAdjustment,
        'test',
        'prop-treasury-'.uniqid(),
        null,
        [],
    );

    return $f;
}

function propBalance(Character $c): int
{
    return (int) app(WalletService::class)->forOwner($c)->balance;
}

function propBuy(Character $c, string $slug, string $buyer = 'me', string $purpose = 'business', ?string $key = null): Location
{
    $loc = Location::where('slug', $slug)->firstOrFail();

    return app(PropertyService::class)->buy($c, $loc->id, $buyer, $purpose, $key ?? 'k-'.uniqid());
}

it('buys a business building for yourself: pays, takes ownership, records the purpose', function () {
    $c = propBuyer(0);
    $before = propBalance($c);

    $loc = propBuy($c, 'rail-depot');

    expect(propBalance($c))->toBe($before - 350_000)
        ->and($loc->fresh()->owner_id)->toBe($c->id)
        ->and($loc->fresh()->owner_type)->toBe($c->getMorphClass())
        ->and($loc->fresh()->purpose)->toBe('business')
        ->and($loc->fresh()->purchased_at)->not->toBeNull();
});

it('rejects a purchase the character cannot afford and leaves the building unowned', function () {
    $c = propBuyer(0, extraCash: 0); // only the starter cash

    expect(fn () => propBuy($c, 'skyline-tower'))->toThrow(GameRuleException::class);

    expect(Location::where('slug', 'skyline-tower')->value('owner_id'))->toBeNull();
});

it('does not charge twice when the same purchase is replayed', function () {
    $c = propBuyer(0);
    $loc = Location::where('slug', 'rail-depot')->firstOrFail();
    $service = app(PropertyService::class);

    $service->buy($c, $loc->id, 'me', 'business', 'same-key');
    $afterFirst = propBalance($c);
    $service->buy($c, $loc->id, 'me', 'business', 'same-key');

    expect(propBalance($c))->toBe($afterFirst);
});

it('refuses a building somebody else already owns', function () {
    $first = propBuyer(0);
    $second = propBuyer(1);

    propBuy($first, 'rail-depot');
    $before = propBalance($second);

    expect(fn () => propBuy($second, 'rail-depot'))->toThrow(GameRuleException::class, 'already owns');
    expect(propBalance($second))->toBe($before);
});

it('refuses to sell a home somebody lives in', function () {
    $resident = propBuyer(0);
    $buyer = propBuyer(1);

    $residentHome = Location::whereKey($resident->home_location_id)->firstOrFail();
    $residentHome->update(['price' => 100_000]); // make sure it is listed

    expect(fn () => propBuy($buyer, $residentHome->slug, 'me', 'home'))
        ->toThrow(GameRuleException::class, 'Someone lives there');
});

it('buys a free house as a home', function () {
    $c = propBuyer(0);
    $home = Location::where('type', 'home')->whereNotNull('price')->whereNull('owner_id')->orderByDesc('id')->firstOrFail();
    $before = propBalance($c);

    // Even if the request says "business", a house is always recorded as a home.
    $bought = propBuy($c, $home->slug, 'me', 'business');

    expect($bought->fresh()->purpose)->toBe('home')
        ->and(propBalance($c))->toBe($before - $home->price);
});

it('does not let a faction buy a home', function () {
    $leader = propBuyer(0);
    propFaction($leader);
    $home = Location::where('type', 'home')->whereNotNull('price')->whereNull('owner_id')->orderByDesc('id')->firstOrFail();

    expect(fn () => propBuy($leader, $home->slug, 'faction', 'home'))
        ->toThrow(GameRuleException::class, 'only be bought by a player');
});

it('buys a faction HQ from the treasury, not the leaders wallet', function () {
    $leader = propBuyer(0);
    $faction = propFaction($leader);
    $wallet = propBalance($leader);
    $treasury = (int) $faction->treasury()->first()->balance;

    $loc = propBuy($leader, 'rail-depot', 'faction', 'hq');

    expect((int) $faction->treasury()->first()->balance)->toBe($treasury - 350_000)
        ->and(propBalance($leader))->toBe($wallet)
        ->and($loc->fresh()->owner_type)->toBe($faction->getMorphClass())
        ->and($loc->fresh()->owner_id)->toBe($faction->id)
        ->and($loc->fresh()->purpose)->toBe('hq');
});

it('allows only one headquarters per faction', function () {
    $leader = propBuyer(0);
    propFaction($leader);

    propBuy($leader, 'rail-depot', 'faction', 'hq');

    expect(fn () => propBuy($leader, 'container-depot', 'faction', 'hq'))
        ->toThrow(GameRuleException::class, 'already has a headquarters');
});

it('rejects a faction purchase from someone with no faction', function () {
    $loner = propBuyer(0);

    expect(fn () => propBuy($loner, 'rail-depot', 'faction', 'hq'))
        ->toThrow(GameRuleException::class, 'not in a faction');
});

it('enforces the per-character building limit', function () {
    config(['ascendancy.property.max_per_character' => 1]);
    $c = propBuyer(0);

    propBuy($c, 'rail-depot');

    expect(fn () => propBuy($c, 'container-depot'))->toThrow(GameRuleException::class, 'maximum number');
});