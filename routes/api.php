<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Economy\WalletController;
use App\Http\Controllers\Items\InventoryController;
use App\Http\Controllers\Items\ShopController;
use App\Http\Controllers\Life\ActivityController;
use App\Http\Controllers\Life\CharacterController;
use App\Http\Controllers\Life\JobController;
use App\Http\Controllers\World\CityController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:6,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::get('/world/cities', [CityController::class, 'index']);

    Route::post('/character', [CharacterController::class, 'store'])->middleware('throttle:5,1');
    Route::get('/character', [CharacterController::class, 'show']);

    Route::get('/economy/wallet', [WalletController::class, 'show']);
    Route::post('/economy/transfers', [WalletController::class, 'transfer'])->middleware('throttle:30,1');

    // Jobs and employment
    Route::get('/jobs', [JobController::class, 'index']);
    Route::get('/employment', [JobController::class, 'current']);
    Route::post('/jobs/{jobPosition}/apply', [JobController::class, 'apply'])->middleware('throttle:20,1');
    Route::delete('/employment', [JobController::class, 'quit']);

    // Activities
    Route::get('/activities', [ActivityController::class, 'index']);
    Route::post('/activities/shift', [ActivityController::class, 'shift'])->middleware('throttle:30,1');
    Route::post('/activities/training', [ActivityController::class, 'training'])->middleware('throttle:30,1');

    // Shops
    Route::get('/shops', [ShopController::class, 'index']);
    Route::get('/shops/{shop:slug}', [ShopController::class, 'show']);
    Route::post('/shops/{shop:slug}/buy', [ShopController::class, 'buy'])->middleware('throttle:30,1');

    // Inventory
    Route::get('/inventory', [InventoryController::class, 'index']);
    Route::post('/inventory/{item:slug}/use', [InventoryController::class, 'use'])->middleware('throttle:60,1');
    Route::post('/inventory/{item:slug}/discard', [InventoryController::class, 'discard'])->middleware('throttle:30,1');
});