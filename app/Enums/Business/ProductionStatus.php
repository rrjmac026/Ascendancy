<?php

namespace App\Enums\Business;

enum ProductionStatus: string
{
    case Pending = 'pending';
    case Completed = 'completed';
}