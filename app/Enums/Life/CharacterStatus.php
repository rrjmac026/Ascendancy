<?php

namespace App\Enums\Life;

enum CharacterStatus: string
{
    case Active = 'active';
    case Hospitalized = 'hospitalized';
    case Jailed = 'jailed';
}