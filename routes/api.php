<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Economy\WalletController;
use App\Http\Controllers\Life\CharacterController;
use App\Http\Controllers\World\CityController;
use Illuminate\Support\Facades\Route;
use Illuminate\Http\Request;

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
});