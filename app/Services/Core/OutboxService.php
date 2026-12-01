<?php

namespace App\Services\Core;

use App\Models\Core\OutboxEvent;

/**
 * Call inside the same DB transaction as the state change.
 * A publisher worker (added later) broadcasts unpublished rows.
 */
class OutboxService
{
    public function record(string $eventType, array $payload, ?string $aggregateType = null, ?int $aggregateId = null): OutboxEvent
    {
        return OutboxEvent::create([
            'event_type' => $eventType,
            'aggregate_type' => $aggregateType,
            'aggregate_id' => $aggregateId,
            'payload' => $payload,
        ]);
    }
}