<?php

namespace App\Console\Commands;

use App\Enums\Life\ActivityStatus;
use App\Jobs\ProcessScheduledActivity;
use App\Models\Life\ScheduledActivity;
use Illuminate\Console\Command;

class ProcessDueActivities extends Command
{
    protected $signature = 'activities:process {--limit= : Max activities to dispatch this run}';

    protected $description = 'Find due scheduled activities and queue them for processing.';

    public function handle(): int
    {
        $limit = (int) ($this->option('limit') ?: config('ascendancy.activities.process_batch_limit'));

        // Oldest first. Anything overdue after downtime is picked up here,
        // in bounded batches, so a long outage can't cause a processing spike.
        $ids = ScheduledActivity::query()
            ->where('status', ActivityStatus::Pending->value)
            ->where('due_at', '<=', now())
            ->where('attempts', '<', (int) config('ascendancy.activities.max_attempts'))
            ->orderBy('due_at')
            ->limit($limit)
            ->pluck('id');

        foreach ($ids as $id) {
            ProcessScheduledActivity::dispatch($id);
        }

        $this->info("Dispatched {$ids->count()} due activities.");

        return self::SUCCESS;
    }
}