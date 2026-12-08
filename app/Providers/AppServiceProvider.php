<?php

namespace App\Providers;

use App\Models\Business\Business;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\User;
use App\Services\Core\ActivityLogger;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Relation::enforceMorphMap([
            'character' => Character::class,
            'faction' => Faction::class,
            'business' => Business::class,
        ]);

        $this->logAuthEvents();
    }

    /** Login, logout, failed login and register go into activity_logs. */
    protected function logAuthEvents(): void
    {
        Event::listen(Login::class, fn (Login $e) => ActivityLogger::log(
            'auth.login',
            'Logged in',
            $e->user instanceof User ? $e->user : null,
            ['remember' => $e->remember],
        ));

        Event::listen(Logout::class, fn (Logout $e) => ActivityLogger::log(
            'auth.logout',
            'Logged out',
            $e->user instanceof User ? $e->user : null,
        ));

        Event::listen(Failed::class, function (Failed $e) {
            $email = (string) ($e->credentials['email'] ?? '');

            ActivityLogger::log(
                'auth.login_failed',
                'Failed login attempt for '.($email !== '' ? $email : 'unknown email'),
                $e->user instanceof User ? $e->user : null,
                ['email' => $email],
                false,
            );
        });

        User::created(fn (User $u) => ActivityLogger::log('auth.register', 'Registered an account', $u));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}