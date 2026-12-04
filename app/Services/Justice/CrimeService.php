<?php

namespace App\Services\Justice;

use App\Enums\Economy\TransactionType;
use App\Enums\Life\ActivityStatus;
use App\Enums\Life\ActivityType;
use App\Enums\Life\CharacterStatus;
use App\Exceptions\GameRuleException;
use App\Models\Justice\CrimeAttempt;
use App\Models\Life\Character;
use App\Models\Life\ScheduledActivity;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Life\ActivityProcessor;
use App\Services\Life\EnergyService;
use Illuminate\Support\Facades\DB;

/** Crimes, arrests and bail. The server rolls everything; the browser only asks. */
class CrimeService
{
    public function __construct(
        private readonly EnergyService $energy,
        private readonly WalletService $wallets,
        private readonly TransferService $transfers,
        private readonly OutboxService $outbox,
        private readonly ActivityProcessor $processor,
    ) {}

    /** Success chance in percent: base plus 0.4 per point of the crime's stat, kept between 5 and 95. */
    public function chance(Character $character, array $def): int
    {
        $stat = (int) $character->stats()->where('key', $def['stat'])->value('value');

        return (int) max(5, min(95, round($def['base_chance'] + $stat * 0.4)));
    }

    /** @return array<string, mixed> */
    public function overview(Character $character): array
    {
        $crimes = collect(array_keys(config('ascendancy.crime.crimes')))
            ->mapWithKeys(fn (string $s) => [$s => $this->crimeDef($s)])
            ->map(fn (array $d, string $slug) => [
            'slug' => $slug,
            'name' => $d['name'],
            'stat' => $d['stat'],
            'energy' => $d['energy'],
            'chance' => $this->chance($character, $d),
            'min' => $d['min'],
            'max' => $d['max'],
            'jail_minutes' => $d['jail_minutes'],
        ])->values();

        $jail = $this->jailActivity($character);

        return [
            'status' => $character->status->value,
            'energy' => $this->energy->current($character),
            'crimes' => $crimes,
            'jail' => $jail === null ? null : [
                'crime' => $jail->payload['crime'] ?? 'a crime',
                'seconds_left' => max(0, (int) ceil(now()->diffInSeconds($jail->due_at, false))),
                'bail' => $this->bailCost($jail),
            ],
            'recent' => CrimeAttempt::where('character_id', $character->id)
                ->latest('id')->limit(10)->get()
                ->map(fn (CrimeAttempt $a) => [
                    'id' => $a->id,
                    'crime' => config("ascendancy.crime.crimes.{$a->crime}.name", $a->crime),
                    'success' => $a->success,
                    'payout' => $a->payout,
                    'jail_minutes' => $a->jail_minutes,
                    'created_at' => $a->created_at?->toIso8601String(),
                ])->values(),
        ];
    }

    public function attempt(Character $actor, string $slug, string $key): CrimeAttempt
    {
        $def = $this->crimeDef($slug);
        if ($def === null) {
            throw new GameRuleException('Unknown crime.');
        }

        return DB::transaction(function () use ($actor, $slug, $key, $def) {
            $char = Character::whereKey($actor->id)->lockForUpdate()->firstOrFail();

            // Replaying the same request returns the same result, without charging energy twice.
            $existing = CrimeAttempt::where('character_id', $char->id)->where('idempotency_key', $key)->first();
            if ($existing !== null) {
                return $existing;
            }

            if ($char->status !== CharacterStatus::Active) {
                throw new GameRuleException("You cannot do that while {$char->status->value}.");
            }
            if (ScheduledActivity::where('active_character_id', $char->id)->exists()) {
                throw new GameRuleException('Finish what you are doing first.');
            }

            $this->energy->spend($char, (int) $def['energy']);

            $success = $this->roll() <= $this->chance($char, $def);
            $payout = 0;
            $jailMinutes = 0;

            if ($success) {
                $payout = random_int((int) $def['min'], (int) $def['max']);
                $this->transfers->mint(
                    to: $this->wallets->openFor($char),
                    amount: $payout,
                    type: TransactionType::CrimeProceeds,
                    reason: 'Crime: '.$def['name'],
                    idempotencyKey: "crime:{$char->id}:{$key}",
                    actorCharacterId: $char->id,
                );
            } else {
                $jailMinutes = (int) $def['jail_minutes'];
                $char->update(['status' => CharacterStatus::Jailed]);

                ScheduledActivity::create([
                    'character_id' => $char->id,
                    'type' => ActivityType::Jail,
                    'status' => ActivityStatus::Pending,
                    'payload' => ['crime' => $def['name'], 'minutes' => $jailMinutes],
                    'starts_at' => now(),
                    'due_at' => now()->addMinutes($jailMinutes),
                    'active_character_id' => $char->id,
                ]);
            }

            $attempt = CrimeAttempt::create([
                'character_id' => $char->id,
                'crime' => $slug,
                'idempotency_key' => $key,
                'success' => $success,
                'payout' => $payout,
                'jail_minutes' => $jailMinutes,
            ]);

            $this->outbox->record('crime.attempted', [
                'character_id' => $char->id,
                'crime' => $slug,
                'success' => $success,
            ], 'crime_attempt', $attempt->id);

            return $attempt;
        });
    }

    /** Pay to leave jail now. Returns the amount paid. */
    public function bail(Character $actor, string $key): int
    {
        return DB::transaction(function () use ($actor, $key) {
            $char = Character::whereKey($actor->id)->lockForUpdate()->firstOrFail();
            $jail = $this->jailActivity($char);

            if ($jail === null || $char->status !== CharacterStatus::Jailed) {
                throw new GameRuleException('You are not in jail.');
            }

            $cost = $this->bailCost($jail);

            $this->transfers->burn(
                $this->wallets->openFor($char),
                $cost,
                TransactionType::Bail,
                'Bail',
                "bail:{$char->id}:{$key}",
                $char->id,
                ['activity_id' => $jail->id],
            );

            // Same path the scheduler uses to release a prisoner.
            $jail->update(['due_at' => now()->subSecond()]);
            $this->processor->process($jail->id);

            return $cost;
        });
    }

    private function jailActivity(Character $character): ?ScheduledActivity
    {
        return ScheduledActivity::where('character_id', $character->id)
            ->where('type', ActivityType::Jail->value)
            ->where('status', ActivityStatus::Pending->value)
            ->first();
    }

    /** Config definition with any admin overrides applied. */
    private function crimeDef(string $slug): ?array
    {
        $def = config("ascendancy.crime.crimes.{$slug}");
        if ($def === null) {
            return null;
        }

        $settings = app(\App\Services\Core\GameSettings::class);
        foreach (['jail_minutes', 'base_chance', 'energy', 'min', 'max'] as $field) {
            $def[$field] = $settings->get("crime.crimes.{$slug}.{$field}", $def[$field]);
        }
        $def['max'] = max($def['min'], $def['max']); // keeps random_int safe if min > max

        return $def;
    }

    protected function roll(): int
    {
        return random_int(1, 100);
    }

    private function bailCost(ScheduledActivity $jail): int
    {
        $seconds = max(0, (int) ceil(now()->diffInSeconds($jail->due_at, false)));
        $minutes = max(1, (int) ceil($seconds / 60));

        return $minutes * (int) app(\App\Services\Core\GameSettings::class)->get('crime.bail_per_minute', 1_000);
    }
}