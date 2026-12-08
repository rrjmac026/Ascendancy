<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Core\ActivityLog;
use App\Services\Core\ActivityLogger;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $category = (string) $request->query('category', '');
        $result = (string) $request->query('result', '');
        $from = (string) $request->query('from', '');
        $to = (string) $request->query('to', '');

        $isDate = fn (string $d) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) === 1;

        $page = ActivityLog::with(['user:id,name,email', 'character:id,name'])
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('description', 'like', "%{$search}%")
                ->orWhere('ip', 'like', "%{$search}%")
                ->orWhereHas('character', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                ->orWhereHas('user', fn ($u) => $u->where('email', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))))
            ->when(isset(ActivityLogger::CATEGORIES[$category]), fn ($q) => $q->where('event', 'like', $category.'.%'))
            ->when($result === 'ok', fn ($q) => $q->where('ok', true))
            ->when($result === 'failed', fn ($q) => $q->where('ok', false))
            ->when($isDate($from), fn ($q) => $q->where('created_at', '>=', $from.' 00:00:00'))
            ->when($isDate($to), fn ($q) => $q->where('created_at', '<=', $to.' 23:59:59'))
            ->latest('id')
            ->simplePaginate(50)
            ->withQueryString();

        return Inertia::render('admin/logs', [
            'logs' => $page->getCollection()->map(fn (ActivityLog $l) => [
                'id' => $l->id,
                'event' => $l->event,
                'description' => $l->description,
                'ok' => $l->ok,
                'player' => $l->character?->name ?? $l->user?->name,
                'email' => $l->user?->email,
                'ip' => $l->ip,
                'details' => $l->details,
                'created_at' => $l->created_at?->toIso8601String(),
            ])->values(),
            'filters' => compact('search', 'category', 'result', 'from', 'to'),
            'categories' => ActivityLogger::CATEGORIES,
            'prev' => $page->previousPageUrl(),
            'next' => $page->nextPageUrl(),
        ]);
    }
}