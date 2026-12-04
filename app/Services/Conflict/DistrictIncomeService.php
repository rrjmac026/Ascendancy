<?php

namespace App\Services\Conflict;

use App\Enums\Economy\TransactionType;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\DistrictInfluence;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use Throwable;
use App\Services\Core\GameSettings;
use Illuminate\Support\Facades\Cache;

/**
 * Pays the faction that leads a district. One payout per district per hour:
 * the idempotency key contains the hour, so a double run or a retry can't pay twice.
 * A district that is at war, or where the top two factions are tied, pays nobody.
 */
class DistrictIncomeService
{
    public function __construct(
        private readonly TransferService $transfers,
        private readonly OutboxService $outbox,
        private readonly GameSettings $settings,
    ) {}

    /** Minor units per hour for a given influence total. */
    public function incomeFor(int $points): int
    {
        return (int) $this->settings->get('district_income.base', 10_000)
            + $points * (int) $this->settings->get('district_income.per_point', 100);
    }

    /** @return int number of districts processed (already-paid ones count too) */
    public function payAll(): int
    {
        $slot = now()->format('Y-m-d-H');

        $atWar = Conflict::whereNotNull('active_district_id')->pluck('active_district_id')->all();

        $byDistrict = DistrictInfluence::with(['district:id,name', 'faction.treasury'])
            ->where('points', '>', 0)
            ->orderByDesc('points')
            ->get()
            ->groupBy('district_id');

        $done = 0;

        foreach ($byDistrict as $districtId => $rows) {
            if (in_array($districtId, $atWar, true)) {
                continue;
            }

            $top = $rows->first();
            $second = $rows->get(1);

            if ($second !== null && $second->points === $top->points) {
                continue;
            }

            $treasury = $top->faction?->treasury;
            if ($treasury === null) {
                continue;
            }

            $amount = $this->incomeFor($top->points);

            try {
                $this->transfers->mint(
                    $treasury,
                    $amount,
                    TransactionType::DistrictIncome,
                    "District income: {$top->district->name}",
                    "district-income:{$districtId}:{$top->faction_id}:{$slot}",
                    null,
                    ['district_id' => $districtId, 'faction_id' => $top->faction_id, 'influence' => $top->points],
                );

                $this->outbox->record('district.income.paid', [
                    'district_id' => $districtId,
                    'faction_id' => $top->faction_id,
                    'amount' => $amount,
                ], 'district', $districtId);

                $done++;
            } catch (Throwable $e) {
                // One bad district must not stop the others.
                report($e);
            }
        }

        // Slow decay, once per hour, after payouts. Districts at war are frozen.
        if (Cache::add("district-decay:{$slot}", true, 7200)) {
            $decay = (int) $this->settings->get('district_income.decay', 5);

            if ($decay > 0) {
                foreach ($byDistrict as $districtId => $rows) {
                    if (in_array($districtId, $atWar, true)) {
                        continue;
                    }
                    foreach ($rows as $row) {
                        $row->points = max(0, $row->points - $decay);
                        $row->save();
                    }
                }
            }
        }

        return $done;
    }
}