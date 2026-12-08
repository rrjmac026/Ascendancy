<?php

namespace App\Services\Core;

use App\Models\Core\ActivityLog;
use App\Models\User;
use Illuminate\Support\Str;

/** One place to write activity logs. Never throws: logging must not break the game. */
class ActivityLogger
{
    /** Event names are "<category>.<name>". */
    public const CATEGORIES = [
        'auth' => 'Login / logout',
        'life' => 'Life (jobs, training, home)',
        'economy' => 'Money & shops',
        'items' => 'Items',
        'faction' => 'Factions',
        'business' => 'Businesses',
        'property' => 'Properties',
        'war' => 'Wars',
        'crime' => 'Crime',
        'admin' => 'Admin',
    ];

    public static function log(string $event, string $description, ?User $user = null, array $details = [], bool $ok = true): void
    {
        try {
            ActivityLog::create([
                'user_id' => $user?->id,
                'character_id' => $user?->character?->id,
                'event' => $event,
                'description' => Str::limit($description, 250),
                'ok' => $ok,
                'details' => $details ?: null,
                'ip' => request()->ip(),
                'created_at' => now(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}