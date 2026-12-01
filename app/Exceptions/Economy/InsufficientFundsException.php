<?php

namespace App\Exceptions\Economy;

use App\Exceptions\GameRuleException;

class InsufficientFundsException extends GameRuleException
{
    protected string $errorCode = 'insufficient_funds';

    public function __construct(string $message = 'Insufficient available funds.')
    {
        parent::__construct($message);
    }
}