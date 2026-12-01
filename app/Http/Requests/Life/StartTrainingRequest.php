<?php

namespace App\Http\Requests\Life;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StartTrainingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->character !== null;
    }

    public function rules(): array
    {
        return [
            'stat' => ['required', 'string', Rule::in(array_keys(config('ascendancy.character.starting_stats')))],
        ];
    }
}