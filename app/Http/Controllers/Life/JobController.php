<?php

namespace App\Http\Controllers\Life;

use App\Http\Controllers\Controller;
use App\Http\Resources\JobPositionResource;
use App\Models\Life\Employment;
use App\Models\Life\JobPosition;
use App\Services\Life\EmploymentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class JobController extends Controller
{
    public function index(Request $request, EmploymentService $employment): Response
    {
        $character = $request->user()->character()->firstOrFail();

        $positions = JobPosition::with('location')
            ->where('is_active', true)
            ->orderBy('wage')
            ->get()
            ->map(function (JobPosition $position) use ($character, $employment) {
                $missing = $employment->missingRequirements($character, $position);

                return array_merge((new JobPositionResource($position))->resolve(), [
                    'eligible' => $missing === [],
                    'missing_requirements' => (object) $missing,
                ]);
            })
            ->values();

        $current = Employment::with('position.location')
            ->where('active_character_id', $character->id)
            ->first();

        return Inertia::render('jobs/index', [
            'positions' => $positions,
            'employment' => $current ? [
                'started_at' => $current->started_at,
                'position' => (new JobPositionResource($current->position))->resolve(),
            ] : null,
        ]);
    }

    public function apply(Request $request, JobPosition $jobPosition, EmploymentService $service): RedirectResponse
    {
        $character = $request->user()->character()->firstOrFail();
        $service->apply($character, $jobPosition);

        return back()->with('status', "You are now working as {$jobPosition->name}.");
    }

    public function quit(Request $request, EmploymentService $service): RedirectResponse
    {
        $character = $request->user()->character()->firstOrFail();
        $service->quit($character);

        return back()->with('status', 'You quit your job.');
    }
}