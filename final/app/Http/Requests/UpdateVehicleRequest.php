<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateVehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'manufacturer' => ['sometimes', 'string', 'max:255'],
            'model' => ['sometimes', 'string', 'max:255'],
            'year' => ['sometimes', 'integer', 'min:2000'],
            'battery_capacity_kwh' => ['sometimes', 'numeric', 'min:0'],
            'ac_max_power_kw' => ['sometimes', 'numeric', 'min:0'],
            'dc_max_power_kw' => ['sometimes', 'numeric', 'min:0'],
            'is_default' => ['sometimes', 'boolean'],
            'connector_ids' => ['sometimes', 'array', 'min:1'],
            'connector_ids.*' => ['integer', 'exists:connectors,id'],
        ];
    }
}
