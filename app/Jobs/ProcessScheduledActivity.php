<?php

namespace App\Jobs;

use App\Models\Life\ScheduledActivity;
use App\Services\Life\ActivityProcessor;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessScheduledActivity implements ShouldQueue, ShouldBeUnique
{
    use Queueable;

    public int $tries = 3;
    public array $backoff = [10, 60];
    public int $uniqueFor = 300;

    public function __construct(public readonly int $activityId) {}

    public function uniqueId(): string
    {
        return (string) $this->activityId;
    }

    public function handle(ActivityProcessor $processor): void
    {
        $processor->process($this->activityId);
    }

    public function failed(Throwable $e): void
    {
        // The scheduler stops re-dispatching an activity after max_attempts.
        ScheduledActivity::whereKey($this->activityId)->increment('attempts');
        report($e);
    }
}