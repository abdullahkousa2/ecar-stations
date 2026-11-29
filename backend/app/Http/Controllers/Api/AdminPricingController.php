<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdatePricingRequest;
use App\Models\Pricing;

class AdminPricingController extends Controller
{
    public function index()
    {
        return successResponse('Pricing.', ['pricing' => Pricing::orderBy('current')->get()]);
    }

    public function update(UpdatePricingRequest $request, Pricing $pricing)
    {
        $pricing->update($request->validated());

        return successResponse('Price updated.', ['pricing' => $pricing]);
    }
}
