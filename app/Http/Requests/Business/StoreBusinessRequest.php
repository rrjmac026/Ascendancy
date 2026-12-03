<?php

namespace App\Http\Requests\Business;

use App\Enums\Business\BusinessType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreBusinessRequest extends FormRequest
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
            'name' => [
                'required', 'string', 'min:3', 'max:32',
                "regex:/^[A-Za-z0-9][A-Za-z0-9 _'-]+$/",
                'unique:businesses,name',
            ],
            'type' => ['required', Rule::enum(BusinessType::class)],
            'description' => ['nullable', 'string', 'max:500'],
            // Optional: a building the player owns for business use (checked again in the service).
            'location' => ['nullable', 'integer', 'exists:locations,id'],
            'idempotency_key' => ['required', 'string', 'max:100'],
        ];
    }
}