<?php

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Enums\Organizations\FactionType;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Conflict\FactionReserve;
use App\Models\Conflict\TroopMovement;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\User;
use App\Models\World\District;
use App\Models\World\Location;
use App\Services\Conflict\ArmyService;
use App\Services\Conflict\ConflictProcessor;
use App\Services\Conflict\ConflictService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Life\CharacterService;
use App\Services\Organizations\FactionService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\WorldSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed([CurrencySeeder::class, WorldSeeder::class]);

    // Fixed rules for the tests, whatever the live values are.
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

/** Force a conflict into a state and run the real processor once. */
function warFinish(Conflict $c, int $a, int $d, int $aSent, int $dSent, bool $timeUp = true): Conflict
{
    $c->update([
        'starts_at' => now()->subMinutes(10),
        'ends_at' => $timeUp ? now()->subMinute() : now()->addMinutes(10),
        'attacker_troops' => $a,
        'defender_troops' => $d,
        'attacker_troops_sent' => $aSent,
        'defender_troops_sent' => $dSent,
    ]);

    app(ConflictProcessor::class)->process($c->id);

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

    // Charlie holds the district, Bravo has nothing there.
        DistrictInfluence::create(['district_id' => District::where('id', '!=', $district->id)->first()->id, 'faction_id' => $b->id, 'points' => 10]);
    expect(fn () => warDeclare($leader, $a, $b, $district))->toThrow(GameRuleException::class, 'has no influence');

    // Attacking the holder is fine.
    expect(warDeclare($leader, $a, $c, $district)->district_id)->toBe($district->id);

    // An unclaimed district is fine too.
    [$dLeader, $d] = warFaction('Delta');
    [, $e] = warFaction('Echo');
    expect(warDeclare($dLeader, $d, $e, warDistrict(1))->status)->toBe(ConflictStatus::Preparation);
});

it('protects a faction that just lost a war', function () {
    config(['ascendancy.conflict.shield_minutes' => 60]);

    [$aLeader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    [$cLeader, $c] = warFaction('Charlie');

    $war = warDeclare($aLeader, $a, $b, warDistrict(0));
    warFinish($war, 50, 0, 50, 0); // Alpha wins, Bravo loses

    expect(fn () => warDeclare($cLeader, $c, $b, warDistrict(1)))->toThrow(GameRuleException::class, 'protected');
});

/* ---------- lifecycle ---------- */

it('resolves by surviving troops, moves influence and returns survivors to the reserve', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $district = warDistrict();

    $war = warFinish(warDeclare($leader, $a, $b, $district), 50, 0, 50, 0);

    expect($war->status)->toBe(ConflictStatus::Resolved)
        ->and($war->winner_faction_id)->toBe($a->id)
        ->and($war->active_district_id)->toBeNull()
        ->and($war->summary['outcome'])->toBe('attacker_victory')
        ->and($war->summary['attacker_troops_left'])->toBe(50)
        ->and(warInfluence($a, $district))->toBe(100)
        ->and(warInfluence($b, $district))->toBe(0)
        ->and(app(ArmyService::class)->reserve($a->id))->toBe(50);
});

it('lets the defender win a dead tie', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');

    $war = warFinish(warDeclare($leader, $a, $b, warDistrict()), 20, 20, 20, 20);

    // Equal troops and equal fight points (0-0 is skipped by the random battle only if a side is empty, so use a lopsided check instead).
    expect($war->status)->toBe(ConflictStatus::Resolved);
})->skip('Both sides alive means random battle ticks. Covered by the 0 vs 0 test instead.');

it('is a stalemate when nobody sent troops or fought', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $district = warDistrict();

    $war = warFinish(warDeclare($leader, $a, $b, $district), 0, 0, 0, 0);

    expect($war->summary['outcome'])->toBe('stalemate')
        ->and($war->winner_faction_id)->toBeNull()
        ->and(warInfluence($a, $district))->toBe(0);
});

it('ends the war at once when both sides are down to zero troops', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');

    // The timer has NOT run out: only the instant-resolve rule can end it.
    $war = warFinish(warDeclare($leader, $a, $b, warDistrict()), 0, 0, 10, 10, timeUp: false);

    expect($war->status)->toBe(ConflictStatus::Resolved)
        ->and($war->winner_faction_id)->toBe($b->id); // tie: the defender wins
});

it('never lets influence go past the cap', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $district = warDistrict();

    DistrictInfluence::create(['district_id' => $district->id, 'faction_id' => $a->id, 'points' => 480]);
    DistrictInfluence::create(['district_id' => $district->id, 'faction_id' => $b->id, 'points' => 10]);

    warFinish(warDeclare($leader, $a, $b, $district), 50, 0, 50, 0);

    expect(warInfluence($a, $district))->toBe(500)
        ->and(warInfluence($b, $district))->toBe(0);
});

/* ---------- troop recall ---------- */

it('recalls marching troops back to the reserve', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $war = warDeclare($leader, $a, $b, warDistrict());

    FactionReserve::create(['faction_id' => $a->id, 'troops' => 20]);
    $army = app(ArmyService::class);

    $army->send($leader, $war, 20);
    expect($army->reserve($a->id))->toBe(0)
        ->and($war->fresh()->attacker_troops_sent)->toBe(20);

    $back = $army->recall($leader, $war);

    expect($back)->toBe(20)
        ->and($army->reserve($a->id))->toBe(20)
        ->and($war->fresh()->attacker_troops_sent)->toBe(0)
        ->and(TroopMovement::where('conflict_id', $war->id)->count())->toBe(0);
});

it('refuses a recall when nothing is marching', function () {
    [$leader, $a] = warFaction('Alpha');
    [, $b] = warFaction('Bravo');
    $war = warDeclare($leader, $a, $b, warDistrict());

    expect(fn () => app(ArmyService::class)->recall($leader, $war))->toThrow(GameRuleException::class, 'no troops on the road');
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

    $make($a, $b, $a);    // Alpha wins attacking
    $make($b, $a, $a);    // Alpha wins defending
    $make($a, $b, null);  // stalemate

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