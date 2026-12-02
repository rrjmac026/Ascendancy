<?php

namespace App\Http\Controllers\Business;

use App\Http\Controllers\Controller;
use App\Http\Requests\Business\BuyListingRequest;
use App\Models\Business\BusinessListing;
use App\Models\Items\InventoryItem;
use App\Services\Business\MarketService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MarketController extends Controller
{
    public function index(Request $request): Response
    {
        $character = $request->user()->character;

        $listings = BusinessListing::with(['business:id,name,owner_character_id', 'item'])
            ->where('is_active', true)
            ->get();

        $stock = InventoryItem::where('owner_type', 'business')
            ->whereIn('owner_id', $listings->pluck('business_id')->unique()->all())
            ->get()
            ->mapWithKeys(fn (InventoryItem $r) => [$r->owner_id.':'.$r->item_definition_id => $r->quantity]);

        $rows = $listings
            ->map(fn (BusinessListing $l) => [
                'id' => $l->id,
                'business_name' => $l->business->name,
                'item_name' => $l->item->name,
                'description' => $l->item->description,
                'unit_price' => $l->unit_price,
                'available' => (int) ($stock[$l->business_id.':'.$l->item_definition_id] ?? 0),
                'is_mine' => $l->business->owner_character_id === $character->id,
            ])
            ->filter(fn (array $r) => $r['available'] > 0)
            ->sortBy('item_name')
            ->values();

        return Inertia::render('market/index', [
            'listings' => $rows,
            'available' => (int) ($character->wallets()->first()?->available() ?? 0),
        ]);
    }

    public function buy(BuyListingRequest $request, BusinessListing $listing, MarketService $market): RedirectResponse
    {
        $data = $request->validated();
        $market->buy($request->user()->character, $listing, (int) $data['quantity'], $data['idempotency_key']);

        return back()->with('status', 'Purchase complete. Check your backpack.');
    }
}