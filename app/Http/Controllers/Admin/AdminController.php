<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Life\ActivityStatus;
use App\Http\Controllers\Controller;
use App\Models\Life\Character;
use App\Models\Life\ScheduledActivity;
use App\Models\User;
use App\Services\Admin\AdminService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use App\Models\Core\AuditLog;

class AdminController extends Controller
{
    public function index(): Response
    {
        $pending = ScheduledActivity::with('character:id,name')
            ->where('status', ActivityStatus::Pending)
            ->orderBy('due_at')
            ->limit(50)
            ->get();

        return Inertia::render('admin/index', [
            'stats' => [
                'users' => User::count(),
                'characters' => Character::count(),
                'pending_activities' => $pending->count(),
            ],
            'activities' => $pending->map(fn (ScheduledActivity $a) => [
                'id' => $a->id,
                'character_name' => $a->character?->name,
                'type' => $a->type->value,
                'due_at' => $a->due_at->toIso8601String(),
            ])->values(),
        ]);
    }

    public function completeActivity(Request $request, ScheduledActivity $activity, AdminService $admin): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']]);
        $admin->completeActivityNow($request->user(), $activity->id, $data['reason']);

        return back()->with('status', 'Activity completed.');
    }

    public function grantMoney(Request $request, AdminService $admin): RedirectResponse
    {
        $data = $request->validate([
            'character_name' => ['required', 'string', 'max:50'],
            'amount' => ['required', 'regex:/^\d{1,9}(\.\d{1,2})?$/'],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
            'idempotency_key' => ['required', 'string', 'max:80'],
        ]);

        // "25.50" -> 2550 minor units, without floating-point math.
        [$whole, $fraction] = array_pad(explode('.', $data['amount']), 2, '0');
        $minor = ((int) $whole * 100) + (int) str_pad($fraction, 2, '0');

        $admin->grantMoney($request->user(), $data['character_name'], $minor, $data['reason'], $data['idempotency_key']);

        return back()->with('status', 'Money granted.');
    }

    public function audit(): Response
    {
        $page = AuditLog::with('actor:id,name')->latest('id')->simplePaginate(25);

        return Inertia::render('admin/audit', [
            'logs' => $page->getCollection()->map(fn (AuditLog $l) => [
                'id' => $l->id,
                'action' => $l->action,
                'actor' => $l->actor?->name,
                'reason' => $l->reason,
                'details' => $l->details,
                'created_at' => $l->created_at?->toIso8601String(),
            ])->values(),
            'prev' => $page->previousPageUrl(),
            'next' => $page->nextPageUrl(),
        ]);
    }

    public function players(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $page = User::with(['character' => fn ($q) => $q->with(['district:id,name', 'home:id,name'])])
            ->when($search !== '', fn ($q) => $q
                ->where('email', 'like', "%{$search}%")
                ->orWhere('name', 'like', "%{$search}%")
                ->orWhereHas('character', fn ($c) => $c->where('name', 'like', "%{$search}%")))
            ->latest('id')
            ->simplePaginate(25)
            ->withQueryString();

        return Inertia::render('admin/players', [
            'players' => $page->getCollection()->map(fn (User $u) => [
                'id' => $u->id,
                'email' => $u->email,
                'is_admin' => (bool) $u->is_admin,
                'joined_at' => $u->created_at?->toIso8601String(),
                'character' => $u->character ? [
                    'name' => $u->character->name,
                    'status' => $u->character->status->value,
                    'energy' => $u->character->energy,
                    'district' => $u->character->district?->name,
                    'home' => $u->character->home?->name,
                ] : null,
            ])->values(),
            'total' => User::count(),
            'search' => $search,
            'prev' => $page->previousPageUrl(),
            'next' => $page->nextPageUrl(),
        ]);
    }
}