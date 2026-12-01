<?php

namespace App\Http\Requests\Items;

use Illuminate\Foundation\Http\FormRequest;

class ItemQuantityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->character !== null;
    }

    public function rules(): array
    {
        return [
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:99'],
        ];
    }
}