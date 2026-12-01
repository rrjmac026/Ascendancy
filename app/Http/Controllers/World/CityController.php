<?php

namespace App\Http\Controllers\World;

use App\Http\Controllers\Controller;
use App\Models\World\City;
use Illuminate\Http\JsonResponse;

class CityController extends Controller
{
    public function index(): JsonResponse
    {
        $cities = City::where('is_active', true)
            ->with(['country:id,code,name', 'districts.locations:id,district_id,name,slug,type,is_open'])
            ->get();

        return response()->json(['data' => $cities]);
    }
}