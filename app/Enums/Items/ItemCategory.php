<?php

namespace App\Enums\Items;

enum ItemCategory: string
{
    case Consumable = 'consumable';
    case Material = 'material';
    case Tool = 'tool';
    case Equipment = 'equipment';
    case Misc = 'misc';
}