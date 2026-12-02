<?php

namespace App\Jobs;

use App\Models\Business\ProductionJob;
use App\Services\Business\ProductionProcessor;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessProduction implements ShouldQueue, ShouldBeUnique
{
    use Queueable;

    public int $tries = 3;
    public array $backoff = [10, 60];
    public int $uniqueFor = 300;

    public function __construct(public readonly int $jobId) {}

    public function uniqueId(): string
    {
        return 'production:'.$this->jobId;
    }

    public function handle(ProductionProcessor $processor): void
    {
        $processor->process($this->jobId);
    }

    public function failed(Throwable $e): void
    {
        // The scheduler stops re-dispatching a job after max_attempts.
        ProductionJob::whereKey($this->jobId)->increment('attempts');
        report($e);
    }
}