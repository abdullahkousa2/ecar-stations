<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreChargerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'station_id' => ['required', 'integer', 'exists:stations,id'],
            'charging_type_id' => ['required', 'integer', 'exists:charging_types,id'],
            'connector_id' => ['required', 'integer', Rule::exists('connectors', 'id')->where('status', 'active')],
            'code' => ['required', 'string', 'max:50', 'unique:chargers,code'],
            'power_kw' => ['required', 'numeric', 'min:1', 'max:400'],
            'status' => ['sometimes', 'in:available,maintenance,out_of_service'],
        ];
    }
}
