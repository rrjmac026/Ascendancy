<?php

namespace App\Jobs;

use App\Models\Conflict\Conflict;
use App\Services\Conflict\ConflictProcessor;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessConflict implements ShouldQueue, ShouldBeUnique
{
    use Queueable;

    public int $tries = 3;
    public array $backoff = [10, 60];
    public int $uniqueFor = 300;

    public function __construct(public readonly int $conflictId) {}

    public function uniqueId(): string
    {
        return 'conflict:'.$this->conflictId;
    }

    public function handle(ConflictProcessor $processor): void
    {
        $processor->process($this->conflictId);
    }

    public function failed(Throwable $e): void
    {
        // The scheduler stops re-dispatching a conflict after max_attempts.
        Conflict::whereKey($this->conflictId)->increment('attempts');
        report($e);
    }
}