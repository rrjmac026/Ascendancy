<?php

namespace App\Http\Requests\Items;

use Illuminate\Foundation\Http\FormRequest;

class BuyItemRequest extends FormRequest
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
            'item' => ['required', 'string', 'exists:item_definitions,slug'],
            'quantity' => ['required', 'integer', 'min:1', 'max:99'],
        ];
    }
}