<?php

use App\Models\Core\ActivityLog;
use Illuminate\Support\Facades\Schedule;

// Due-time scan: finds finished shifts/training and queues them for processing.
Schedule::command('activities:process')->everyMinute()->withoutOverlapping();

// Due-time scan: finds finished business production and queues it for processing.
Schedule::command('production:process')->everyMinute()->withoutOverlapping();

// Due-time scan: starts and resolves conflicts.
Schedule::command('conflicts:process')->everyMinute()->withoutOverlapping();

Schedule::command('districts:income')->hourly()->withoutOverlapping();

// Deletes activity logs older than 90 days.
Schedule::command('model:prune', ['--model' => [ActivityLog::class]])->daily();