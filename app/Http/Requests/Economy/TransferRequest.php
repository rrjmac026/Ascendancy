<?php

namespace App\Http\Requests\Economy;

use Illuminate\Foundation\Http\FormRequest;

class TransferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->character !== null;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['idempotency_key' => $this->header('Idempotency-Key')]);
    }

    public function rules(): array
    {
        return [
            'idempotency_key' => ['required', 'string', 'min:8', 'max:64'],
            'recipient' => ['required', 'string', 'exists:characters,name'],
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'], // minor units
            'reason' => ['nullable', 'string', 'max:120'],
        ];
    }
}