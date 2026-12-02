<?php

namespace App\Console\Commands;

use App\Enums\Conflict\ConflictStatus;
use App\Jobs\ProcessConflict;
use App\Models\Conflict\Conflict;
use Illuminate\Console\Command;

class ProcessDueConflicts extends Command
{
    protected $signature = 'conflicts:process {--limit= : Max conflicts to dispatch this run}';

    protected $description = 'Find conflicts that need to start or be resolved and queue them.';

    public function handle(): int
    {
        $limit = (int) ($this->option('limit') ?: config('ascendancy.conflict.process_batch_limit'));

        $ids = Conflict::query()
            ->where(function ($q) {
                $q->where(fn ($w) => $w->where('status', ConflictStatus::Preparation->value)->where('starts_at', '<=', now()))
                    ->orWhere(fn ($w) => $w->where('status', ConflictStatus::Active->value)->where('ends_at', '<=', now()));
            })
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