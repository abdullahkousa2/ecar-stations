<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'category' => ['required', 'in:charger,payment,reservation,account,other'],
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'station_id' => ['nullable', 'integer', 'exists:stations,id'],
            'charging_session_id' => ['nullable', 'integer', 'exists:charging_sessions,id'],
        ];
    }
}
