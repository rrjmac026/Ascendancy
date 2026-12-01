<?php

use Illuminate\Support\Facades\Schedule;

// Due-time scan: finds finished shifts/training and queues them for processing.
Schedule::command('activities:process')->everyMinute()->withoutOverlapping();