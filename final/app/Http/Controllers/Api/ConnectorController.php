<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Connector;

class ConnectorController extends Controller
{
    // Public list for the "add vehicle" and "filter stations" screens.
    public function index()
    {
        return successResponse('Connectors.', [
            'connectors' => Connector::where('status', 'active')->orderBy('id')->get(),
        ]);
    }
}
