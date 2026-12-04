<?php

namespace App\Http\Controllers\Justice;

use App\Exceptions\GameRuleException;
use App\Http\Controllers\Controller;
use App\Services\Justice\CrimeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CrimeController extends Controller
{
    public function index(Request $request, CrimeService $crime): Response
    {
        return Inertia::render('crime/index', $crime->overview($request->user()->character));
    }

    public function attempt(Request $request, CrimeService $crime): RedirectResponse
    {
        $data = $request->validate(['crime' => ['required', 'string', 'max:40']]);
        $key = (string) $request->header('Idempotency-Key');
        if ($key === '' || strlen($key) > 80) {
            throw new GameRuleException('Missing or invalid idempotency key.');
        }

        $a = $crime->attempt($request->user()->character, $data['crime'], $key);

        if ($a->success) {
            return back()->with('status', 'Success! You walked away with '.number_format($a->payout / 100, 2).' ASD.');
        }

        return back()->with('error', "Busted! You're in jail for {$a->jail_minutes} minute(s).");
    }

    public function bail(Request $request, CrimeService $crime): RedirectResponse
    {
        $key = (string) $request->header('Idempotency-Key');
        if ($key === '' || strlen($key) > 80) {
            throw new GameRuleException('Missing or invalid idempotency key.');
        }

        $paid = $crime->bail($request->user()->character, $key);

        return back()->with('status', 'You paid '.number_format($paid / 100, 2).' ASD in bail and walked free.');
    }
}