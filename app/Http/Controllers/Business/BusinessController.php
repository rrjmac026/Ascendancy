<?php

namespace App\Http\Controllers\Business;

use App\Enums\Business\BusinessType;
use App\Enums\Business\ProductionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Business\BusinessStockRequest;
use App\Http\Requests\Business\StartProductionRequest;
use App\Http\Requests\Business\StoreBusinessRequest;
use App\Http\Requests\Organizations\TreasuryRequest;
use App\Models\Business\Business;
use App\Models\Business\ProductionJob;
use App\Models\Business\ProductionRecipe;
use App\Models\Items\InventoryItem;
use App\Models\Items\ItemDefinition;
use App\Models\World\Location;
use App\Services\Business\BusinessService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Models\Life\Character;

class BusinessController extends Controller
{
    public function index(Request $request, BusinessService $service): Response
    {
        $character = $request->user()->character;
        $all = $request->query('scope') === 'all';

        $businesses = Business::query()
            ->with('location:id,name')
            ->when(! $all, fn ($q) => $q->where('owner_character_id', $character->id))
            ->orderBy('name')
            ->get();

        $owners = $all
            ? Character::whereIn('id', $businesses->pluck('owner_character_id')->unique())->pluck('name', 'id')
            : collect();

        return Inertia::render('businesses/index', [
            'scope' => $all ? 'all' : 'mine',
            'businesses' => $businesses
                ->map(fn (Business $b) => [
                    'slug' => $b->slug,
                    'name' => $b->name,
                    'type' => $b->type->value,
                    'type_label' => $b->type->label(),
                    'description' => $b->description,
                    'location_name' => $b->location?->name,
                    'owner_name' => $owners[$b->owner_character_id] ?? null,
                    'is_mine' => $b->owner_character_id === $character->id,
                ])
                ->values(),
            'can_found' => $service->ownedCount($character) < $service->maxPerCharacter(),
            'founding_cost' => $service->foundingCost(),
        ]);
    }

    public function create(Request $request, BusinessService $service): Response|RedirectResponse
    {
        $character = $request->user()->character;

        if ($service->ownedCount($character) >= $service->maxPerCharacter()) {
            return redirect()->route('businesses.index')->with('status', 'You already own the maximum number of businesses.');
        }

        return Inertia::render('businesses/create', [
            'types' => collect(BusinessType::cases())
                ->map(fn (BusinessType $t) => ['value' => $t->value, 'label' => $t->label()])
                ->values(),
            'locations' => $service->availableLocations($character)
                ->map(fn (Location $l) => [
                    'id' => $l->id,
                    'name' => $l->name,
                    'district' => $l->district->name,
                ])
                ->values(),
            'founding_cost' => $service->foundingCost(),
        ]);
    }

    public function store(StoreBusinessRequest $request, BusinessService $service): RedirectResponse
    {
        $data = $request->validated();

        $business = $service->create(
            $request->user()->character,
            $data['name'],
            BusinessType::from($data['type']),
            $data['description'] ?? null,
            $data['idempotency_key'],
            isset($data['location']) ? (int) $data['location'] : null,
        );

        return redirect()->route('businesses.show', $business)->with('status', "{$business->name} founded.");
    }

    public function show(Request $request, Business $business): Response
    {
        $character = $request->user()->character;
        abort_unless($business->owner_character_id === $character->id, 404);

        $business->loadMissing('location:id,name');

        $stockRows = InventoryItem::forOwner($business)->with('definition')->get();
        $backpackRows = InventoryItem::forOwner($character)->with('definition')->get();

        $stockBySlug = $stockRows->mapWithKeys(fn (InventoryItem $r) => [$r->definition->slug => $r->quantity]);

        $recipes = ProductionRecipe::query()
            ->with('outputItem')
            ->where('business_type', $business->type->value)
            ->where('is_active', true)
            ->orderBy('name')
            ->get();

        $inputNames = ItemDefinition::query()
            ->whereIn('slug', $recipes->flatMap(fn ($r) => collect($r->inputs)->pluck('item'))->unique()->all())
            ->pluck('name', 'slug');

        $job = ProductionJob::query()
            ->where('business_id', $business->id)
            ->where('status', ProductionStatus::Pending->value)
            ->first();

        $recent = ProductionJob::query()
            ->where('business_id', $business->id)
            ->where('status', ProductionStatus::Completed->value)
            ->orderByDesc('processed_at')
            ->limit(8)
            ->get();

        return Inertia::render('businesses/show', [
            'business' => [
                'slug' => $business->slug,
                'name' => $business->name,
                'type' => $business->type->value,
                'type_label' => $business->type->label(),
                'description' => $business->description,
                'location_name' => $business->location?->name,
            ],
            'treasury' => ['balance' => (int) $business->treasury()->value('balance')],
            'stock' => $stockRows->map(fn (InventoryItem $r) => [
                'slug' => $r->definition->slug,
                'name' => $r->definition->name,
                'quantity' => $r->quantity,
            ])->values(),
            'backpack' => $backpackRows->map(fn (InventoryItem $r) => [
                'slug' => $r->definition->slug,
                'name' => $r->definition->name,
                'quantity' => $r->quantity,
            ])->values(),
            'recipes' => $recipes->map(fn (ProductionRecipe $r) => [
                'slug' => $r->slug,
                'name' => $r->name,
                'duration_minutes' => $r->duration_minutes,
                'output_name' => $r->outputItem->name,
                'output_quantity' => $r->output_quantity,
                'inputs' => collect($r->inputs)->map(fn ($in) => [
                    'name' => $inputNames[$in['item']] ?? $in['item'],
                    'qty' => (int) $in['qty'],
                    'have' => (int) ($stockBySlug[$in['item']] ?? 0),
                ])->values(),
            ])->values(),
            'current_job' => $job ? [
                'recipe_name' => $job->payload['recipe_name'],
                'output_name' => $job->payload['output_name'],
                'output_quantity' => $job->payload['output_quantity'],
                'due_at' => $job->due_at->toIso8601String(),
                'seconds_remaining' => max(0, (int) ceil(now()->diffInSeconds($job->due_at, false))),
                'blocked' => (bool) ($job->payload['blocked'] ?? false),
            ] : null,
            'recent_jobs' => $recent->map(fn (ProductionJob $j) => [
                'id' => $j->id,
                'recipe_name' => $j->payload['recipe_name'],
                'output_name' => $j->payload['output_name'],
                'output_quantity' => $j->payload['output_quantity'],
                'processed_at' => $j->processed_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    public function depositFunds(TreasuryRequest $request, Business $business, BusinessService $service): RedirectResponse
    {
        $data = $request->validated();
        $service->depositFunds($request->user()->character, $business, (int) $data['amount'], $data['idempotency_key']);

        return back()->with('status', 'Deposited into the business.');
    }

    public function withdrawFunds(TreasuryRequest $request, Business $business, BusinessService $service): RedirectResponse
    {
        $data = $request->validated();
        $service->withdrawFunds($request->user()->character, $business, (int) $data['amount'], $data['idempotency_key']);

        return back()->with('status', 'Withdrawn from the business.');
    }

    public function depositStock(BusinessStockRequest $request, Business $business, BusinessService $service): RedirectResponse
    {
        $data = $request->validated();
        $service->depositStock($request->user()->character, $business, $data['item'], (int) $data['quantity']);

        return back()->with('status', 'Moved to business storage.');
    }

    public function withdrawStock(BusinessStockRequest $request, Business $business, BusinessService $service): RedirectResponse
    {
        $data = $request->validated();
        $service->withdrawStock($request->user()->character, $business, $data['item'], (int) $data['quantity']);

        return back()->with('status', 'Moved to your backpack.');
    }

    public function startProduction(StartProductionRequest $request, Business $business, BusinessService $service): RedirectResponse
    {
        $recipe = ProductionRecipe::where('slug', $request->validated()['recipe'])->firstOrFail();
        $service->startProduction($request->user()->character, $business, $recipe);

        return back()->with('status', "Production started: {$recipe->name}.");
    }
}