<?php

use App\Http\Controllers\World\CityController;
use Illuminate\Support\Facades\Route;

// The browser game uses session auth and Inertia routes in routes/web.php.
// Only real JSON endpoints belong here.
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/world/cities', [CityController::class, 'index']);
});