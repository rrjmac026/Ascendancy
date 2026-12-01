<?php

namespace App\Enums\World;

enum LocationType: string
{
    case Home = 'home';
    case Workplace = 'workplace';
    case Business = 'business';
    case Bank = 'bank';
    case Hospital = 'hospital';
    case PoliceStation = 'police_station';
    case Prison = 'prison';
    case Government = 'government';
    case Market = 'market';
    case Training = 'training';
    case Strategic = 'strategic';
}