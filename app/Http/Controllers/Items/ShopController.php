<?php

namespace App\Http\Controllers\Items;

use App\Http\Controllers\Controller;
use App\Http\Requests\Items\BuyItemRequest;
use App\Http\Resources\ShopResource;
use App\Http\Resources\TransactionResource;
use App\Models\Items\ItemDefinition;
use App\Models\Items\Shop;
use App\Services\Items\ShopService;
use Illuminate\Http\JsonResponse;

class ShopController extends Controller
{
    public function index(): JsonResponse
    {
        $shops = Shop::with(['location', 'items.definition'])->where('is_open', true)->orderBy('name')->get();

        return response()->json(['data' => ShopResource::collection($shops)]);
    }

    public function show(Shop $shop): ShopResource
    {
        return new ShopResource($shop->load(['location', 'items.definition']));
    }

    public function buy(BuyItemRequest $request, Shop $shop, ShopService $service): JsonResponse
    {
        $item = ItemDefinition::where('slug', $request->validated('item'))->firstOrFail();

        $transaction = $service->buy(
            $request->user()->character,
            $shop,
            $item,
            (int) $request->validated('quantity'),
            $request->validated('idempotency_key'),
        );

        return response()->json([
            'purchase' => [
                'item' => $item->slug,
                'quantity' => $transaction->meta['quantity'],
                'unit_price' => $transaction->meta['unit_price'],
                'total' => $transaction->amount,
            ],
            'transaction' => new TransactionResource($transaction),
        ], 201);
    }
}