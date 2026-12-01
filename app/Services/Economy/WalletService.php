<?php

namespace App\Services\Economy;

use App\Models\Economy\Currency;
use App\Models\Economy\Wallet;
use Illuminate\Database\Eloquent\Model;

class WalletService
{
    public function defaultCurrency(): Currency
    {
        return Currency::where('code', config('ascendancy.economy.default_currency'))->firstOrFail();
    }

    /** Get or create the owner's wallet (character, business, faction...). */
    public function openFor(Model $owner, ?Currency $currency = null): Wallet
    {
        $currency ??= $this->defaultCurrency();

        return Wallet::firstOrCreate(
            [
                'owner_type' => $owner->getMorphClass(),
                'owner_id' => $owner->getKey(),
                'currency_id' => $currency->id,
            ],
            ['balance' => 0, 'reserved' => 0],
        );
    }

    public function forOwner(Model $owner, ?Currency $currency = null): ?Wallet
    {
        $currency ??= $this->defaultCurrency();

        return Wallet::where('owner_type', $owner->getMorphClass())
            ->where('owner_id', $owner->getKey())
            ->where('currency_id', $currency->id)
            ->first();
    }
}