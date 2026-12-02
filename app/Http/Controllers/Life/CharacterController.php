<?php

namespace App\Http\Controllers\Life;

use App\Exceptions\GameRuleException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Life\StoreCharacterRequest;
use App\Services\Life\CharacterService;
use App\Services\Life\HomeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CharacterController extends Controller
{
    public function create(Request $request, HomeService $homes): Response|RedirectResponse
    {
        if ($request->user()->character()->exists()) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('character/create', [
            'houses' => $homes->houses(),
        ]);
    }

    public function store(StoreCharacterRequest $request, CharacterService $service): RedirectResponse
    {
        try {
            $service->create($request->user(), $request->validated());
        } catch (GameRuleException $e) {
            return back()->withErrors(['home' => $e->getMessage()]);
        }

        return redirect()->route('dashboard');
    }
}