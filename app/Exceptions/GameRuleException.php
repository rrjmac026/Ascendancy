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

    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => $this->errorCode(),
        ], 422);
    }
}