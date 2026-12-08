<?php

namespace App\Http\Middleware;

use App\Services\Core\ActivityLogger;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\ViewErrorBag;
use Symfony\Component\HttpFoundation\Response;

/** Logs every state-changing player action. Login/logout/register come from auth events instead. */
class LogPlayerActions
{
    /** route name => [event, label] */
    private const ROUTES = [
        'character.store' => ['life.character_create', 'Created a character'],
        'jobs.apply' => ['life.job_apply', 'Applied for a job'],
        'employment.quit' => ['life.job_quit', 'Quit their job'],
        'activities.shift' => ['life.shift_start', 'Started a shift'],
        'activities.training' => ['life.training_start', 'Started training'],
        'home.claim' => ['life.home_claim', 'Chose a home'],

        'wallet.transfer' => ['economy.transfer', 'Sent money'],
        'shops.buy' => ['economy.shop_buy', 'Bought from a shop'],
        'market.buy' => ['economy.market_buy', 'Bought from the market'],

        'inventory.use' => ['items.use', 'Used an item'],
        'inventory.discard' => ['items.discard', 'Discarded an item'],

        'factions.store' => ['faction.create', 'Founded a faction'],
        'factions.apply' => ['faction.apply', 'Applied to a faction'],
        'factions.leave' => ['faction.leave', 'Left a faction'],
        'factions.approve' => ['faction.approve', 'Approved a member'],
        'factions.reject' => ['faction.reject', 'Rejected an applicant'],
        'factions.kick' => ['faction.kick', 'Kicked a member'],
        'factions.transfer' => ['faction.transfer_leadership', 'Transferred leadership'],
        'factions.rank' => ['faction.rank', 'Changed a member rank'],
        'factions.deposit' => ['faction.deposit', 'Deposited to a faction treasury'],
        'factions.withdraw' => ['faction.withdraw', 'Withdrew from a faction treasury'],
        'factions.warstake' => ['faction.war_stake', 'Set the faction war stake'],

        'businesses.store' => ['business.create', 'Founded a business'],
        'businesses.funds.deposit' => ['business.funds_deposit', 'Deposited business funds'],
        'businesses.funds.withdraw' => ['business.funds_withdraw', 'Withdrew business funds'],
        'businesses.stock.deposit' => ['business.stock_deposit', 'Moved items into business stock'],
        'businesses.stock.withdraw' => ['business.stock_withdraw', 'Moved items out of business stock'],
        'businesses.production.start' => ['business.production_start', 'Started production'],
        'businesses.storefront.set' => ['business.storefront_set', 'Set a storefront price'],
        'businesses.storefront.remove' => ['business.storefront_remove', 'Removed a storefront listing'],

        'properties.buy' => ['property.buy', 'Bought a property'],

        'conflicts.store' => ['war.declare', 'Declared a war'],
        'conflicts.join' => ['war.join', 'Joined a war roster'],
        'conflicts.withdraw' => ['war.withdraw', 'Left a war roster'],
        'conflicts.roster' => ['war.roster', 'Changed the war roster'],

        'crime.attempt' => ['crime.attempt', 'Attempted a crime'],
        'crime.bail' => ['crime.bail', 'Paid bail'],

        'admin.activities.complete' => ['admin.complete_activity', 'Completed an activity early'],
        'admin.grant' => ['admin.grant_money', 'Granted money'],
        'admin.settings.update' => ['admin.setting_update', 'Changed a game setting'],
        'admin.settings.reset' => ['admin.setting_reset', 'Reset a game setting'],
    ];

    /** Request fields that are safe and useful to keep. */
    private const INPUT = ['amount', 'quantity', 'crime', 'stat', 'buyer', 'purpose', 'character_id', 'benched', 'district', 'target', 'key'];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        try {
            $this->record($request, $response);
        } catch (\Throwable $e) {
            report($e);
        }

        return $response;
    }

    private function record(Request $request, Response $response): void
    {
        if (! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return;
        }

        $user = $request->user();
        $name = $request->route()?->getName();
        $def = $name !== null ? (self::ROUTES[$name] ?? null) : null;

        if ($user === null || $def === null) {
            return;
        }

        [$event, $label] = $def;

        // A rejected game action comes back as a redirect with an error, not as an HTTP error.
        $error = null;
        if ($request->hasSession()) {
            $errors = $request->session()->get('errors');
            if ($errors instanceof ViewErrorBag && $errors->any()) {
                $error = (string) $errors->first();
            } elseif ($request->session()->get('error')) {
                $error = (string) $request->session()->get('error');
            }
        }
        if ($error === null && $response->getStatusCode() >= 400) {
            $error = 'HTTP '.$response->getStatusCode();
        }

        $target = [];
        foreach ($request->route()->parameters() as $key => $value) {
            $target[$key] = $value instanceof Model ? $value->getKey() : (is_scalar($value) ? $value : null);
        }

        ActivityLogger::log(
            $event,
            $error === null ? $label : "{$label} (failed: {$error})",
            $user,
            array_filter([
                'route' => $name,
                'target' => $target ?: null,
                'input' => $request->only(self::INPUT) ?: null,
                'error' => $error,
            ]),
            $error === null,
        );
    }
}