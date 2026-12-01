<?php

namespace App\Enums\Life;

enum ActivityStatus: string
{
    case Pending = 'pending';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
}