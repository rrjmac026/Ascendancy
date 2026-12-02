<?php

namespace App\Http\Requests\Organizations;

use Illuminate\Foundation\Http\FormRequest;

class TreasuryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['idempotency_key' => $this->header('Idempotency-Key')]);
    }

    public function rules(): array
    {
        return [
            // Minor units. The browser converts "25.50" to 2550 from text.
            'amount' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'idempotency_key' => ['required', 'string', 'max:100'],
        ];
    }
}