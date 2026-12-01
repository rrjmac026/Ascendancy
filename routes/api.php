<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Items\InventoryController;
use App\Http\Controllers\World\CityController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:6,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::get('/world/cities', [CityController::class, 'index']);

    // Moved to routes/web.php (Inertia): /character (step 2), /jobs, /employment, /activities (step 3),
    // /economy/* and /shops/* (step 4, now /wallet and /shops).

    // Inventory (moves to web in step 5)
    Route::get('/inventory', [InventoryController::class, 'index']);
    Route::post('/inventory/{item:slug}/use', [InventoryController::class, 'use'])->middleware('throttle:60,1');
    Route::post('/inventory/{item:slug}/discard', [InventoryController::class, 'discard'])->middleware('throttle:30,1');
});