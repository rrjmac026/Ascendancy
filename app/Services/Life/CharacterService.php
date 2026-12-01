<?php

namespace App\Services\Life;

use App\Enums\Economy\TransactionType;
use App\Enums\Life\CharacterStatus;
use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\User;
use App\Models\World\City;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use Illuminate\Support\Facades\DB;

class CharacterService
{
    public function __construct(
        private readonly WalletService $wallets,
        private readonly TransferService $transfers,
        private readonly OutboxService $outbox,
    ) {}

    /** Everyone starts as an ordinary person: base stats, a wallet, and starter cash. */
    public function create(User $user, array $data): Character
    {
        if ($user->character()->exists()) {
            throw new GameRuleException('This account already has a character.');
        }

        return DB::transaction(function () use ($user, $data) {
            $city = City::where('slug', config('ascendancy.world.starting_city'))->firstOrFail();
            $district = $city->districts()
                ->where('slug', config('ascendancy.world.starting_district'))
                ->firstOrFail();

            $character = Character::create([
                'user_id' => $user->id,
                'name' => $data['name'],
                'city_id' => $city->id,
                'district_id' => $district->id,
                'status' => CharacterStatus::Active,
            ]);

            foreach (config('ascendancy.character.starting_stats') as $key => $value) {
                $character->stats()->create(['key' => $key, 'value' => $value]);
            }

            $wallet = $this->wallets->openFor($character);

            $this->transfers->mint(
                to: $wallet,
                amount: (int) config('ascendancy.economy.starting_cash'),
                type: TransactionType::StarterGrant,
                reason: 'Starting funds',
                idempotencyKey: "starter-grant:character:{$character->id}",
                actorCharacterId: $character->id,
            );

            $this->outbox->record('character.created', [
                'character_id' => $character->id,
                'name' => $character->name,
            ], 'character', $character->id);

            return $character->load(['city', 'district', 'stats']);
        });
    }
}