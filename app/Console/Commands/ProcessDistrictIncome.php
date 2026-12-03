<?php

namespace App\Console\Commands;

use App\Services\Conflict\DistrictIncomeService;
use Illuminate\Console\Command;

class ProcessDistrictIncome extends Command
{
    protected $signature = 'districts:income';

    protected $description = 'Pay each district\'s income to the faction that leads it.';

    public function handle(DistrictIncomeService $income): int
    {
        $count = $income->payAll();

        $this->info("Processed income for {$count} districts.");

        return self::SUCCESS;
    }
}