<?php

namespace App\Http\Controllers\Life;

use App\Http\Controllers\Controller;
use App\Http\Requests\Life\StoreCharacterRequest;
use App\Http\Resources\CharacterResource;
use App\Services\Life\CharacterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CharacterController extends Controller
{
    public function store(StoreCharacterRequest $request, CharacterService $service): JsonResponse
    {
        $character = $service->create($request->user(), $request->validated());

        return (new CharacterResource($character))->response()->setStatusCode(201);
    }

    public function show(Request $request): CharacterResource
    {
        $character = $request->user()->character()->with(['city', 'district', 'stats'])->firstOrFail();

        return new CharacterResource($character);
    }
}