<?php

namespace App\Enums\Organizations;

enum FactionType: string
{
    case Gang = 'gang';
    case Corporation = 'corporation';
    case Party = 'party';
    case Union = 'union';
    case Government = 'government';

    public function label(): string
    {
        return match ($this) {
            self::Gang => 'Gang',
            self::Corporation => 'Corporation',
            self::Party => 'Political party',
            self::Union => 'Union',
            self::Government => 'Government',
        };
    }

    /** Government bodies are in-world institutions, not something a player founds. */
    public function playerCreatable(): bool
    {
        return $this !== self::Government;
    }

    /** Which walking-dot kind on the town map this faction type uses. */
    public function mapKind(): string
    {
        return match ($this) {
            self::Gang => 'gang',
            self::Corporation => 'business',
            self::Party, self::Government => 'government',
            self::Union => 'civilian',
        };
    }
}