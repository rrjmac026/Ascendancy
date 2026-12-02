<?php

namespace App\Http\Requests\Business;

use Illuminate\Foundation\Http\FormRequest;

class BusinessStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'item' => ['required', 'string', 'exists:item_definitions,slug'],
            'quantity' => ['required', 'integer', 'min:1', 'max:999'],
        ];
    }
}