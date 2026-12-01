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
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    public function index(Request $request, InventoryService $inventory): Response
    {
        $character = $request->user()->character()->firstOrFail();

        $items = InventoryItem::forOwner($character)->with('definition')->get()
            ->sortBy('definition.name')->values();

        // Seconds remaining per cooldown key (only cooldowns still running).
        $cooldowns = CharacterCooldown::where('character_id', $character->id)
            ->where('expires_at', '>', now())
            ->get()
            ->mapWithKeys(fn ($c) => [$c->cooldown_key => max(0, $c->expires_at->timestamp - now()->timestamp)]);

        return Inertia::render('inventory/index', [
            'slots_used' => $items->count(),
            'slots_total' => $inventory->slotCapacity($character),
            'items' => InventoryItemResource::collection($items)->resolve(),
            'cooldowns' => (object) $cooldowns->all(), // object, so an empty set is {} and not []
        ]);
    }

    public function use(ItemQuantityRequest $request, ItemDefinition $item, ItemUseService $service): RedirectResponse
    {
        $quantity = $request->integer('quantity', 1);

        // Rule failures (cooldown, nothing to use, ...) throw GameRuleException -> red banner.
        $service->use($request->user()->character, $item, $quantity);

        return back()->with('status', "Used {$quantity} × {$item->name}.");
    }

    public function discard(ItemQuantityRequest $request, ItemDefinition $item, InventoryService $inventory): RedirectResponse
    {
        $quantity = $request->integer('quantity', 1);

        $inventory->remove($request->user()->character, $item, $quantity, 'discarded');

        return back()->with('status', "Discarded {$quantity} × {$item->name}.");
    }
}