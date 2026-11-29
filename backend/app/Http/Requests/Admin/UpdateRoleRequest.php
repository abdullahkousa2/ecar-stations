<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:50', 'regex:/^[a-z0-9-]+$/', Rule::unique('roles', 'name')->ignore($this->route('role')?->id)],
            'permissions' => ['required_without:name', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ];
    }
}
