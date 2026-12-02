<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureIsAdmin
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    // app/Http/Middleware/EnsureIsAdmin.php
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($request->user()?->is_admin, 404); // 404 so players can't discover it

        return $next($request);
    }
}
