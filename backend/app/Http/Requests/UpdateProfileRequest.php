<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $user = $this->user();
        $isEvUser = $user?->hasRole('ev-user') ?? true; // null only when docs tooling inspects the rules

        return [
            'full_name' => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', $isEvUser ? 'required' : 'nullable', 'string', 'max:20', Rule::unique('users', 'phone')->ignore($user?->id)],
            'email' => ['sometimes', $isEvUser ? 'nullable' : 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'two_factor_enabled' => ['sometimes', 'boolean', Rule::prohibitedIf(! $isEvUser)],
        ];
    }
}
