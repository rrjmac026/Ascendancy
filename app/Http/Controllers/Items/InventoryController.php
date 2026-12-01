<?php

namespace App\Http\Controllers\Items;

use App\Http\Controllers\Controller;
use App\Http\Requests\Items\ItemQuantityRequest;
use App\Http\Resources\InventoryItemResource;
use App\Models\Items\InventoryItem;
use App\Models\Items\ItemDefinition;
use App\Models\Life\CharacterCooldown;
use App\Services\Items\InventoryService;
use App\Services\Items\ItemUseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InventoryController extends Controller
{
    public function index(Request $request, InventoryService $inventory): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();

        $items = InventoryItem::forOwner($character)->with('definition')->get()
            ->sortBy('definition.name')->values();

        $cooldowns = CharacterCooldown::where('character_id', $character->id)
            ->where('expires_at', '>', now())
            ->get()
            ->mapWithKeys(fn ($c) => [$c->cooldown_key => max(0, $c->expires_at->timestamp - now()->timestamp)]);

        return response()->json([
            'slots_used' => $items->count(),
            'slots_total' => $inventory->slotCapacity($character),
            'items' => InventoryItemResource::collection($items),
            'cooldowns' => (object) $cooldowns->all(), // seconds remaining per cooldown key
        ]);
    }

    public function use(ItemQuantityRequest $request, ItemDefinition $item, ItemUseService $service): JsonResponse
    {
        $result = $service->use($request->user()->character, $item, $request->integer('quantity', 1));

        return response()->json($result);
    }

    public function discard(ItemQuantityRequest $request, ItemDefinition $item, InventoryService $inventory): JsonResponse
    {
        $quantity = $request->integer('quantity', 1);
        $remaining = $inventory->remove($request->user()->character, $item, $quantity, 'discarded');

        return response()->json([
            'item' => $item->slug,
            'discarded' => $quantity,
            'remaining' => $remaining,
        ]);
    }
}