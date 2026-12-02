<?php

namespace App\Services\Business;

use App\Enums\Business\ProductionStatus;
use App\Models\Business\Business;
use App\Models\Business\ProductionJob;
use App\Models\Items\ItemDefinition;
use App\Services\Core\OutboxService;
use App\Services\Items\InventoryService;
use Illuminate\Support\Facades\DB;

/**
 * Completes a due production job exactly once.
 * The row is locked and its status re-checked, so retries and duplicate dispatches are harmless.
 * If storage is full, the job is pushed back a few minutes instead of failing, so nothing is lost.
 */
class ProductionProcessor
{
    public function __construct(
        private readonly InventoryService $inventory,
        private readonly OutboxService $outbox,
    ) {}

    public function process(int $jobId): void
    {
        DB::transaction(function () use ($jobId) {
            $job = ProductionJob::whereKey($jobId)->lockForUpdate()->first();

            if (! $job || $job->status !== ProductionStatus::Pending || ! $job->isDue()) {
                return;
            }

            $business = Business::whereKey($job->business_id)->lockForUpdate()->firstOrFail();
            $item = ItemDefinition::findOrFail($job->payload['output_item_id']);
            $quantity = (int) $job->payload['output_quantity'];

            if (! $this->inventory->canAdd($business, $item, $quantity)) {
                $job->update([
                    'due_at' => now()->addMinutes(5),
                    'payload' => [...$job->payload, 'blocked' => true],
                ]);

                return;
            }

            $this->inventory->add($business, $item, $quantity, 'production_output', ['production_job_id' => $job->id]);

            $job->update([
                'status' => ProductionStatus::Completed,
                'processed_at' => now(),
                'active_business_id' => null,
            ]);

            $this->outbox->record('business.production.completed', [
                'business_id' => $business->id,
                'job_id' => $job->id,
                'item_id' => $item->id,
                'quantity' => $quantity,
            ], 'production_job', $job->id);
        });
    }
}