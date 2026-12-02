<?php

namespace App\Enums\Conflict;

enum ConflictStatus: string
{
    case Preparation = 'preparation';
    case Active = 'active';
    case Resolved = 'resolved';
}