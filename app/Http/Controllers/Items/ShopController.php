<?php

namespace App\Http\Controllers\Items;

use App\Http\Controllers\Controller;
use App\Http\Requests\Items\BuyItemRequest;
use App\Http\Resources\ShopResource;
use App\Http\Resources\WalletResource;
use App\Models\Items\ItemDefinition;
use App\Models\Items\Shop;
use App\Services\Economy\WalletService;
use App\Services\Items\ShopService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShopController extends Controller
{
    public function index(): Response
    {
        $shops = Shop::with(['location', 'items.definition'])
            ->where('is_open', true)
            ->orderBy('name')
            ->get()
            ->map(fn (Shop $shop) => (new ShopResource($shop))->resolve())
            ->values();

        return Inertia::render('shops/index', ['shops' => $shops]);
    }

    public function show(Request $request, Shop $shop, WalletService $wallets): Response
    {
        $character = $request->user()->character()->firstOrFail();
        $wallet = $wallets->openFor($character)->load('currency');

        return Inertia::render('shops/show', [
            'shop' => (new ShopResource($shop->load(['location', 'items.definition'])))->resolve(),
            'wallet' => (new WalletResource($wallet))->resolve(),
        ]);
    }

    public function buy(BuyItemRequest $request, Shop $shop, ShopService $service): RedirectResponse
    {
        $item = ItemDefinition::where('slug', $request->validated('item'))->firstOrFail();
        $quantity = (int) $request->validated('quantity');

        $service->buy(
            $request->user()->character,
            $shop,
            $item,
            $quantity,
            $request->validated('idempotency_key'),
        );

        return back()->with('status', "Bought {$quantity} x {$item->name}.");
    }
}