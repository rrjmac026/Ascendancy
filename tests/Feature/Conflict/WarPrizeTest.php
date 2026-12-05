<?php

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Enums\Life\CharacterStatus;
use App\Enums\Organizations\FactionType;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\User;
use App\Models\World\City;
use App\Models\World\District;
use App\Services\Conflict\WarPrizeService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Organizations\FactionService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\WorldSeeder;

beforeEach(function () {
    $this->seed(CurrencySeeder::class);
    $this->seed(WorldSeeder::class);
});

function prizeCharacter(string $name): Character
{
    $character = Character::create([
        'user_id' => User::factory()->create()->id,
        'name' => $name,
        'city_id' => City::first()->id,
        'district_id' => District::first()->id,
        'status' => CharacterStatus::Active,
    ]);

    app(TransferService::class)->mint(
        app(WalletService::class)->openFor($character),
        1_000_000,
        TransactionType::StarterGrant,
        'test grant',
        "test-grant:{$character->id}",
    );

    return $character;
}

function prizeFaction(Character $leader, string $name): Faction
{
    $type = collect(FactionType::cases())->first(fn ($t) => $t->playerCreatable());

    return app(FactionService::class)->create($leader, $name, $type, null, "key-{$name}");
}

function prizeBalance($owner): int
{
    return app(WalletService::class)->forOwner($owner)->balance;
}

/** Winners: Alice (leader) + Bob (member). Losers: Carl (leader) with 100,000 in the treasury. */
function prizeScenario(): array
{
    $alice = prizeCharacter('Alice');
    $bob = prizeCharacter('Bob');
    $carl = prizeCharacter('Carl');

    $winners = prizeFaction($alice, 'Winners');
    $losers = prizeFaction($carl, 'Losers');

    FactionMembership::create([
        'faction_id' => $winners->id,
        'character_id' => $bob->id,
        'rank_id' => $winners->ranks()->where('level', 10)->first()->id,
        'status' => FactionMembership::ACTIVE,
        'active_character_id' => $bob->id,
        'applied_at' => now(),
        'joined_at' => now(),
    ]);

    app(TransferService::class)->mint(
        $losers->treasury()->first(),
        100_000,
        TransactionType::AdminAdjustment,
        'test fund',
        "test-fund:{$losers->id}",
    );

    $conflict = Conflict::create([
        'attacker_faction_id' => $winners->id,
        'defender_faction_id' => $losers->id,
        'district_id' => District::first()->id,
        'declared_by_character_id' => $alice->id,
        'status' => ConflictStatus::Preparation,
        'idempotency_key' => 'test-war',
        'starts_at' => now(),
        'ends_at' => now()->addMinutes(5),
    ]);

    return compact('alice', 'bob', 'carl', 'winners', 'losers', 'conflict');
}

function prizeFought(Conflict $c, Faction $f, Character $who, int $points): void
{
    ConflictContribution::create([
        'conflict_id' => $c->id,
        'faction_id' => $f->id,
        'character_id' => $who->id,
        'points' => $points,
        'actions' => 1,
    ]);
}

it('splits the plunder between treasury, leader and fighters', function () {
    ['alice' => $alice, 'bob' => $bob, 'winners' => $w, 'losers' => $l, 'conflict' => $c] = prizeScenario();

    prizeFought($c, $w, $alice, 30);
    prizeFought($c, $w, $bob, 10);

    $aliceBefore = prizeBalance($alice);
    $bobBefore = prizeBalance($bob);

    $prize = app(WarPrizeService::class)->pay($c, $w->id, $l->id);

    // 10% of 100,000 = 10,000. Leader 10% = 1,000. Faction 50% = 5,000. Members get the 4,000 left.
    expect($prize)->toBe(['plunder' => 10_000, 'faction' => 5_000, 'leader' => 1_000, 'members' => 4_000]);

    expect(prizeBalance($l))->toBe(90_000);
    expect(prizeBalance($w))->toBe(5_000);
    expect(prizeBalance($alice))->toBe($aliceBefore + 1_000 + 3_000); // leader share + 30/40 of the pool
    expect(prizeBalance($bob))->toBe($bobBefore + 1_000);             // 10/40 of the pool
});

it('does not pay twice when run again', function () {
    ['alice' => $alice, 'bob' => $bob, 'winners' => $w, 'losers' => $l, 'conflict' => $c] = prizeScenario();

    prizeFought($c, $w, $alice, 30);
    prizeFought($c, $w, $bob, 10);

    app(WarPrizeService::class)->pay($c, $w->id, $l->id);

    $snapshot = [prizeBalance($l), prizeBalance($w), prizeBalance($alice), prizeBalance($bob)];

    app(WarPrizeService::class)->pay($c, $w->id, $l->id);

    expect([prizeBalance($l), prizeBalance($w), prizeBalance($alice), prizeBalance($bob)])->toBe($snapshot);
});

it('caps the plunder at the max setting', function () {
    config(['ascendancy.conflict.plunder_max' => 2_000]);

    ['alice' => $alice, 'winners' => $w, 'losers' => $l, 'conflict' => $c] = prizeScenario();
    prizeFought($c, $w, $alice, 20);

    $prize = app(WarPrizeService::class)->pay($c, $w->id, $l->id);

    expect($prize['plunder'])->toBe(2_000);
    expect(prizeBalance($l))->toBe(98_000);
});

it('keeps the fighters share in the treasury when nobody prizeFought', function () {
    ['winners' => $w, 'losers' => $l, 'conflict' => $c] = prizeScenario();

    $prize = app(WarPrizeService::class)->pay($c, $w->id, $l->id);

    expect($prize['members'])->toBe(0);
    expect($prize['leader'])->toBe(1_000);
    expect(prizeBalance($w))->toBe(9_000); // plunder minus the leader share
});

it('pays nothing when the loser treasury is empty', function () {
    ['winners' => $w, 'losers' => $l, 'conflict' => $c] = prizeScenario();

    // Drain the losers treasury first.
    app(TransferService::class)->burn(
        $l->treasury()->first(),
        100_000,
        TransactionType::Burn,
        'test drain',
        'test-drain',
    );

    $prize = app(WarPrizeService::class)->pay($c, $w->id, $l->id);

    expect($prize)->toBe(['plunder' => 0, 'faction' => 0, 'leader' => 0, 'members' => 0]);
    expect(prizeBalance($w))->toBe(0);
});