<?php

namespace App\Http\Controllers\Life;

use App\Http\Controllers\Controller;
use App\Http\Requests\Life\StartTrainingRequest;
use App\Http\Resources\ActivityResource;
use App\Http\Resources\CharacterResource;
use App\Models\Life\Employment;
use App\Models\Life\ScheduledActivity;
use App\Services\Life\ActivityService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ActivityController extends Controller
{
    public function index(Request $request): Response
    {
        $character = $request->user()->character()->with('stats')->firstOrFail();

        $current = ScheduledActivity::where('active_character_id', $character->id)->first();

        $recent = ScheduledActivity::where('character_id', $character->id)
            ->where('status', 'completed')
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(fn (ScheduledActivity $activity) => (new ActivityResource($activity))->resolve())
            ->values();

        $employment = Employment::with('position')
            ->where('active_character_id', $character->id)
            ->first();

        return Inertia::render('activities/index', [
            'character' => (new CharacterResource($character))->resolve(),
            'current' => $current ? (new ActivityResource($current))->resolve() : null,
            'recent' => $recent,
            'job' => $employment ? [
                'name' => $employment->position->name,
                'wage' => $employment->position->wage,
                'shift_minutes' => $employment->position->shift_minutes,
                'energy_cost' => $employment->position->energy_cost,
            ] : null,
            'training' => [
                'minutes' => (int) config('ascendancy.activities.training.minutes'),
                'energy_cost' => (int) config('ascendancy.activities.training.energy_cost'),
                'gain' => (int) config('ascendancy.activities.training.gain'),
                'stat_cap' => (int) config('ascendancy.character.stat_cap'),
            ],
        ]);
    }

    public function shift(Request $request, ActivityService $service): RedirectResponse
    {
        $character = $request->user()->character()->firstOrFail();
        $service->startShift($character);

        return redirect()->route('activities.index')->with('status', 'Shift started.');
    }

    public function training(StartTrainingRequest $request, ActivityService $service): RedirectResponse
    {
        $service->startTraining($request->user()->character, $request->validated('stat'));

        return redirect()->route('activities.index')->with('status', 'Training started.');
    }
}