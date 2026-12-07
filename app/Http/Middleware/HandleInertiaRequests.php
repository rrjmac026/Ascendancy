<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;
use App\Enums\Conflict\ConflictStatus;
use App\Models\Conflict\Conflict;
use App\Models\Organizations\FactionMembership;
use App\Models\Conflict\ConflictContribution;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user()?->only(['id', 'name', 'email', 'is_admin']),
            ],
            'flash' => [
                'status' => fn () => $request->session()->get('status'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'war_alert' => fn () => $this->warAlert($request),
        ];
    }

        /** The open war the player's faction is in, if any. */
    private function warAlert(Request $request): ?array
    {
        $character = $request->user()?->character;
        if ($character === null) {
            return null;
        }

        $membership = FactionMembership::where('character_id', $character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();
        if ($membership === null) {
            return null;
        }

        $conflict = Conflict::with(['attacker:id,name', 'defender:id,name', 'district:id,name'])
            ->where('status', '!=', ConflictStatus::Resolved->value)
            ->where(fn ($q) => $q
                ->where('attacker_faction_id', $membership->faction_id)
                ->orWhere('defender_faction_id', $membership->faction_id))
            ->first();
        if ($conflict === null) {
            return null;
        }

        $mine = ConflictContribution::where('conflict_id', $conflict->id)
            ->where('character_id', $character->id)
            ->first();

        $eligible = $membership->joined_at === null || ! $membership->joined_at->greaterThan($conflict->created_at);
        $phase = $conflict->phase();

        return [
            'id' => $conflict->id,
            'role' => $conflict->defender_faction_id === $membership->faction_id ? 'defender' : 'attacker',
            'attacker' => $conflict->attacker->name,
            'defender' => $conflict->defender->name,
            'district' => $conflict->district->name,
            'phase' => $phase,
            'my_status' => $mine === null ? 'none' : ($mine->in_roster ? 'in' : 'benched'),
            'can_join' => $phase === 'preparation' && $eligible && $mine === null,
            'seconds_left' => $conflict->secondsLeft(),
        ];
    }
}