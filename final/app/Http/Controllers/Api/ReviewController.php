<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreReviewRequest;
use App\Models\ChargingSession;
use App\Models\Review;
use App\Models\Station;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Station $station)
    {
        abort_if($station->status === 'inactive', 404, 'Station not found.');

        $reviews = $station->reviews()
            ->with('user:id,full_name')
            ->latest('id')
            ->paginate(15);

        return successResponse('Station reviews.', ['reviews' => $reviews]);
    }

    public function store(StoreReviewRequest $request)
    {
        $session = ChargingSession::findOrFail($request->charging_session_id);

        abort_if($session->user_id !== $request->user()->id, 403, 'This charging session does not belong to you.');
        abort_if($session->status !== 'completed', 422, 'You can only review a station after a completed charging session.');
        abort_if(Review::where('charging_session_id', $session->id)->exists(), 422, 'You have already reviewed this charging session.');

        $review = Review::create([
            'user_id' => $request->user()->id,
            'station_id' => $session->station_id,
            'charging_session_id' => $session->id,
            'rating' => $request->rating,
            'comment' => $request->comment,
        ]);

        return successResponse('Review submitted.', ['review' => $review], 201);
    }

    public function destroy(Request $request, Review $review)
    {
        abort_if($review->user_id !== $request->user()->id, 404, 'Resource not found.');

        $review->delete();

        return successResponse('Review deleted.');
    }
}
