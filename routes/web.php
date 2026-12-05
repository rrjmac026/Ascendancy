<?php

use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\Auth\WebAuthController;
use App\Http\Controllers\Core\DashboardController;
use App\Http\Controllers\Core\MenuController;
use App\Http\Controllers\Economy\WalletController;
use App\Http\Controllers\Items\InventoryController;
use App\Http\Controllers\Items\ShopController;
use App\Http\Controllers\Life\ActivityController;
use App\Http\Controllers\Life\CharacterController;
use App\Http\Controllers\Life\JobController;
use App\Http\Controllers\Organizations\FactionController;
use App\Http\Controllers\Organizations\FactionLeadershipController;
use App\Http\Middleware\EnsureHasCharacter;
use App\Http\Middleware\EnsureIsAdmin;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Business\BusinessController;
use App\Http\Controllers\Business\MarketController;
use App\Http\Controllers\Business\StorefrontController;
use App\Http\Controllers\Conflict\ConflictController;
use App\Http\Controllers\Conflict\ArmyController;
use App\Http\Controllers\Life\HomeController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Justice\CrimeController;

Route::inertia('/', 'welcome')->name('home');

Route::middleware('guest')->group(function () {
    Route::get('/login', [WebAuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [WebAuthController::class, 'login'])->middleware('throttle:6,1');

    Route::get('/register', [WebAuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [WebAuthController::class, 'register'])->middleware('throttle:10,1');
});

Route::middleware('auth')->group(function () {
    Route::post('/logout', [WebAuthController::class, 'logout'])->name('logout');

    // Logged in, but no character yet.
    Route::get('/character/create', [CharacterController::class, 'create'])->name('character.create');
    Route::post('/character', [CharacterController::class, 'store'])
        ->middleware('throttle:5,1')
        ->name('character.store');

    // Staff tools: inside the auth group, outside EnsureHasCharacter.
    Route::middleware(EnsureIsAdmin::class)->prefix('admin')->group(function () {
        Route::get('/', [AdminController::class, 'index'])->name('admin.index');
        Route::post('/activities/{activity}/complete', [AdminController::class, 'completeActivity'])->name('admin.activities.complete');
        Route::post('/grant-money', [AdminController::class, 'grantMoney'])->name('admin.grant');
        Route::get('/settings', [SettingsController::class, 'index'])->name('admin.settings');
        Route::post('/settings', [SettingsController::class, 'update'])->name('admin.settings.update');
        Route::post('/settings/reset', [SettingsController::class, 'reset'])->name('admin.settings.reset');
        Route::get('/audit', [AdminController::class, 'audit'])->name('admin.audit');
        Route::get('/players', [AdminController::class, 'players'])->name('admin.players');
    });

    // Everything below needs a character.
    Route::middleware(EnsureHasCharacter::class)->group(function () {
        Route::get('/dashboard', DashboardController::class)->name('dashboard');

        // Jobs and employment
        Route::get('/jobs', [JobController::class, 'index'])->name('jobs.index');
        Route::post('/jobs/{jobPosition}/apply', [JobController::class, 'apply'])
            ->middleware('throttle:20,1')
            ->name('jobs.apply');
        Route::delete('/employment', [JobController::class, 'quit'])->name('employment.quit');

        // Activities (shifts and training)
        Route::get('/activities', [ActivityController::class, 'index'])->name('activities.index');
        Route::post('/activities/shift', [ActivityController::class, 'shift'])
            ->middleware('throttle:30,1')
            ->name('activities.shift');
        Route::post('/activities/training', [ActivityController::class, 'training'])
            ->middleware('throttle:30,1')
            ->name('activities.training');

        // Wallet
        Route::get('/wallet', [WalletController::class, 'show'])->name('wallet.show');
        Route::post('/wallet/transfers', [WalletController::class, 'transfer'])
            ->middleware('throttle:30,1')
            ->name('wallet.transfer');

        // Shops
        Route::get('/shops', [ShopController::class, 'index'])->name('shops.index');
        Route::get('/shops/{shop:slug}', [ShopController::class, 'show'])->name('shops.show');
        Route::post('/shops/{shop:slug}/buy', [ShopController::class, 'buy'])
            ->middleware('throttle:30,1')
            ->name('shops.buy');

        // Inventory
        Route::get('/inventory', [InventoryController::class, 'index'])->name('inventory.index');
        Route::post('/inventory/{item:slug}/use', [InventoryController::class, 'use'])
            ->middleware('throttle:60,1')
            ->name('inventory.use');
        Route::post('/inventory/{item:slug}/discard', [InventoryController::class, 'discard'])
            ->middleware('throttle:30,1')
            ->name('inventory.discard');

        // Factions
        Route::get('/factions', [FactionController::class, 'index'])->name('factions.index');
        Route::get('/factions/create', [FactionController::class, 'create'])->name('factions.create');
        Route::post('/factions', [FactionController::class, 'store'])
            ->middleware('throttle:5,1')
            ->name('factions.store');
        Route::delete('/factions/membership', [FactionController::class, 'leave'])->name('factions.leave');
        Route::post('/factions/memberships/{membership}/approve', [FactionController::class, 'approve'])
            ->middleware('throttle:60,1')
            ->name('factions.approve');
        Route::post('/factions/memberships/{membership}/reject', [FactionController::class, 'reject'])
            ->middleware('throttle:60,1')
            ->name('factions.reject');
        Route::post('/factions/memberships/{membership}/kick', [FactionController::class, 'kick'])
            ->middleware('throttle:30,1')
            ->name('factions.kick');
        Route::post('/factions/memberships/{membership}/transfer-leadership', [FactionLeadershipController::class, 'transfer'])
            ->middleware('throttle:10,1')
            ->name('factions.transfer');
        Route::post('/factions/memberships/{membership}/rank', [FactionLeadershipController::class, 'rank'])
            ->middleware('throttle:30,1')
            ->name('factions.rank');
        Route::get('/factions/{faction:slug}', [FactionController::class, 'show'])->name('factions.show');
        Route::post('/factions/{faction:slug}/apply', [FactionController::class, 'apply'])
            ->middleware('throttle:10,1')
            ->name('factions.apply');
        Route::post('/factions/{faction:slug}/deposit', [FactionController::class, 'deposit'])
            ->middleware('throttle:30,1')
            ->name('factions.deposit');
        Route::post('/factions/{faction:slug}/withdraw', [FactionController::class, 'withdraw'])
            ->middleware('throttle:30,1')
            ->name('factions.withdraw');
        Route::post('/factions/{faction:slug}/war-stake', [FactionController::class, 'setWarStake'])
            ->middleware('throttle:20,1')
            ->name('factions.warstake');
        // Businesses
        Route::get('/businesses', [BusinessController::class, 'index'])->name('businesses.index');
        Route::get('/businesses/create', [BusinessController::class, 'create'])->name('businesses.create');
        Route::post('/businesses', [BusinessController::class, 'store'])
            ->middleware('throttle:5,1')
            ->name('businesses.store');
        Route::get('/businesses/{business:slug}', [BusinessController::class, 'show'])->name('businesses.show');
        Route::post('/businesses/{business:slug}/funds/deposit', [BusinessController::class, 'depositFunds'])
            ->middleware('throttle:30,1')
            ->name('businesses.funds.deposit');
        Route::post('/businesses/{business:slug}/funds/withdraw', [BusinessController::class, 'withdrawFunds'])
            ->middleware('throttle:30,1')
            ->name('businesses.funds.withdraw');
        Route::post('/businesses/{business:slug}/stock/deposit', [BusinessController::class, 'depositStock'])
            ->middleware('throttle:60,1')
            ->name('businesses.stock.deposit');
        Route::post('/businesses/{business:slug}/stock/withdraw', [BusinessController::class, 'withdrawStock'])
            ->middleware('throttle:60,1')
            ->name('businesses.stock.withdraw');
        Route::post('/businesses/{business:slug}/production', [BusinessController::class, 'startProduction'])
            ->middleware('throttle:30,1')
            ->name('businesses.production.start');
        // Storefront (owner) and market (everyone)
        Route::get('/businesses/{business:slug}/storefront', [StorefrontController::class, 'show'])->name('businesses.storefront');
        Route::post('/businesses/{business:slug}/storefront', [StorefrontController::class, 'set'])
            ->middleware('throttle:60,1')
            ->name('businesses.storefront.set');
        Route::delete('/businesses/{business:slug}/storefront/{item:slug}', [StorefrontController::class, 'remove'])
            ->middleware('throttle:60,1')
            ->name('businesses.storefront.remove');

        Route::get('/market', [MarketController::class, 'index'])->name('market.index');
        Route::post('/market/listings/{listing}/buy', [MarketController::class, 'buy'])
            ->middleware('throttle:30,1')
            ->name('market.buy');

        Route::get('/menu', MenuController::class)->name('menu');

        // Properties: buy buildings as a faction HQ or business site
        Route::get('/properties', [\App\Http\Controllers\World\PropertyController::class, 'index'])->name('properties.index');
        Route::post('/properties/{location}/buy', [\App\Http\Controllers\World\PropertyController::class, 'buy'])
            ->middleware('throttle:10,1')
            ->name('properties.buy');

        Route::get('/home', [HomeController::class, 'choose'])->name('home.choose');
        Route::post('/home', [HomeController::class, 'claim'])->middleware('throttle:10,1')->name('home.claim');

                // Conflicts
        Route::get('/conflicts', [ConflictController::class, 'index'])->name('conflicts.index');
        Route::post('/conflicts', [ConflictController::class, 'store'])
            ->middleware('throttle:5,1')
            ->name('conflicts.store');
        Route::get('/conflicts/{conflict}', [ConflictController::class, 'show'])->name('conflicts.show');
        Route::get('/conflicts/{conflict}/battle', [ConflictController::class, 'battle'])->name('conflicts.battle');
        Route::post('/conflicts/{conflict}/fight', [ConflictController::class, 'fight'])
            ->middleware('throttle:30,1')
            ->name('conflicts.fight');

        Route::post('/army/recruit', [ArmyController::class, 'recruit'])->middleware('throttle:20,1')->name('army.recruit');
        Route::post('/conflicts/{conflict}/troops', [ArmyController::class, 'send'])->middleware('throttle:30,1')->name('conflicts.troops');
        Route::post('/conflicts/{conflict}/recall', [ArmyController::class, 'recall'])->middleware('throttle:30,1')->name('conflicts.recall');
        Route::get('/crime', [CrimeController::class, 'index'])->name('crime.index');
        Route::post('/crime/attempt', [CrimeController::class, 'attempt'])->middleware('throttle:30,1')->name('crime.attempt');
        Route::post('/crime/bail', [CrimeController::class, 'bail'])->middleware('throttle:10,1')->name('crime.bail');
    });
});