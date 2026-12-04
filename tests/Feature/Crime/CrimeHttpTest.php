<?php

use App\Models\Life\Character;
use App\Models\User;
use App\Models\World\Location;
use App\Services\Life\CharacterService;
use Database\Seeders\CurrencySeeder;
use Database\Seeders\WorldSeeder;

beforeEach(function () {
    $this->seed([CurrencySeeder::class, WorldSeeder::class]);
});

function httpCrimeUser(): User
{
    $user = User::factory()->create();
    $home = Location::where('type', 'home')->firstOrFail();
    app(CharacterService::class)->create($user, ['name' => 'Http'.random_int(100, 999), 'home' => $home->slug]);

    return $user->fresh();
}

it('redirects guests away from crime routes', function () {
    $this->get('/crime')->assertRedirect('/login');
    $this->post('/crime/attempt', ['crime' => 'pickpocket'])->assertRedirect('/login');
    $this->post('/crime/bail')->assertRedirect('/login');
});

it('sends users without a character to character creation', function () {
    $this->actingAs(User::factory()->create())
        ->get('/crime')
        ->assertRedirect('/character/create');
});

it('renders the crime page with the four crimes', function () {
    $this->actingAs(httpCrimeUser())
        ->get('/crime')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('crime/index')
            ->has('crimes', 4)
            ->where('jail', null));
});

it('rejects an attempt without an idempotency key', function () {
    $user = httpCrimeUser();

    $this->actingAs($user)
        ->from('/crime')
        ->post('/crime/attempt', ['crime' => 'pickpocket'])
        ->assertRedirect('/crime');

    expect(\App\Models\Justice\CrimeAttempt::count())->toBe(0);
});

it('rejects an unknown crime slug', function () {
    $user = httpCrimeUser();

    $this->actingAs($user)
        ->from('/crime')
        ->withHeaders(['Idempotency-Key' => 'k1'])
        ->post('/crime/attempt', ['crime' => 'nope']);

    expect(\App\Models\Justice\CrimeAttempt::count())->toBe(0);
});

it('records an attempt and spends energy through the route', function () {
    $user = httpCrimeUser();

    $this->actingAs($user)
        ->from('/crime')
        ->withHeaders(['Idempotency-Key' => 'http-1'])
        ->post('/crime/attempt', ['crime' => 'pickpocket'])
        ->assertRedirect('/crime');

    expect(\App\Models\Justice\CrimeAttempt::count())->toBe(1);
    expect($user->character->fresh()->energy)->toBe(95);
});

it('does not repeat an attempt when the same key is posted twice', function () {
    $user = httpCrimeUser();

    foreach ([1, 2] as $_) {
        $this->actingAs($user)
            ->withHeaders(['Idempotency-Key' => 'same'])
            ->post('/crime/attempt', ['crime' => 'pickpocket']);
    }

    expect(\App\Models\Justice\CrimeAttempt::count())->toBe(1);
    expect($user->character->fresh()->energy)->toBe(95);
});