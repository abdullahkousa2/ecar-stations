<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReportRequest;
use App\Services\ReportService;

class AdminReportController extends Controller
{
    public function __construct(protected ReportService $reportService) {}

    public function dashboard()
    {
        return successResponse('Dashboard statistics.', $this->reportService->dashboard());
    }

    public function show(ReportRequest $request, string $type)
    {
        $title = ucfirst(str_replace('-', ' ', $type));

        return successResponse("{$title} report.", $this->reportService->report($type, $request->validated()));
    }
}
