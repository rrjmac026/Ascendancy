<?php

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Enums\Life\CharacterStatus;
use App\Enums\Organizations\FactionType;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Conflict\ConflictEvent;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\User;
use App\Models\World\City;
use App\Models\World\District;
use App\Services\Conflict\ConflictProcessor;
use App\Services\Conflict\ConflictService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Organizations\FactionService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\WorldSeeder;

beforeEach(function () {
    $this->seed(CurrencySeeder::class);
    $this->seed(WorldSeeder::class);
});

function hpWarCharacter(string $name, int $endurance = 4): Character
{
    $character = Character::create([
        'user_id' => User::factory()->create()->id,
        'name' => $name,
        'city_id' => City::first()->id,
        'district_id' => District::first()->id,
        'status' => CharacterStatus::Active,
        'energy' => 100,
        'energy_updated_at' => now(),
    ]);

    $character->stats()->create(['key' => 'endurance', 'value' => $endurance]);

    app(TransferService::class)->mint(
        app(WalletService::class)->openFor($character),
        1_000_000,
        TransactionType::StarterGrant,
        'test grant',
        "hp-grant:{$character->id}",
    );

    return $character;
}

function hpWarFaction(Character $leader, string $name): Faction
{
    $type = collect(FactionType::cases())->first(fn ($t) => $t->playerCreatable());

    return app(FactionService::class)->create($leader, $name, $type, null, "hp-key-{$name}");
}

/** Alice leads the attackers, Carl leads the defenders. The war is already in its fighting phase, 100 troops each. */
function hpWarScenario(): array
{
    $alice = hpWarCharacter('Alice');
    $carl = hpWarCharacter('Carl');

    $attackers = hpWarFaction($alice, 'Attackers');
    $defenders = hpWarFaction($carl, 'Defenders');

    $conflict = Conflict::create([
        'attacker_faction_id' => $attackers->id,
        'defender_faction_id' => $defenders->id,
        'district_id' => District::first()->id,
        'declared_by_character_id' => $alice->id,
        'status' => ConflictStatus::Active,
        'idempotency_key' => 'hp-test-war',
        'starts_at' => now()->subMinute(),
        'ends_at' => now()->addMinutes(5),
        'last_tick_at' => now()->subSeconds(35), // 3 battle ticks are due
        'attacker_troops' => 100,
        'defender_troops' => 100,
    ]);

    // Members must have joined before the war was declared.
    FactionMembership::query()->update(['joined_at' => now()->subHour()]);

    return compact('alice', 'carl', 'attackers', 'defenders', 'conflict');
}

function hpWarOnField(Conflict $c, Faction $f, Character $who, int $hp): ConflictContribution
{
    return ConflictContribution::create([
        'conflict_id' => $c->id,
        'faction_id' => $f->id,
        'character_id' => $who->id,
        'points' => 1,
        'actions' => 1,
        'hp' => $hp,
        'max_hp' => $hp,
    ]);
}

function hpOf(Conflict $c, Character $who): int
{
    return (int) ConflictContribution::where('conflict_id', $c->id)->where('character_id', $who->id)->value('hp');
}

it('sets war HP from endurance on the first fight', function () {
    ['alice' => $alice, 'conflict' => $c] = hpWarScenario();

    app(ConflictService::class)->fight($alice, $c);

    $row = ConflictContribution::where('conflict_id', $c->id)->where('character_id', $alice->id)->first();

    // 50 base + 5 per endurance point (endurance 4) = 70
    expect($row->max_hp)->toBe(70);
    expect($row->hp)->toBe(70);
});

it('does not let a knocked-out player fight', function () {
    ['alice' => $alice, 'attackers' => $a, 'conflict' => $c] = hpWarScenario();

    hpWarOnField($c, $a, $alice, 0);

    expect(fn () => app(ConflictService::class)->fight($alice, $c))->toThrow(GameRuleException::class);
});

it('lets a fight hit knock out an enemy fighter and logs it', function () {
    ['alice' => $alice, 'carl' => $carl, 'defenders' => $d, 'conflict' => $c] = hpWarScenario();

    hpWarOnField($c, $d, $carl, 1);

    app(ConflictService::class)->fight($alice, $c);

    $row = ConflictContribution::where('conflict_id', $c->id)->where('character_id', $carl->id)->first();
    expect($row->hp)->toBe(0);
    expect($row->downed_at)->not->toBeNull();

    $event = ConflictEvent::where('conflict_id', $c->id)->where('kind', 'down')->first();
    expect($event)->not->toBeNull();
    expect($event->character_id)->toBe($carl->id);
    expect($event->side)->toBe('defender');
});

it('hurts the players on the field when battle ticks run', function () {
    ['alice' => $alice, 'carl' => $carl, 'attackers' => $a, 'defenders' => $d, 'conflict' => $c] = hpWarScenario();

    hpWarOnField($c, $a, $alice, 1000);
    hpWarOnField($c, $d, $carl, 1000);

    app(ConflictProcessor::class)->process($c->id);

    expect(hpOf($c, $alice))->toBeLessThan(1000);
    expect(hpOf($c, $carl))->toBeLessThan(1000);
});

it('knocks a player out and logs it when enemy troops wear them down', function () {
    ['carl' => $carl, 'defenders' => $d, 'conflict' => $c] = hpWarScenario();

    hpWarOnField($c, $d, $carl, 1);

    app(ConflictProcessor::class)->process($c->id);

    expect(hpOf($c, $carl))->toBe(0);

    $event = ConflictEvent::where('conflict_id', $c->id)->where('kind', 'down')->first();
    expect($event)->not->toBeNull();
    expect($event->character_id)->toBe($carl->id);
    expect($event->side)->toBe('defender');
});