<?php

namespace App\Http\Controllers\Life;

use App\Http\Controllers\Controller;
use App\Http\Resources\JobPositionResource;
use App\Models\Life\Employment;
use App\Models\Life\JobPosition;
use App\Services\Life\EmploymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobController extends Controller
{
    public function index(Request $request, EmploymentService $employment): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();

        $positions = JobPosition::with('location')->where('is_active', true)->orderBy('wage')->get();

        $data = $positions->map(function (JobPosition $position) use ($character, $employment) {
            $missing = $employment->missingRequirements($character, $position);

            return array_merge((new JobPositionResource($position))->resolve(), [
                'eligible' => $missing === [],
                'missing_requirements' => (object) $missing,
            ]);
        });

        return response()->json(['data' => $data]);
    }

    public function current(Request $request): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();

        $current = Employment::with('position.location')
            ->where('active_character_id', $character->id)
            ->first();

        return response()->json([
            'data' => $current ? [
                'started_at' => $current->started_at,
                'position' => new JobPositionResource($current->position),
            ] : null,
        ]);
    }

    public function apply(Request $request, JobPosition $jobPosition, EmploymentService $service): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();
        $employment = $service->apply($character, $jobPosition);

        return response()->json([
            'message' => "You are now working as {$jobPosition->name}.",
            'started_at' => $employment->started_at,
        ], 201);
    }

    public function quit(Request $request, EmploymentService $service): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();
        $service->quit($character);

        return response()->json(['message' => 'You quit your job.']);
    }
}