<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Review;
use Illuminate\Http\Request;

class AdminReviewController extends Controller
{
    public function index(Request $request)
    {
        $reviews = Review::with(['user:id,full_name,phone', 'station:id,name'])
            ->when($request->station_id, fn ($q, $stationId) => $q->where('station_id', $stationId))
            ->when($request->rating, fn ($q, $rating) => $q->where('rating', $rating))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Reviews.', ['reviews' => $reviews]);
    }

    public function destroy(Review $review)
    {
        $review->delete();

        return successResponse('Review removed.');
    }
}
