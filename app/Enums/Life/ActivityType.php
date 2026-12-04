<?php

namespace App\Enums\Life;

enum ActivityType: string
{
    case Shift = 'shift';
    case Training = 'training';
    case Jail = 'jail';
}