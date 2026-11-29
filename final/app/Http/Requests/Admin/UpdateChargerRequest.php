<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateChargerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'charging_type_id' => ['sometimes', 'integer', 'exists:charging_types,id'],
            'connector_id' => ['sometimes', 'integer', Rule::exists('connectors', 'id')->where('status', 'active')],
            'code' => ['sometimes', 'string', 'max:50', Rule::unique('chargers', 'code')->ignore($this->route('charger'))],
            'power_kw' => ['sometimes', 'numeric', 'min:1', 'max:400'],
            'status' => ['sometimes', 'in:available,maintenance,out_of_service'],
        ];
    }
}
