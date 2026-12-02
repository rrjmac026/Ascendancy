<?php

namespace App\Models\Business;

use App\Enums\Business\ProductionStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductionJob extends Model
{
    protected $fillable = [
        'business_id', 'recipe_id', 'status', 'payload', 'starts_at', 'due_at',
        'processed_at', 'attempts', 'active_business_id',
    ];

    protected function casts(): array
    {
        return [
            'status' => ProductionStatus::class,
            'payload' => 'array',
            'starts_at' => 'datetime',
            'due_at' => 'datetime',
            'processed_at' => 'datetime',
            'attempts' => 'integer',
        ];
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function recipe(): BelongsTo
    {
        return $this->belongsTo(ProductionRecipe::class, 'recipe_id');
    }

    public function isDue(): bool
    {
        return $this->due_at->lessThanOrEqualTo(now());
    }
}