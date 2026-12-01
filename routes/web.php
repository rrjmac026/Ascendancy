<?php

use App\Http\Controllers\Auth\WebAuthController;
use App\Http\Controllers\Core\DashboardController;
use App\Http\Controllers\Economy\WalletController;
use App\Http\Controllers\Items\ShopController;
use App\Http\Controllers\Life\ActivityController;
use App\Http\Controllers\Life\CharacterController;
use App\Http\Controllers\Life\JobController;
use App\Http\Middleware\EnsureHasCharacter;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Items\InventoryController;
use App\Http\Controllers\Core\MenuController;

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

        Route::get('/menu', MenuController::class)->name('menu');
    });
});