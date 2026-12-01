<?php

namespace App\Http\Controllers\Core;

use App\Http\Controllers\Controller;
use App\Http\Resources\CharacterResource;
use App\Http\Resources\WalletResource;
use App\Services\Economy\WalletService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, WalletService $wallets): Response
    {
        $character = $request->user()
            ->character()
            ->with(['city', 'district', 'stats'])
            ->firstOrFail();

        $wallet = $wallets->openFor($character)->load('currency');

        return Inertia::render('dashboard', [
            'character' => (new CharacterResource($character))->resolve(),
            'wallet' => (new WalletResource($wallet))->resolve(),
        ]);
    }
}