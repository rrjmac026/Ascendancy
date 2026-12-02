<?php

namespace App\Http\Requests\Business;

use Illuminate\Foundation\Http\FormRequest;

class SetListingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'item' => ['required', 'string', 'exists:item_definitions,slug'],
            // Minor units. The browser converts "25.50" to 2550 from text.
            'unit_price' => ['required', 'integer', 'min:1', 'max:1000000000'],
        ];
    }
}