<?php

namespace App\Http\Controllers\Business;

use App\Http\Controllers\Controller;
use App\Http\Requests\Business\SetListingRequest;
use App\Models\Business\Business;
use App\Models\Business\BusinessListing;
use App\Models\Items\InventoryItem;
use App\Models\Items\ItemDefinition;
use App\Services\Business\MarketService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StorefrontController extends Controller
{
    public function show(Request $request, Business $business): Response
    {
        abort_unless($business->owner_character_id === $request->user()->character->id, 404);

        $stock = InventoryItem::forOwner($business)->with('definition')->get()
            ->keyBy(fn (InventoryItem $r) => $r->definition->slug);

        $listings = BusinessListing::with('item')->where('business_id', $business->id)->get()
            ->keyBy(fn (BusinessListing $l) => $l->item->slug);

        $rows = $stock->keys()->merge($listings->keys())->unique()->map(function (string $slug) use ($stock, $listings) {
            $item = $stock->get($slug)?->definition ?? $listings->get($slug)->item;

            return [
                'slug' => $slug,
                'name' => $item->name,
                'quantity' => $stock->get($slug)?->quantity ?? 0,
                'base_price' => $item->base_price,
                'unit_price' => $listings->get($slug)?->unit_price,
                'tradable' => $item->is_tradable,
            ];
        })->sortBy('name')->values();

        return Inertia::render('businesses/storefront', [
            'business' => ['slug' => $business->slug, 'name' => $business->name],
            'rows' => $rows,
        ]);
    }

    public function set(SetListingRequest $request, Business $business, MarketService $market): RedirectResponse
    {
        $data = $request->validated();
        $market->setListing($request->user()->character, $business, $data['item'], (int) $data['unit_price']);

        return back()->with('status', 'Price saved.');
    }

    public function remove(Request $request, Business $business, ItemDefinition $item, MarketService $market): RedirectResponse
    {
        $market->removeListing($request->user()->character, $business, $item);

        return back()->with('status', 'Item taken off sale.');
    }
}