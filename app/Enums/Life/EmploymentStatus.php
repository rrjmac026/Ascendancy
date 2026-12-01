<?php

namespace App\Enums\Life;

enum EmploymentStatus: string
{
    case Active = 'active';
    case Quit = 'quit';
    case Fired = 'fired';
}