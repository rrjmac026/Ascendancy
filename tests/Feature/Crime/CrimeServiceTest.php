<?php

use App\Enums\Life\ActivityStatus;
use App\Enums\Life\ActivityType;
use App\Enums\Life\CharacterStatus;
use App\Exceptions\GameRuleException;
use App\Models\Justice\CrimeAttempt;
use App\Models\Life\Character;
use App\Models\Life\ScheduledActivity;
use App\Models\User;
use App\Models\World\Location;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Justice\CrimeService;
use App\Services\Life\ActivityProcessor;
use App\Services\Life\CharacterService;
use App\Services\Life\EnergyService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\WorldSeeder;

beforeEach(function () {
    $this->seed([CurrencySeeder::class, WorldSeeder::class]);
});

/** A real character, created through the real service (wallet, stats, home, starter cash). */
function makeCrimeCharacter(): Character
{
    $home = Location::where('type', 'home')->firstOrFail();

    return app(CharacterService::class)->create(
        User::factory()->create(),
        ['name' => 'Tester'.random_int(100, 999), 'home' => $home->slug],
    );
}

/** CrimeService with the dice fixed. 1 always succeeds, 100 always fails (chance is clamped to 5-95). */
function crimeServiceRolling(int $roll): CrimeService
{
    $service = new class($roll,
        app(EnergyService::class),
        app(WalletService::class),
        app(TransferService::class),
        app(OutboxService::class),
        app(ActivityProcessor::class),
    ) extends CrimeService {
        public function __construct(private int $forcedRoll, ...$deps)
        {
            parent::__construct(...$deps);
        }

        protected function roll(): int
        {
            return $this->forcedRoll;
        }
    };

    app()->instance(CrimeService::class, $service);

    return $service;
}

function crimeBalance(Character $c): int
{
    return (int) app(WalletService::class)->forOwner($c)->balance;
}

it('pays out and spends energy on a successful crime', function () {
    $c = makeCrimeCharacter();
    $start = crimeBalance($c);

    $attempt = crimeServiceRolling(1)->attempt($c, 'pickpocket', 'key-1');

    expect($attempt->success)->toBeTrue()
        ->and($attempt->payout)->toBeBetween(2_000, 6_000)
        ->and($attempt->jail_minutes)->toBe(0)
        ->and(crimeBalance($c))->toBe($start + $attempt->payout)
        ->and(app(EnergyService::class)->current($c->fresh()))->toBe(95)
        ->and($c->fresh()->status)->toBe(CharacterStatus::Active);
});

it('jails the character on a failed crime and pays nothing', function () {
    $c = makeCrimeCharacter();
    $start = crimeBalance($c);

    $attempt = crimeServiceRolling(100)->attempt($c, 'pickpocket', 'key-1');

    $jail = ScheduledActivity::where('character_id', $c->id)->where('type', ActivityType::Jail->value)->first();

    expect($attempt->success)->toBeFalse()
        ->and($attempt->payout)->toBe(0)
        ->and($attempt->jail_minutes)->toBe(2)
        ->and(crimeBalance($c))->toBe($start)
        ->and($c->fresh()->status)->toBe(CharacterStatus::Jailed)
        ->and($jail)->not->toBeNull()
        ->and($jail->status)->toBe(ActivityStatus::Pending)
        ->and($jail->active_character_id)->toBe($c->id);
});

it('does not charge twice when the same idempotency key is replayed', function () {
    $c = makeCrimeCharacter();
    $service = crimeServiceRolling(1);

    $first = $service->attempt($c, 'pickpocket', 'same-key');
    $balanceAfterFirst = crimeBalance($c);
    $second = $service->attempt($c, 'pickpocket', 'same-key');

    expect($second->id)->toBe($first->id)
        ->and(CrimeAttempt::where('character_id', $c->id)->count())->toBe(1)
        ->and(crimeBalance($c))->toBe($balanceAfterFirst)
        ->and(app(EnergyService::class)->current($c->fresh()))->toBe(95);
});

it('rejects an attempt without enough energy and records nothing', function () {
    $c = makeCrimeCharacter();
    $c->forceFill(['energy' => 0, 'energy_updated_at' => now()])->save();

    expect(fn () => crimeServiceRolling(1)->attempt($c, 'pickpocket', 'k'))
        ->toThrow(GameRuleException::class);

    expect(CrimeAttempt::count())->toBe(0);
});

it('rejects an unknown crime', function () {
    $c = makeCrimeCharacter();

    expect(fn () => crimeServiceRolling(1)->attempt($c, 'nope', 'k'))
        ->toThrow(GameRuleException::class, 'Unknown crime.');
});

it('blocks new crimes while jailed', function () {
    $c = makeCrimeCharacter();
    $service = crimeServiceRolling(100);

    $service->attempt($c, 'pickpocket', 'k1');

    expect(fn () => $service->attempt($c->fresh(), 'pickpocket', 'k2'))
        ->toThrow(GameRuleException::class);
    expect(CrimeAttempt::count())->toBe(1);
});

it('lets the character pay bail and walk free', function () {
    $c = makeCrimeCharacter();
    $service = crimeServiceRolling(100);
    $service->attempt($c, 'pickpocket', 'k1');
    $before = crimeBalance($c);

    $cost = $service->bail($c->fresh(), 'bail-1');

    $jail = ScheduledActivity::where('character_id', $c->id)->where('type', ActivityType::Jail->value)->first();

    expect($cost)->toBeGreaterThan(0)
        ->and(crimeBalance($c))->toBe($before - $cost)
        ->and($c->fresh()->status)->toBe(CharacterStatus::Active)
        ->and($jail->status)->toBe(ActivityStatus::Completed)
        ->and($jail->active_character_id)->toBeNull();
});

it('refuses bail when not in jail', function () {
    $c = makeCrimeCharacter();

    expect(fn () => crimeServiceRolling(1)->bail($c, 'bail-1'))
        ->toThrow(GameRuleException::class, 'You are not in jail.');
});

it('refuses bail the character cannot afford', function () {
    $c = makeCrimeCharacter();
    $service = crimeServiceRolling(100);
    $service->attempt($c, 'pickpocket', 'k1');

    // Drain the wallet.
    $wallet = app(WalletService::class)->forOwner($c);
    $wallet->forceFill(['balance' => 0])->save();

    expect(fn () => $service->bail($c->fresh(), 'bail-1'))
        ->toThrow(GameRuleException::class);
    expect($c->fresh()->status)->toBe(CharacterStatus::Jailed);
});

it('releases the prisoner when the scheduler processes the due jail', function () {
    $c = makeCrimeCharacter();
    crimeServiceRolling(100)->attempt($c, 'pickpocket', 'k1');

    $jail = ScheduledActivity::where('character_id', $c->id)->where('type', ActivityType::Jail->value)->firstOrFail();
    $jail->update(['due_at' => now()->subMinute()]);

    app(ActivityProcessor::class)->process($jail->id);

    expect($c->fresh()->status)->toBe(CharacterStatus::Active)
        ->and($jail->fresh()->status)->toBe(ActivityStatus::Completed);
});

it('keeps the chance between 5 and 95 percent', function () {
    $c = makeCrimeCharacter();
    $service = crimeServiceRolling(1);
    $def = config('ascendancy.crime.crimes.pickpocket');

    expect($service->chance($c, $def))->toBe(55);

    $c->stats()->where('key', 'dexterity')->update(['value' => 100]);
    expect($service->chance($c, $def))->toBe(95);

    $def['base_chance'] = -50;
    $c->stats()->where('key', 'dexterity')->update(['value' => 0]);
    expect($service->chance($c, $def))->toBe(5);
});