<?php

namespace App\Http\Requests\Organizations;

use App\Enums\Organizations\FactionType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreFactionRequest extends FormRequest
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
        $creatable = collect(FactionType::cases())
            ->filter(fn (FactionType $t) => $t->playerCreatable())
            ->map(fn (FactionType $t) => $t->value)
            ->all();

        return [
            'name' => [
                'required', 'string', 'min:3', 'max:32',
                "regex:/^[A-Za-z0-9][A-Za-z0-9 _'-]+$/",
                'unique:factions,name',
            ],
            'type' => ['required', Rule::in($creatable)],
            'description' => ['nullable', 'string', 'max:500'],
            'idempotency_key' => ['required', 'string', 'max:100'],
        ];
    }
}