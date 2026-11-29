<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreVehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'manufacturer' => ['required', 'string', 'max:255'],
            'model' => ['required', 'string', 'max:255'],
            'year' => ['required', 'integer', 'min:2000'],
            'battery_capacity_kwh' => ['required', 'numeric', 'min:0'],
            'ac_max_power_kw' => ['required', 'numeric', 'min:0'],
            'dc_max_power_kw' => ['required', 'numeric', 'min:0'],
            'is_default' => ['sometimes', 'boolean'],
            'connector_ids' => ['required', 'array', 'min:1'],
            'connector_ids.*' => ['integer', 'exists:connectors,id'],
        ];
    }
}
