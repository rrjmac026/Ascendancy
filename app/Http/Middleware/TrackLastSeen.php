<?php

namespace App\Http\Middleware;

use App\Models\Life\Character;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/** Refreshes characters.last_seen_at, at most once a minute per user. */
class TrackLastSeen
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && Cache::add("last-seen:{$user->id}", 1, 60)) {
            Character::where('user_id', $user->id)->update(['last_seen_at' => now()]);
        }

        return $next($request);
    }
}