<?php

namespace App\Http\Controllers\Organizations;

use App\Http\Controllers\Controller;
use App\Models\Organizations\FactionMembership;
use App\Services\Organizations\MembershipService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class FactionLeadershipController extends Controller
{
    public function transfer(Request $request, FactionMembership $membership, MembershipService $memberships): RedirectResponse
    {
        $memberships->transferLeadership($request->user()->character, $membership);

        return back()->with('status', 'Leadership transferred. You are now an Officer.');
    }

    public function rank(Request $request, FactionMembership $membership, MembershipService $memberships): RedirectResponse
    {
        $data = $request->validate(['level' => ['required', 'integer', Rule::in([10, 50])]]);

        $memberships->setRank($request->user()->character, $membership, (int) $data['level']);

        return back()->with('status', 'Rank updated.');
    }
}