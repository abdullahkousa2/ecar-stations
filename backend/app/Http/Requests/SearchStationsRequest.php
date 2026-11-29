<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SearchStationsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:active,maintenance'],
            'lat' => ['nullable', 'numeric', 'between:-90,90', 'required_with:lng', 'required_if:sort,distance', 'required_with:radius_km'],
            'lng' => ['nullable', 'numeric', 'between:-180,180', 'required_with:lat'],
            'radius_km' => ['nullable', 'numeric', 'min:1', 'max:500'],
            'current' => ['nullable', 'in:AC,DC'],
            'connector_id' => ['nullable', 'integer', 'exists:connectors,id'],
            'min_power' => ['nullable', 'numeric', 'min:0'],
            'max_price' => ['nullable', 'numeric', 'min:0'],
            'available_only' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'in:name,distance,availability,rating,price'],
        ];

    }
}
