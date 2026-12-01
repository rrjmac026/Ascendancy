<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Game pages need a character. Accounts without one are sent to character creation. */
class EnsureHasCharacter
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user() !== null && $request->user()->character()->doesntExist()) {
            return redirect()->route('character.create');
        }

        return $next($request);
    }
}