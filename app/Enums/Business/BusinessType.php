<?php

namespace App\Enums\Business;

enum BusinessType: string
{
    case Foundry = 'foundry';
    case Workshop = 'workshop';

    public function label(): string
    {
        return match ($this) {
            self::Foundry => 'Foundry',
            self::Workshop => 'Workshop',
        };
    }
}