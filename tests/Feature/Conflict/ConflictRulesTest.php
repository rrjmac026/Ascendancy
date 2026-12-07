<?php

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Enums\Organizations\FactionType;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\User;
use App\Models\World\District;
use App\Models\World\Location;
use App\Services\Conflict\ConflictProcessor;
use App\Services\Conflict\ConflictService;
use App\Services\Conflict\WarPrizeService;
use App\Services\Conflict\WarRosterService;
use App\Services\Core\GameSettings;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Life\CharacterService;
use App\Services\Organizations\FactionService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\WorldSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed([CurrencySeeder::class, WorldSeeder::class]);

    config([
        'ascendancy.conflict.cooldown_minutes' => 0,
        'ascendancy.conflict.shield_minutes' => 0,
        'ascendancy.conflict.influence_gain' => 100,
        'ascendancy.conflict.influence_loss' => 50,
        'ascendancy.district_income.influence_cap' => 500,
    ]);
});

/** A leader with a funded wallet, a founded faction and a funded treasury. Returns [leader, faction]. */
function warFaction(string $name): array
{
    static $n = 0;
    $home = Location::where('type', 'home')->orderBy('id')->get()[$n++];

    $leader = app(CharacterService::class)->create(
        User::factory()->create(),
        ['name' => 'War'.$n.'x'.random_int(100, 999), 'home' => $home->slug],
    );

    $transfers = app(TransferService::class);
    $transfers->mint(app(WalletService::class)->forOwner($leader), 1_000_000, TransactionType::AdminAdjustment, 'test', 'fund-w-'.uniqid(), null, []);

    $faction = app(FactionService::class)->create($leader, $name, FactionType::from('gang'), null, 'found-'.uniqid());

    $transfers->mint($faction->treasury()->first(), 1_000_000, TransactionType::AdminAdjustment, 'test', 'fund-t-'.uniqid(), null, []);

    return [$leader->fresh(), $faction];
}

function warDistrict(int $i = 0): District
{
    return District::orderBy('id')->get()[$i];
}

function warDeclare(Character $leader, Faction $attacker, Faction $defender, District $d): Conflict
{
    return app(ConflictService::class)->declare($leader, $attacker, $defender, $d, 'k-'.uniqid());
}

/** Put a fighter on the roster with a fixed (already snapshotted) power. */
function warRoster(Conflict $c, Character $who, Faction $f, int $power): void
{
    ConflictContribution::create([
        'conflict_id' => $c->id,
        'faction_id' => $f->id,
        'character_id' => $who->id,
        'points' => $power,
        'in_roster' => true,
        'joined_at' => now(),
    ]);
}

/** A processor whose dice roll is forced. */
function warProcessor(bool $attackerWins): ConflictProcessor
{
    return new class(app(OutboxService::class), app(GameSettings::class), app(WarPrizeService::class), app(TransferService::class), app(WarRosterService::class), $attackerWins) extends ConflictProcessor
    {
        public function __construct($outbox, $settings, $prizes, $transfers, $roster, private bool $win)
        {
            parent::__construct($outbox, $settings, $prizes, $transfers, $roster);
        }

        protected function roll(float $chance): bool
        {
            return $this->win;
        }
    };
}

/** Mark the war as already started (so power is NOT re-snapshotted), time up, then resolve it. */
function warFinish(Conflict $c, bool $attackerWins = true): Conflict
{
    $c->update([
        'status' => ConflictStatus::Active,
        'starts_at' => now()->subMinutes(10),
        'ends_at' => now()->subMinute(),
    ]);

    warProcessor($attackerWins)->process($c->id);

    return $c->fresh();
}

function warInfluence(Faction $f, District $d): int
{
    return (int) DistrictInfluence::where('district_id', $d->id)->where('faction_id', $f->id)->value('points');
}

/* ---------- declaration rules ---------- */

it('declares a war and burns the cost from the faction treasury', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');

    $c = warDeclare($leader, $a, $b, warDistrict());

    expect($c->status)->toBe(ConflictStatus::Preparation)
        ->and((int) $a->treasury()->first()->balance)->toBe(1_000_000 - 100_000);
});

it('blocks a declaration when the attacker is already at war', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    [, $c] = warFaction('Charlie');

    warDeclare($leader, $a, $b, warDistrict(0));

    expect(fn () => warDeclare($leader, $a, $c, warDistrict(1)))->toThrow(GameRuleException::class, 'already in an unresolved war');
});

it('blocks a declaration on a defender that is already at war', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    [$cLeader, $c] = warFaction('Charlie');

    warDeclare($aLeader, $a, $b, warDistrict(0));

    expect(fn () => warDeclare($cLeader, $c, $b, warDistrict(1)))->toThrow(GameRuleException::class, 'already in an unresolved war');
});

it('only lets you attack a district the defender holds, or an unclaimed one', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    [, $c] = warFaction('Charlie');
    $district = warDistrict();
    $other = warDistrict(1);

    // Charlie holds the district. Bravo holds land somewhere else, but not here.
    DistrictInfluence::create(['district_id' => $district->id, 'faction_id' => $c->id, 'points' => 10]);
    DistrictInfluence::create(['district_id' => $other->id, 'faction_id' => $b->id, 'points' => 10]);

    expect(fn () => warDeclare($leader, $a, $b, $district))->toThrow(GameRuleException::class, 'has no influence');

    // Attacking the holder is fine.
    expect(warDeclare($leader, $a, $c, $district)->district_id)->toBe($district->id);

    // A landless defender can be attacked anywhere.
    [$dLeader, $d] = warFaction('Delta');
    [, $e] = warFaction('Echo');
    expect(warDeclare($dLeader, $d, $e, $other)->status)->toBe(ConflictStatus::Preparation);
});

it('protects a faction that just lost a war', function () {
    config(['ascendancy.conflict.shield_minutes' => 60]);

    [$aLeader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    [$cLeader, $c] = warFaction('Charlie');

    $war = warDeclare($aLeader, $a, $b, warDistrict(0));
    warRoster($war, $aLeader, $a, 50); // Bravo sends nobody, Alpha wins
    warFinish($war);

    expect(fn () => warDeclare($cLeader, $c, $b, warDistrict(1)))->toThrow(GameRuleException::class, 'protected');
});

/* ---------- lifecycle ---------- */

it('resolves with the forced roll, moves influence and records the summary', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [$bLeader, $b] = warFaction('Bravo');
    $district = warDistrict();

    $war = warDeclare($aLeader, $a, $b, $district);
    warRoster($war, $aLeader, $a, 50);
    warRoster($war, $bLeader, $b, 50);

    $war = warFinish($war, attackerWins: true);

    expect($war->status)->toBe(ConflictStatus::Resolved)
        ->and($war->winner_faction_id)->toBe($a->id)
        ->and($war->active_district_id)->toBeNull()
        ->and($war->summary['outcome'])->toBe('attacker_victory')
        ->and($war->summary['upset'])->toBeFalse()
        ->and($war->summary['attacker_chance'])->toEqual(50)
        ->and(warInfluence($a, $district))->toBe(100)
        ->and(warInfluence($b, $district))->toBe(0);
});

it('flags an underdog win as an upset', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [$bLeader, $b] = warFaction('Bravo');

    $war = warDeclare($aLeader, $a, $b, warDistrict());
    warRoster($war, $aLeader, $a, 10);
    warRoster($war, $bLeader, $b, 90);

    $war = warFinish($war, attackerWins: true);

    expect($war->winner_faction_id)->toBe($a->id)
        ->and($war->summary['upset'])->toBeTrue();
});

it('is not an upset when the favorite wins', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [$bLeader, $b] = warFaction('Bravo');

    $war = warDeclare($aLeader, $a, $b, warDistrict());
    warRoster($war, $aLeader, $a, 10);
    warRoster($war, $bLeader, $b, 90);

    $war = warFinish($war, attackerWins: false);

    expect($war->winner_faction_id)->toBe($b->id)
        ->and($war->summary['upset'])->toBeFalse();
});

it('pays the plunder prize to the winning side', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [$bLeader, $b] = warFaction('Bravo');

    $war = warDeclare($aLeader, $a, $b, warDistrict());
    warRoster($war, $aLeader, $a, 50);
    warRoster($war, $bLeader, $b, 50);

    $war = warFinish($war, attackerWins: true);

    // 10% of Bravo's 1,000,000 treasury
    expect($war->summary['prize']['plunder'])->toBe(100_000)
        ->and((int) $b->treasury()->first()->balance)->toBe(900_000);
});

it('is a stalemate when nobody signed up', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $district = warDistrict();

    $war = warFinish(warDeclare($leader, $a, $b, $district));

    expect($war->summary['outcome'])->toBe('stalemate')
        ->and($war->winner_faction_id)->toBeNull()
        ->and(warInfluence($a, $district))->toBe(0);
});

it('gives the win to the only side that showed up, whatever the roll says', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');

    $war = warDeclare($aLeader, $a, $b, warDistrict());
    warRoster($war, $aLeader, $a, 5);

    $war = warFinish($war, attackerWins: false); // roll would say defender, but it is never rolled

    expect($war->winner_faction_id)->toBe($a->id);
});

it('ignores benched fighters', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [$bLeader, $b] = warFaction('Bravo');

    $war = warDeclare($aLeader, $a, $b, warDistrict());
    warRoster($war, $aLeader, $a, 50);
    ConflictContribution::where('conflict_id', $war->id)->update(['in_roster' => false]);
    warRoster($war, $bLeader, $b, 5);

    $war = warFinish($war, attackerWins: true);

    expect($war->winner_faction_id)->toBe($b->id)
        ->and($war->summary['attacker_roster'])->toBe(0);
});

it('never lets influence go past the cap', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [$bLeader, $b] = warFaction('Bravo');
    $district = warDistrict();

    DistrictInfluence::create(['district_id' => $district->id, 'faction_id' => $a->id, 'points' => 480]);
    DistrictInfluence::create(['district_id' => $district->id, 'faction_id' => $b->id, 'points' => 10]);

    $war = warDeclare($aLeader, $a, $b, $district);
    warRoster($war, $aLeader, $a, 50);
    warRoster($war, $bLeader, $b, 50);
    warFinish($war, attackerWins: true);

    expect(warInfluence($a, $district))->toBe(500)
        ->and(warInfluence($b, $district))->toBe(0);
});

/* ---------- odds ---------- */

it('clamps the win chance to 5-95 and uses 50 when both sides are 0', function () {
    $roster = app(WarRosterService::class);

    expect($roster->attackerChance(0, 0))->toBe(50.0)
        ->and($roster->attackerChance(10_000, 1))->toBe(95.0)
        ->and($roster->attackerChance(1, 10_000))->toBe(5.0)
        ->and($roster->attackerChance(100, 100))->toBe(50.0);
});

/* ---------- leaderboard win-rate math ---------- */

it('ranks factions by wins and computes win rate with stalemates in the denominator', function () {
    [$aLeader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $district = warDistrict();

    $make = fn (Faction $att, Faction $def, ?Faction $winner) => Conflict::create([
        'attacker_faction_id' => $att->id,
        'defender_faction_id' => $def->id,
        'district_id' => $district->id,
        'declared_by_character_id' => $aLeader->id,
        'status' => ConflictStatus::Resolved,
        'idempotency_key' => 'rank-'.uniqid(),
        'winner_faction_id' => $winner?->id,
        'starts_at' => now()->subHour(),
        'ends_at' => now()->subMinutes(50),
        'resolved_at' => now()->subMinutes(50),
    ]);

    $make($a, $b, $a);
    $make($b, $a, $a);
    $make($a, $b, null);

    $this->actingAs($aLeader->user)
        ->get('/factions?scope=all')
        ->assertInertia(fn (Assert $page) => $page
            ->where('factions.0.slug', $a->slug)
            ->where('factions.0.rank', 1)
            ->where('factions.0.wins', 2)
            ->where('factions.0.wars', 3)
            ->where('factions.0.win_rate', 67)
            ->where('factions.1.slug', $b->slug)
            ->where('factions.1.wins', 0)
            ->where('factions.1.win_rate', 0));
});