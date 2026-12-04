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
use App\Services\Core\GameSettings;

class CharacterService
{
    public function __construct(
        private readonly WalletService $wallets,
        private readonly TransferService $transfers,
        private readonly OutboxService $outbox,
        private readonly HomeService $homes,
        private readonly GameSettings $settings,
    ) {}

    /** Everyone starts as an ordinary person: base stats, a wallet, starter cash and a house of their choice. */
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

            // Moves the character into the chosen house (and its district). If the house is taken, everything rolls back.
            $this->homes->claim($character, $data['home']);

            foreach (config('ascendancy.character.starting_stats') as $key => $value) {
                $character->stats()->create(['key' => $key, 'value' => $value]);
            }

            $wallet = $this->wallets->openFor($character);

            $this->transfers->mint(
                to: $wallet,
                amount: (int) $this->settings->get('economy.starting_cash', 50_000),
                type: TransactionType::StarterGrant,
                reason: 'Starting funds',
                idempotencyKey: "starter-grant:character:{$character->id}",
                actorCharacterId: $character->id,
                
            );

            $this->outbox->record('character.created', [
                'character_id' => $character->id,
                'name' => $character->name,
                'home' => $data['home'],
            ], 'character', $character->id);

            return $character->refresh()->load(['city', 'district', 'stats']);
        });
    }
}