<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\BookingFormRequest;
use App\Http\Requests\Public\BrochureFormRequest;
use App\Jobs\SendSmsAlert;
use App\Mail\BookingConfirmation;
use App\Mail\BookingStaffNotice;
use App\Models\Booking;
use App\Models\BrochureRequest;
use App\Models\Plan;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Services\Sales\BookingSlots;
use App\Services\Sales\LeadService;
use App\Services\Submissions\SpamGuard;
use App\Support\ContentCache;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Public sales features: demo booking calendar, brochure downloads and pricing plans. */
class SalesController extends Controller
{
    /* ---------------- Demo booking ---------------- */

    public function slots(): JsonResponse
    {
        $rules = BookingSlots::rules();

        return response()->json(['data' => [
            'enabled' => $rules['enabled'],
            'slot_minutes' => $rules['slot'],
            'days' => $rules['enabled'] ? BookingSlots::available() : [],
        ]])->header('Cache-Control', 'no-store');
    }

    public function book(BookingFormRequest $request): JsonResponse
    {
        $rules = BookingSlots::rules();
        abort_unless($rules['enabled'], 404);

        $data = $request->validated();
        $spam = SpamGuard::evaluate($request, [$data['notes'] ?? null, $data['company'] ?? null]);
        $start = CarbonImmutable::createFromFormat('Y-m-d H:i', "{$data['date']} {$data['time']}", config('app.timezone'));
        $productId = isset($data['product']) ? Product::published()->where('slug', $data['product'])->value('id') : null;

        if ($spam['is_spam']) {
            // Same answer as a real booking, but nothing is reserved.
            return response()->json(['message' => 'Your demo is booked.', 'data' => ['starts_at' => $start->toIso8601String(), 'token' => Str::random(40)]], 201);
        }

        // One booking at a time, so two people can never take the same slot.
        $booking = Cache::lock('booking-calendar', 10)->block(5, function () use ($data, $start, $productId, $rules, $request) {
            if (! BookingSlots::isFree($start)) {
                throw ValidationException::withMessages(['time' => 'Sorry, that time was just taken. Please choose another time.']);
            }

            return DB::transaction(fn () => Booking::create([
                'type' => 'demo',
                'product_id' => $productId,
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'],
                'company' => $data['company'] ?? null,
                'starts_at' => $start,
                'duration_minutes' => $rules['slot'],
                'mode' => $data['mode'],
                'notes' => isset($data['notes']) ? strip_tags($data['notes']) : null,
                'status' => 'confirmed',
                'token' => Str::random(40),
                'consent_at' => now(),
                'ip_address' => $request->ip(),
                'user_agent' => substr((string) $request->userAgent(), 0, 500),
            ]));
        });

        $lead = LeadService::attach($booking, 'booking', $productId);
        if (in_array($lead->stage, ['new', 'contacted'], true)) {
            $lead->update(['stage' => 'demo']);
        }
        $this->notify($booking);

        return response()->json([
            'message' => 'Your demo is booked.',
            'data' => ['starts_at' => $booking->starts_at->toIso8601String(), 'token' => $booking->token],
        ], 201);
    }

    public function showBooking(string $token): JsonResponse
    {
        $booking = $this->findBooking($token);

        return response()->json(['data' => $this->presentBooking($booking)])->header('Cache-Control', 'no-store');
    }

    public function cancelBooking(string $token): JsonResponse
    {
        $booking = $this->findBooking($token);
        if ($booking->status === 'confirmed' && $booking->starts_at->isFuture()) {
            $booking->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            $this->notify($booking, cancelled: true);
        }

        return response()->json(['data' => $this->presentBooking($booking->fresh())]);
    }

    /* ---------------- Brochures ---------------- */

    public function brochure(BrochureFormRequest $request, string $slug): JsonResponse
    {
        $product = Product::published()->where('slug', $slug)->with('brochure')->firstOrFail();
        abort_unless($product->brochure, 404);

        $data = $request->validated();
        $spam = SpamGuard::evaluate($request, [$data['company'] ?? null]);

        $lead = BrochureRequest::create([
            'product_id' => $product->id,
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'company' => $data['company'] ?? null,
            'is_spam' => $spam['is_spam'],
            'spam_score' => $spam['score'],
            'consent_at' => now(),
            'privacy_policy_version' => (string) (SiteSetting::where('key', 'privacy.policy_version')->value('value') ?? '1.0'),
            'ip_address' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 500),
        ]);
        if (! $spam['is_spam']) {
            LeadService::attach($lead, 'brochure', $product->id);
        }

        $media = $product->brochure;

        return response()->json(['data' => [
            'url' => Storage::disk($media->disk)->url($media->path()),
            'name' => Str::slug((string) $product->name).'-brochure.pdf',
        ]], 201);
    }

    /* ---------------- Pricing ---------------- */

    public function plans(Request $request): JsonResponse
    {
        $data = ContentCache::remember($request, function () {
            $products = Product::published()->ordered()->with('plans')->get()->filter(fn (Product $p) => $p->plans->isNotEmpty());

            return ['data' => $products->map(fn (Product $p) => [
                'product' => ['name' => $p->name, 'slug' => $p->slug, 'icon' => $p->icon, 'tagline' => $p->tagline],
                'plans' => $p->plans->map(fn (Plan $plan) => [
                    'id' => $plan->id,
                    'name' => $plan->name,
                    'price' => $plan->price_label,
                    'period' => $plan->period,
                    'description' => $plan->description,
                    'features' => array_values(array_filter(array_map('trim', preg_split('/\R/', (string) $plan->features) ?: []))),
                    'is_highlighted' => $plan->is_highlighted,
                ])->values(),
            ])->values()];
        });

        return response()->json($data)->header('Cache-Control', 'public, max-age=60');
    }

    /* ---------------------------------------------------------------- */

    private function findBooking(string $token): Booking
    {
        abort_unless(preg_match('/^[A-Za-z0-9]{40}$/', $token) === 1, 404);

        return Booking::where('token', $token)->with('product')->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function presentBooking(Booking $b): array
    {
        return [
            'type' => $b->type,
            'name' => $b->name,
            'starts_at' => $b->starts_at->toIso8601String(),
            'duration_minutes' => $b->duration_minutes,
            'mode' => $b->mode,
            'status' => $b->status,
            'product' => $b->product?->name,
            'can_cancel' => $b->status === 'confirmed' && $b->starts_at->isFuture(),
        ];
    }

    private function notify(Booking $booking, bool $cancelled = false): void
    {
        try {
            $booking->loadMissing('product');
            Mail::to($booking->email)->queue((new BookingConfirmation($booking, $cancelled))->afterCommit());
            $staff = array_filter((array) SiteSetting::where('key', 'notifications.enquiry_recipients')->value('value'));
            if ($staff) {
                Mail::to($staff)->queue((new BookingStaffNotice($booking, $cancelled))->afterCommit());
            }
            if (! $cancelled) {
                SendSmsAlert::forLead('demo booking ('.$booking->starts_at->format('D j M g:i a').')', $booking->name, $booking->phone);
            }
        } catch (\Throwable $e) {
            report($e); // The booking is saved; a mail problem must not become an error for the visitor.
        }
    }
}
