<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StartChargingSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
            'charger_id' => ['required', 'integer', 'exists:chargers,id'],
            'reservation_id' => ['nullable', 'integer', 'exists:reservations,id'],
            'start_soc' => ['required', 'numeric', 'min:0', 'max:100'],
            'target_soc' => ['required', 'numeric', 'min:0', 'max:100', 'gt:start_soc'],
        ];
    }
}
