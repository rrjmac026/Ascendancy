<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Core\GameSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use App\Services\Admin\AdminService;

class SettingsController extends Controller
{
    public function index(GameSettings $settings): Response
    {
        return Inertia::render('admin/settings', [
            'settings' => $settings->rows(),
        ]);
    }

    public function update(Request $request, GameSettings $settings, AdminService $admin): RedirectResponse
    {
        $definitions = GameSettings::definitions();

        $request->validate(['key' => ['required', Rule::in(array_keys($definitions))]]);
        $def = $definitions[$request->input('key')];

        $request->validate([
            'value' => [
                'required',
                $def['type'] === 'int' ? 'integer' : 'numeric',
                'min:'.$def['min'],
                'max:'.$def['max'],
            ],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $admin->changeSetting($request->user(), $request->input('key'), $request->input('value'), $request->input('reason'));

        return back()->with('status', $def['label'].' updated.');
    }

    public function reset(Request $request, AdminService $admin): RedirectResponse
    {
        $request->validate([
            'key' => ['required', Rule::in(array_keys(GameSettings::definitions()))],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $admin->resetSetting($request->user(), $request->input('key'), $request->input('reason'));

        return back()->with('status', 'Setting reset to default.');
    }
}