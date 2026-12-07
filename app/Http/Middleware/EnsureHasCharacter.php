<?php

namespace App\Http\Middleware;

use App\Models\Life\Character;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Game pages need a character. Accounts without one are sent to character creation. */
class EnsureHasCharacter
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null) {
            return $next($request);
        }

        $character = $user->character()->first(['id', 'last_seen_at']);

        if ($character === null) {
            return redirect()->route('character.create');
        }

        // Presence signal for the war roster. At most one write per minute per character.
        // Skip background polling so an open tab left alone doesn't count as "online".
        $polling = $request->header('X-Inertia-Partial-Data') !== null;

        if (! $polling && ($character->last_seen_at === null || $character->last_seen_at->lessThan(now()->subMinute()))) {
            Character::whereKey($character->id)->update(['last_seen_at' => now()]);
        }

        return $next($request);
    }
}