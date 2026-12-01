<?php

namespace App\Http\Controllers\Life;

use App\Http\Controllers\Controller;
use App\Http\Requests\Life\StartTrainingRequest;
use App\Http\Resources\ActivityResource;
use App\Models\Life\ScheduledActivity;
use App\Services\Life\ActivityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();

        $current = ScheduledActivity::where('active_character_id', $character->id)->first();
        $recent = ScheduledActivity::where('character_id', $character->id)
            ->where('status', 'completed')
            ->latest('id')
            ->limit(10)
            ->get();

        return response()->json([
            'current' => $current ? new ActivityResource($current) : null,
            'recent' => ActivityResource::collection($recent),
        ]);
    }

    public function shift(Request $request, ActivityService $service): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();

        return (new ActivityResource($service->startShift($character)))
            ->response()->setStatusCode(201);
    }

    public function training(StartTrainingRequest $request, ActivityService $service): JsonResponse
    {
        $character = $request->user()->character;

        return (new ActivityResource($service->startTraining($character, $request->validated('stat'))))
            ->response()->setStatusCode(201);
    }
}