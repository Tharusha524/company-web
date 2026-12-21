<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\InviteFormRequest;
use App\Http\Requests\Public\NewsletterFormRequest;
use App\Http\Requests\Public\ReferralFormRequest;
use App\Mail\PortalNotice;
use App\Models\Customer;
use App\Models\NewsletterSubscriber;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Services\Reviews\GoogleReviews;
use App\Services\Sales\ReferralService;
use App\Services\Submissions\SpamGuard;
use App\Support\ContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/** Public pages that help DIO grow: calculators, recommendations, newsletter and Google rating. */
class GrowthController extends Controller
{
    /* ---------------- Calculators ---------------- */

    /** Only calculators that staff switched on. */
    public function calculators(Request $request): JsonResponse
    {
        $data = ContentCache::remember($request, function () {
            $s = SiteSetting::whereIn('key', ['calculator.price', 'calculator.savings'])->get()->keyBy('key');
            $products = Product::published()->get()->keyBy('slug');
            $name = fn (?string $slug) => ($p = $products[$slug] ?? null) ? ['slug' => $p->slug, 'name' => $p->name, 'icon' => $p->icon] : null;

            $price = ($s['calculator.price'] ?? null)?->value ?? [];
            $items = collect($price['items'] ?? [])->map(fn ($i) => ['product' => $name($i['product'] ?? null)] + $i)
                ->filter(fn ($i) => $i['product'] !== null)->values();
            $savings = ($s['calculator.savings'] ?? null)?->value ?? [];
            $tasks = collect($savings['items'] ?? [])->map(fn ($i) => ['product' => $name($i['product'] ?? null)] + $i)->values();

            return ['data' => [
                'price' => ($price['enabled'] ?? false) === true && $items->isNotEmpty() ? ['range_percent' => (int) ($price['range_percent'] ?? 0), 'items' => $items] : null,
                'savings' => ($savings['enabled'] ?? false) === true && $tasks->isNotEmpty() ? ['hourly_cost' => (float) ($savings['hourly_cost'] ?? 0), 'items' => $tasks] : null,
            ]];
        });

        return response()->json($data)->header('Cache-Control', 'public, max-age=60');
    }

    public function googleReviews(): JsonResponse
    {
        return response()->json(['data' => GoogleReviews::get()])->header('Cache-Control', 'public, max-age=300');
    }

    /* ---------------- Recommend a friend ---------------- */

    public function refer(ReferralFormRequest $request): JsonResponse
    {
        abort_unless(ReferralService::enabled(), 404);
        $d = $request->validated();
        $spam = SpamGuard::evaluate($request, [$d['message'] ?? null, $d['friend_company'] ?? null]);
        ReferralService::create([
            'referrer_name' => $d['name'], 'referrer_email' => $d['email'], 'referrer_phone' => $d['phone'] ?? null,
            // A portal customer using the public page still gets the credit.
            'customer_id' => Customer::where('email', $d['email'])->value('id'),
            'name' => $d['friend_name'], 'email' => isset($d['friend_email']) ? mb_strtolower($d['friend_email']) : null,
            'phone' => $d['friend_phone'], 'company' => $d['friend_company'] ?? null, 'message' => $d['message'] ?? null,
        ], $d['product'] ?? null, $spam['is_spam']);

        return response()->json(['message' => 'Thank you. We will contact your friend soon.'], 201);
    }

    public function showInvite(string $code): JsonResponse
    {
        return response()->json(['data' => ['company' => $this->inviter($code)->company]])->header('Cache-Control', 'no-store');
    }

    public function acceptInvite(InviteFormRequest $request, string $code): JsonResponse
    {
        $customer = $this->inviter($code);
        $d = $request->validated();
        $spam = SpamGuard::evaluate($request, [$d['message'] ?? null, $d['company'] ?? null]);
        ReferralService::create([
            'customer_id' => $customer->id, 'referrer_name' => "{$customer->name} ({$customer->company})",
            'referrer_email' => $customer->email, 'referrer_phone' => $customer->phone,
            'name' => $d['name'], 'email' => $d['email'], 'phone' => $d['phone'], 'company' => $d['company'] ?? null, 'message' => $d['message'] ?? null,
        ], $d['product'] ?? null, $spam['is_spam']);

        return response()->json(['message' => 'Thank you. Our team will contact you soon.'], 201);
    }

    private function inviter(string $code): Customer
    {
        abort_unless(ReferralService::enabled() && preg_match('/^[a-z0-9]{8}$/', $code) === 1, 404);

        return Customer::where('referral_code', $code)->where('is_active', true)->firstOrFail();
    }

    /* ---------------- Newsletter ---------------- */

    /** Same answer in every case, so nobody can find out who is subscribed. */
    public function subscribe(NewsletterFormRequest $request): JsonResponse
    {
        abort_unless(SiteSetting::where('key', 'newsletter.enabled')->first()?->value === true, 404);
        $email = $request->validated('email');
        $answer = response()->json(['message' => 'Please check your email and click the link to finish.'], 201);
        if (SpamGuard::evaluate($request, [])['is_spam']) {
            return $answer;
        }

        $person = NewsletterSubscriber::firstOrCreate(['email' => $email], ['token' => Str::random(40), 'status' => 'pending', 'ip_address' => $request->ip()]);
        if ($person->status === 'subscribed' || $person->confirmation_sent_at?->gt(now()->subMinutes(10))) {
            return $answer;
        }
        $person->update(['status' => 'pending', 'token' => Str::random(40), 'confirmation_sent_at' => now(), 'ip_address' => $request->ip()]);

        try {
            Mail::to($email)->queue(new PortalNotice(
                'Please confirm your email', 'One more step',
                ['You asked to receive news and tips from DIO Solutions. Please click the button to confirm.', 'If this was not you, ignore this email. You will not receive anything else.'],
                'Yes, send me the newsletter', $person->link('confirm'),
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return $answer;
    }

    public function confirmNewsletter(string $token): JsonResponse
    {
        $person = $this->subscriber($token);
        if ($person->status === 'pending') {
            $person->update(['status' => 'subscribed', 'confirmed_at' => now(), 'unsubscribed_at' => null]);
        }

        return response()->json(['data' => ['status' => $person->status]]);
    }

    /** Used by the website page and by the "Unsubscribe" button inside Gmail/Outlook. */
    public function unsubscribe(string $token): JsonResponse
    {
        $person = $this->subscriber($token);
        if ($person->status !== 'unsubscribed') {
            $person->update(['status' => 'unsubscribed', 'unsubscribed_at' => now()]);
        }

        return response()->json(['data' => ['status' => 'unsubscribed']]);
    }

    private function subscriber(string $token): NewsletterSubscriber
    {
        abort_unless(preg_match('/^[A-Za-z0-9]{40}$/', $token) === 1, 404);

        return NewsletterSubscriber::where('token', $token)->firstOrFail();
    }
}
