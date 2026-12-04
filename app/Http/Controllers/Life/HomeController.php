<?php

namespace App\Http\Controllers\Life;

use App\Http\Controllers\Controller;
use App\Services\Life\HomeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** One-time house pick for characters created before houses existed. */
class HomeController extends Controller
{
    public function choose(Request $request, HomeService $homes): Response|RedirectResponse
    {
        if ($request->user()->character->home_location_id !== null) {
            return redirect()->route('menu');
        }

        return Inertia::render('home/choose', [
            'houses' => $homes->houses($request->user()->character),
        ]);
    }

    public function claim(Request $request, HomeService $homes): RedirectResponse
    {
        $data = $request->validate(['home' => ['required', 'string', 'exists:locations,slug']]);

        $house = $homes->claim($request->user()->character, $data['home']);

        return redirect()->route('menu')->with('status', "You moved into {$house->name}.");
    }
}