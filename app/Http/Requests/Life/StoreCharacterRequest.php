<?php

namespace App\Http\Requests\Life;

use Illuminate\Foundation\Http\FormRequest;

class StoreCharacterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'name' => [
                'required', 'string', 'min:3', 'max:24',
                "regex:/^[A-Za-z][A-Za-z0-9 _'-]+$/",
                'unique:characters,name',
            ],
        ];
    }
}