<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PaySessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'charging_session_id' => ['required', 'integer', 'exists:charging_sessions,id'],
                        'method' => ['required', 'in:wallet,cash,stripe'],

        ];
    }
}
