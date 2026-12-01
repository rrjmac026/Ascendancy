<?php

namespace App\Http\Controllers\Economy;

use App\Enums\Economy\TransactionType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Economy\TransferRequest;
use App\Http\Resources\TransactionResource;
use App\Http\Resources\WalletResource;
use App\Models\Economy\FinancialTransaction;
use App\Models\Life\Character;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WalletController extends Controller
{
    public function show(Request $request, WalletService $wallets): JsonResponse
    {
        $character = $request->user()->character()->firstOrFail();
        $wallet = $wallets->openFor($character)->load('currency');

        $transactions = FinancialTransaction::where('from_wallet_id', $wallet->id)
            ->orWhere('to_wallet_id', $wallet->id)
            ->latest('id')
            ->limit(25)
            ->get();

        return response()->json([
            'wallet' => new WalletResource($wallet),
            'transactions' => TransactionResource::collection($transactions),
        ]);
    }

    public function transfer(TransferRequest $request, WalletService $wallets, TransferService $transfers): JsonResponse
    {
        $sender = $request->user()->character;
        $recipient = Character::where('name', $request->validated('recipient'))->firstOrFail();

        $transaction = $transfers->transfer(
            from: $wallets->openFor($sender),
            to: $wallets->openFor($recipient),
            amount: (int) $request->validated('amount'),
            type: TransactionType::Transfer,
            reason: $request->validated('reason') ?? 'Player transfer',
            idempotencyKey: sprintf('transfer:%d:%s', $sender->id, $request->validated('idempotency_key')),
            actorCharacterId: $sender->id,
        );

        return (new TransactionResource($transaction))->response()->setStatusCode(201);
    }
}