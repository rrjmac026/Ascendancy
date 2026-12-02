<?php

namespace App\Http\Requests\Conflict;

use Illuminate\Foundation\Http\FormRequest;

class DeclareConflictRequest extends FormRequest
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
            'target' => ['required', 'string', 'exists:factions,slug'],
            'district' => ['required', 'string', 'exists:districts,slug'],
            'idempotency_key' => ['required', 'string', 'max:100'],
        ];
    }
}