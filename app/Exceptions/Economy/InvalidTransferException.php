<?php

namespace App\Exceptions\Economy;

use App\Exceptions\GameRuleException;

class InvalidTransferException extends GameRuleException
{
    protected string $errorCode = 'invalid_transfer';
}