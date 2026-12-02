<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/** A violated game rule. Rendered as a clean 422 JSON response. */
class GameRuleException extends RuntimeException
{
    protected string $errorCode = 'game_rule_violation';

    public function errorCode(): string
    {
        return $this->errorCode;
    }

    public function render(Request $request)
    {
        // Browser / Inertia requests: go back to the page with a flash message.
        if ($request->header('X-Inertia') || ! $request->expectsJson()) {
            return back()->with('error', $this->getMessage());
        }

        // Real JSON clients (e.g. the Sanctum endpoint): keep the current response.
        return response()->json([
            'message' => $this->getMessage(),
            'code' => $this->errorCode(),
        ], 422);
    }
}