<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Mail\BookingConfirmation;
use App\Models\Booking;
use App\Support\ActivityLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

/** Demo and training bookings made from the website calendar. */
class BookingsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('enquiries.view');
        $f = $request->validate(['when' => ['nullable', Rule::in(['upcoming', 'past', 'cancelled'])]]);
        $when = $f['when'] ?? 'upcoming';

        $items = Booking::query()
            ->with('product:id,name')
            ->where('is_spam', false)
            ->when($when === 'upcoming', fn (Builder $q) => $q->where('status', 'confirmed')->where('starts_at', '>=', now()->startOfDay())->orderBy('starts_at'))
            ->when($when === 'past', fn (Builder $q) => $q->where('status', '!=', 'cancelled')->where('starts_at', '<', now()->startOfDay())->orderByDesc('starts_at'))
            ->when($when === 'cancelled', fn (Builder $q) => $q->where('status', 'cancelled')->orderByDesc('starts_at'))
            ->limit(200)
            ->get();

        return response()->json(['data' => $items->map(fn (Booking $b) => [
            'id' => $b->id,
            'type' => $b->type,
            'name' => $b->name,
            'email' => $b->email,
            'phone' => $b->phone,
            'company' => $b->company,
            'product' => $b->product?->name,
            'starts_at' => $b->starts_at->toIso8601String(),
            'duration_minutes' => $b->duration_minutes,
            'mode' => $b->mode,
            'notes' => $b->notes,
            'status' => $b->status,
            'lead_id' => $b->lead_id,
        ])]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $booking = Booking::findOrFail($id);
        $data = $request->validate(['status' => ['required', Rule::in(['confirmed', 'cancelled', 'completed'])]]);

        if ($data['status'] === 'cancelled' && $booking->status !== 'cancelled') {
            $booking->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            Mail::to($booking->email)->queue(new BookingConfirmation($booking->load('product'), cancelled: true));
        } else {
            $booking->update(['status' => $data['status']]);
        }
        ActivityLogger::log('booking_'.$data['status'], $booking, "Booking for {$booking->name} marked {$data['status']}");

        return response()->json(['data' => ['id' => $booking->id, 'status' => $booking->status]]);
    }
}
