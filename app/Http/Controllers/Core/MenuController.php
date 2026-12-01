<?php

namespace App\Http\Controllers\Core;

use App\Http\Controllers\Controller;
use App\Http\Resources\CharacterResource;
use App\Http\Resources\WalletResource;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The town-map menu. Same props as the dashboard, different page. */
class MenuController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $character = $request->user()->character()->with(['city', 'district', 'stats'])->firstOrFail();
        $wallet = $character->wallets()->with('currency')->firstOrFail();

        return Inertia::render('menu', [
            'character' => (new CharacterResource($character))->resolve(),
            'wallet' => (new WalletResource($wallet))->resolve(),
        ]);
    }
}