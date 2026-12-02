<?php

namespace App\Console\Commands;

use App\Enums\Conflict\ConflictStatus;
use App\Jobs\ProcessConflict;
use App\Models\Conflict\Conflict;
use Illuminate\Console\Command;

class ProcessDueConflicts extends Command
{
    protected $signature = 'conflicts:process {--limit= : Max conflicts to dispatch this run}';

    protected $description = 'Queue every open conflict: land troops, run battle rounds, start and resolve.';

    public function handle(): int
    {
        $limit = (int) ($this->option('limit') ?: config('ascendancy.conflict.process_batch_limit'));

        // Open conflicts are processed every run: troops can land during preparation and battle rounds tick during fighting.
        $ids = Conflict::query()
            ->where('status', '!=', ConflictStatus::Resolved->value)
            ->where('attempts', '<', (int) config('ascendancy.conflict.max_attempts'))
            ->orderBy('starts_at')
            ->limit($limit)
            ->pluck('id');

        foreach ($ids as $id) {
            ProcessConflict::dispatch($id);
        }

        $this->info("Dispatched {$ids->count()} conflicts.");

        return self::SUCCESS;
    }
}