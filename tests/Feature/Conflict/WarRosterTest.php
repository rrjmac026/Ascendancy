<?php

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Enums\Organizations\FactionType;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\User;
use App\Models\World\District;
use App\Models\World\Location;
use App\Services\Conflict\ConflictProcessor;
use App\Services\Conflict\ConflictService;
use App\Services\Conflict\WarRosterService;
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
        'ascendancy.conflict.roster_max' => 10,
    ]);
});

/** Next free house. The DB is reset per test, so "characters so far" is a safe index. */
function roCharacter(string $prefix): Character
{
    $home = Location::where('type', 'home')->orderBy('id')->skip(Character::count())->first();

    return app(CharacterService::class)->create(
        User::factory()->create(),
        ['name' => $prefix.random_int(1000, 9999), 'home' => $home->slug],
    )->fresh();
}

/** [leader, faction] with a funded treasury. */
function roFaction(string $name): array
{
    $leader = roCharacter('Lead');
    $transfers = app(TransferService::class);

    $transfers->mint(app(WalletService::class)->forOwner($leader), 1_000_000, TransactionType::AdminAdjustment, 'test', 'ro-w-'.uniqid(), null, []);
    $faction = app(FactionService::class)->create($leader, $name, FactionType::from('gang'), null, 'ro-found-'.uniqid());
    $transfers->mint($faction->treasury()->first(), 1_000_000, TransactionType::AdminAdjustment, 'test', 'ro-t-'.uniqid(), null, []);

    return [$leader->fresh(), $faction];
}

/** A plain member. By default they joined the faction an hour ago (before any war). */
function roMember(Faction $f, $joinedAt = null): Character
{
    $c = roCharacter('Mem');

    FactionMembership::create([
        'faction_id' => $f->id,
        'character_id' => $c->id,
        'rank_id' => $f->ranks()->where('level', 10)->first()->id,
        'status' => FactionMembership::ACTIVE,
        'active_character_id' => $c->id,
        'applied_at' => now()->subHour(),
        'joined_at' => $joinedAt ?? now()->subHour(),
    ]);

    return $c->fresh();
}

function roStrength(Character $c, int $value): void
{
    $c->stats()->where('key', 'strength')->update(['value' => $value]);
}

/** A declared war, still in preparation. Returns [war, aLeader, a, bLeader, b]. */
function roWar(): array
{
    [$aLeader, $a] = roFaction('Alpha');
    [$bLeader, $b] = roFaction('Bravo');

    $war = app(ConflictService::class)->declare($aLeader, $a, $b, District::orderBy('id')->first(), 'ro-'.uniqid());

    return [$war, $aLeader, $a, $bLeader, $b];
}

function roRow(Conflict $war, Character $c): ?ConflictContribution
{
    return ConflictContribution::where('conflict_id', $war->id)->where('character_id', $c->id)->first();
}

/* ---------- sign-up ---------- */

it('lets a member join during preparation', function () {
    [$war, , $a] = roWar();
    $m = roMember($a);

    app(WarRosterService::class)->join($m, $war);

    expect(roRow($war, $m))->not->toBeNull()
        ->and(roRow($war, $m)->in_roster)->toBeTrue()
        ->and(roRow($war, $m)->faction_id)->toBe($a->id);
});

it('lets the defender side join too', function () {
    [$war, , , , $b] = roWar();
    $m = roMember($b);

    app(WarRosterService::class)->join($m, $war);

    expect(roRow($war, $m)->faction_id)->toBe($b->id);
});

it('closes sign-up when the war starts', function () {
    [$war, , $a] = roWar();
    $m = roMember($a);

    $war->update(['starts_at' => now()->subSecond()]);

    expect(fn () => app(WarRosterService::class)->join($m, $war))->toThrow(GameRuleException::class, 'Sign-up is closed');
});

it('refuses a double join', function () {
    [$war, , $a] = roWar();
    $m = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($m, $war);

    expect(fn () => $roster->join($m, $war))->toThrow(GameRuleException::class, 'already on the roster');
});

it('refuses someone who joined the faction after the war was declared', function () {
    [$war, , $a] = roWar();
    $late = roMember($a, now()->addMinute());

    expect(fn () => app(WarRosterService::class)->join($late, $war))->toThrow(GameRuleException::class, 'joined after');
});

it('refuses a member of a faction that is not in the war', function () {
    [$war] = roWar();
    [, $other] = roFaction('Charlie');
    $outsider = roMember($other);

    expect(fn () => app(WarRosterService::class)->join($outsider, $war))->toThrow(GameRuleException::class, 'not part of this war');
});

it('stops signing up once the roster is full', function () {
    config(['ascendancy.conflict.roster_max' => 1]);

    [$war, , $a] = roWar();
    $first = roMember($a);
    $second = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($first, $war);

    expect(fn () => $roster->join($second, $war))->toThrow(GameRuleException::class, 'roster is full');
});

/* ---------- withdraw ---------- */

it('lets a member take themselves off the roster', function () {
    [$war, , $a] = roWar();
    $m = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($m, $war);
    $roster->withdraw($m, $war);

    expect(roRow($war, $m))->toBeNull();
});

/* ---------- bench ---------- */

it('lets the leader bench a member, who then cannot rejoin', function () {
    [$war, $leader, $a] = roWar();
    $m = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($m, $war);
    $roster->setBench($leader, $war, $m->id, true);

    expect(roRow($war, $m)->in_roster)->toBeFalse()
        ->and(fn () => $roster->join($m, $war))->toThrow(GameRuleException::class, 'benched you');

    // withdrawing does not wipe the bench flag either
    $roster->withdraw($m, $war);
    expect(roRow($war, $m))->not->toBeNull();
});

it('lets the leader bring a benched member back', function () {
    [$war, $leader, $a] = roWar();
    $m = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($m, $war);
    $roster->setBench($leader, $war, $m->id, true);
    $roster->setBench($leader, $war, $m->id, false);

    expect(roRow($war, $m)->in_roster)->toBeTrue();
});

it('will not restore a benched member into a full roster', function () {
    config(['ascendancy.conflict.roster_max' => 1]);

    [$war, $leader, $a] = roWar();
    $m1 = roMember($a);
    $m2 = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($m1, $war);
    $roster->setBench($leader, $war, $m1->id, true);
    $roster->join($m2, $war); // takes the only slot

    expect(fn () => $roster->setBench($leader, $war, $m1->id, false))->toThrow(GameRuleException::class, 'roster is full');
});

it('only lets the leader manage the roster', function () {
    [$war, , $a] = roWar();
    $m1 = roMember($a);
    $m2 = roMember($a);
    $roster = app(WarRosterService::class);

    $roster->join($m2, $war);

    expect(fn () => $roster->setBench($m1, $war, $m2->id, true))->toThrow(GameRuleException::class, 'Only the faction leader');
});

it('refuses to bench someone who never signed up', function () {
    [$war, $leader, $a] = roWar();
    $m = roMember($a);

    expect(fn () => app(WarRosterService::class)->setBench($leader, $war, $m->id, true))->toThrow(GameRuleException::class, 'not signed up');
});

/* ---------- the leader panel ---------- */

it('shows the leader who joined and who has not answered', function () {
    [$war, $leader, $a] = roWar();
    $in = roMember($a);
    $silent = roMember($a);

    app(WarRosterService::class)->join($in, $war);

    $panel = app(WarRosterService::class)->panel($leader, $war);
    $status = collect($panel['members'])->pluck('status', 'character_id');

    expect($panel['is_leader'])->toBeTrue()
        ->and($status[$in->id])->toBe('in')
        ->and($status[$silent->id])->toBe('none');
});

it('hides the member list from regular members and from the enemy', function () {
    [$war, , $a, $bLeader] = roWar();
    $m = roMember($a);

    $roster = app(WarRosterService::class);

    expect($roster->panel($m, $war)['members'])->toBeNull()
        ->and($roster->panel($m, $war)['is_leader'])->toBeFalse()
        // the enemy leader only sees their own side
        ->and(collect($roster->panel($bLeader, $war)['members'])->pluck('character_id')->all())->not->toContain($m->id);
});

/* ---------- snapshot at start ---------- */

it('locks in war power when the war starts and ignores later training', function () {
    [$war, , $a] = roWar();
    $m = roMember($a);
    $roster = app(WarRosterService::class);

    roStrength($m, 10);
    $roster->join($m, $war);

    $expected = $roster->power($m->fresh());
    expect($expected)->toBeGreaterThan(0);

    // time passes: the war starts and power is snapshotted
    $war->update(['starts_at' => now()->subSecond(), 'ends_at' => now()->addMinutes(10)]);
    app(ConflictProcessor::class)->process($war->id);

    expect($war->fresh()->status)->toBe(ConflictStatus::Active)
        ->and(roRow($war, $m)->points)->toBe($expected);

    // training mid-war changes nothing
    roStrength($m, 99);
    app(ConflictProcessor::class)->process($war->id);

    expect(roRow($war, $m)->points)->toBe($expected);
});

it('keeps only the strongest fighters when the roster is over the cap at the start', function () {
    [$war, , $a] = roWar();
    $weak = roMember($a);
    $mid = roMember($a);
    $strong = roMember($a);
    $roster = app(WarRosterService::class);

    roStrength($weak, 1);
    roStrength($mid, 5);
    roStrength($strong, 9);

    foreach ([$weak, $mid, $strong] as $m) {
        $roster->join($m, $war);
    }

    config(['ascendancy.conflict.roster_max' => 2]);

    $war->update(['starts_at' => now()->subSecond(), 'ends_at' => now()->addMinutes(10)]);
    app(ConflictProcessor::class)->process($war->id);

    expect(roRow($war, $strong)->in_roster)->toBeTrue()
        ->and(roRow($war, $mid)->in_roster)->toBeTrue()
        ->and(roRow($war, $weak)->in_roster)->toBeFalse();
});

/* ---------- HTTP ---------- */

it('joins through the route and flips can_join on the war alert', function () {
    [$war, , $a] = roWar();
    $m = roMember($a);

    $this->actingAs($m->user)
        ->get('/menu')
        ->assertInertia(fn (Assert $page) => $page
            ->where('war_alert.id', $war->id)
            ->where('war_alert.can_join', true)
            ->where('war_alert.my_status', 'none'));

    $this->actingAs($m->user)
        ->post("/conflicts/{$war->id}/join")
        ->assertRedirect();

    expect(roRow($war, $m)?->in_roster)->toBeTrue();

    $this->actingAs($m->user)
        ->get("/conflicts/{$war->id}")
        ->assertInertia(fn (Assert $page) => $page
            ->where('roster.status', 'in')
            ->where('roster.can_join', false)
            ->where('odds', null));
});

it('lets only the leader bench through the route', function () {
    [$war, $leader, $a] = roWar();
    $m = roMember($a);
    $other = roMember($a);

    app(WarRosterService::class)->join($m, $war);

    $this->actingAs($other->user)
        ->post("/conflicts/{$war->id}/roster", ['character_id' => $m->id, 'benched' => true])
        ->assertSessionHas('error');

    expect(roRow($war, $m)->in_roster)->toBeTrue();

    $this->actingAs($leader->user)
        ->post("/conflicts/{$war->id}/roster", ['character_id' => $m->id, 'benched' => true])
        ->assertRedirect();

    expect(roRow($war, $m)->in_roster)->toBeFalse();
});

it('marks members who have not been seen recently as inactive', function () {
    [$war, $leader, $a] = roWar();
    $active = roMember($a);
    $idle = roMember($a);
    $never = roMember($a);

    Character::whereKey($active->id)->update(['last_seen_at' => now()->subMinutes(5)]);
    Character::whereKey($idle->id)->update(['last_seen_at' => now()->subHours(3)]);

    $members = collect(app(WarRosterService::class)->panel($leader, $war)['members'])->keyBy('character_id');

    expect($members[$active->id]['inactive'])->toBeFalse()
        ->and($members[$idle->id]['inactive'])->toBeTrue()
        ->and($members[$never->id]['inactive'])->toBeTrue();
});