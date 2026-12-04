<?php

namespace App\Http\Controllers\Conflict;

use App\Exceptions\GameRuleException;
use App\Http\Controllers\Controller;
use App\Models\Conflict\Conflict;
use App\Services\Conflict\ArmyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ArmyController extends Controller
{
    public function recruit(Request $request, ArmyService $army): RedirectResponse
    {
        $data = $request->validate(['count' => ['required', 'integer', 'min:1', 'max:'.$army->maxRecruit()]]);

        $key = (string) $request->header('Idempotency-Key');
        if ($key === '') {
            throw new GameRuleException('Missing request key. Reload the page and try again.');
        }

        $reserve = $army->recruit($request->user()->character, (int) $data['count'], $key);

        return back()->with('status', "Recruited {$data['count']} troops. Your reserve is now {$reserve}.");
    }

    public function send(Request $request, Conflict $conflict, ArmyService $army): RedirectResponse
    {
        $data = $request->validate(['troops' => ['required', 'integer', 'min:1']]);

        $army->send($request->user()->character, $conflict, (int) $data['troops']);

        return back()->with('status', "{$data['troops']} troops are marching to {$conflict->district->name}.");
    }

    public function recall(Request $request, Conflict $conflict, ArmyService $army): RedirectResponse
    {
        $total = $army->recall($request->user()->character, $conflict);

        return back()->with('status', "{$total} troops turned back and are home in your reserve.");
    }
}