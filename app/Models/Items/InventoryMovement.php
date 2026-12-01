<?php

namespace App\Models\Items;

use Illuminate\Database\Eloquent\Model;
use LogicException;

/** Immutable audit row for every inventory change. */
class InventoryMovement extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'owner_type', 'owner_id', 'item_definition_id', 'delta', 'quantity_after', 'reason', 'meta',
    ];

    protected function casts(): array
    {
        return [
            'delta' => 'integer',
            'quantity_after' => 'integer',
            'meta' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Inventory movements are immutable.'));
        static::deleting(fn () => throw new LogicException('Inventory movements cannot be deleted.'));
    }
}