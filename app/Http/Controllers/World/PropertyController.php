<?php

namespace App\Http\Controllers\World;

use App\Exceptions\GameRuleException;
use App\Http\Controllers\Controller;
use App\Models\World\Location;
use App\Services\World\PropertyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PropertyController extends Controller
{
    public function __construct(private readonly PropertyService $properties) {}

    public function index(Request $request): Response
    {
        $character = $request->user()->character()->firstOrFail();

        return Inertia::render('properties/index', $this->properties->overview($character));
    }

    public function buy(Request $request, Location $location): RedirectResponse
    {
        $data = $request->validate([
            'buyer' => ['required', 'in:me,faction'],
            'purpose' => ['required', 'in:hq,business,home'],
        ]);

        $key = (string) $request->header('Idempotency-Key');
        if ($key === '') {
            throw new GameRuleException('Missing idempotency key.');
        }

        $character = $request->user()->character()->firstOrFail();
        $this->properties->buy($character, $location->id, $data['buyer'], $data['purpose'], $key);

        return back()->with('status', "You bought {$location->name}.");
    }
}