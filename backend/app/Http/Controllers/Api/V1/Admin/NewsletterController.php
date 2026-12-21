<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Mail\NewsletterMail;
use App\Models\NewsletterCampaign;
use App\Models\NewsletterDelivery;
use App\Models\NewsletterSubscriber;
use App\Services\Newsletter\NewsletterSender;
use App\Support\ActivityLogger;
use App\Support\CsvExport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Newsletters: write, test, schedule or send; see who subscribed. */
class NewsletterController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $list = NewsletterCampaign::latest('id')->limit(100)->get();
        $sent = NewsletterDelivery::whereIn('newsletter_campaign_id', $list->pluck('id'))->selectRaw('newsletter_campaign_id as c, status, count(*) as total')->groupBy('c', 'status')->get()->groupBy('c');

        return response()->json([
            'data' => $list->map(fn (NewsletterCampaign $c) => $this->present($c, $sent[$c->id] ?? collect())),
            'subscribers' => [
                'subscribed' => NewsletterSubscriber::where('status', 'subscribed')->count(),
                'pending' => NewsletterSubscriber::where('status', 'pending')->count(),
                'new_this_month' => NewsletterSubscriber::where('status', 'subscribed')->where('confirmed_at', '>=', now()->startOfMonth())->count(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');

        return response()->json(['data' => $this->present(NewsletterCampaign::findOrFail($id), full: true)]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $c = NewsletterCampaign::create($this->validated($request) + ['status' => 'draft', 'created_by' => $request->user()->id]);

        return response()->json(['data' => $this->present($c, full: true)], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $c = $this->draft($id);
        $c->update($this->validated($request));

        return response()->json(['data' => $this->present($c, full: true)]);
    }

    public function destroy(int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $this->draft($id)->delete();

        return response()->json(null, 204);
    }

    /** Sends one copy to the signed-in person only. */
    public function test(Request $request, int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $email = $request->user()->email;
        try {
            Mail::to($email)->send(new NewsletterMail(NewsletterCampaign::findOrFail($id)));
        } catch (\Symfony\Component\Mailer\Exception\TransportExceptionInterface $e) {
            report($e);
            throw ValidationException::withMessages(['test' => 'The test email could not be sent. Please check the email settings.']);
        }

        return response()->json(['message' => "Test sent to {$email}."]);
    }

    /** Now, or at the chosen time. */
    public function send(Request $request, int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $c = $this->draft($id);
        $data = $request->validate(['scheduled_at' => ['nullable', 'date', 'after:now']]);
        if (NewsletterSubscriber::where('status', 'subscribed')->doesntExist()) {
            throw ValidationException::withMessages(['send' => 'Nobody has subscribed yet, so there is no one to send to.']);
        }
        if (! empty($data['scheduled_at'])) {
            $c->update(['status' => 'scheduled', 'scheduled_at' => \Illuminate\Support\Carbon::parse($data['scheduled_at'])->setTimezone(config('app.timezone'))]);
            ActivityLogger::log('newsletter_scheduled', $c, "Newsletter \"{$c->subject}\" scheduled for {$c->scheduled_at->format('j M Y, g:i a')}");
        } else {
            NewsletterSender::start($c);
            ActivityLogger::log('newsletter_sent', $c, "Newsletter \"{$c->subject}\" started");
        }

        return response()->json(['data' => $this->present($c->fresh(), full: true)]);
    }

    /** Stops a scheduled newsletter before it goes out. */
    public function unschedule(int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        if (NewsletterCampaign::whereKey($id)->where('status', 'scheduled')->update(['status' => 'draft', 'scheduled_at' => null]) === 0) {
            throw ValidationException::withMessages(['status' => 'This newsletter has already started.']);
        }

        return $this->show($id);
    }

    /* ---------------- Subscribers ---------------- */

    public function subscribers(Request $request): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        $f = $request->validate(['search' => ['nullable', 'string', 'max:100'], 'page' => ['nullable', 'integer', 'min:1']]);
        $page = NewsletterSubscriber::query()
            ->when($f['search'] ?? null, fn ($q, $s) => $q->where('email', 'like', '%'.addcslashes($s, '%_\\').'%'))
            ->latest('id')->paginate(50);

        return response()->json([
            'data' => collect($page->items())->map(fn (NewsletterSubscriber $s) => [
                'id' => $s->id, 'email' => $s->email, 'status' => $s->status, 'created_at' => $s->created_at->toIso8601String(), 'confirmed_at' => $s->confirmed_at?->toIso8601String(),
            ]),
            'meta' => ['page' => $page->currentPage(), 'pages' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function deleteSubscriber(int $id): JsonResponse
    {
        Gate::authorize('newsletter.manage');
        NewsletterSubscriber::findOrFail($id)->delete();
        ActivityLogger::log('newsletter_subscriber_deleted', null, 'Newsletter subscriber deleted');

        return response()->json(null, 204);
    }

    public function export(): StreamedResponse
    {
        Gate::authorize('newsletter.manage');
        ActivityLogger::log('newsletter_exported', null, 'Newsletter subscribers exported to CSV');

        return CsvExport::download('newsletter-subscribers', ['email', 'status', 'created_at', 'confirmed_at'], NewsletterSubscriber::where('status', 'subscribed'));
    }

    /* ---------------------------------------------------------------- */

    private function draft(int $id): NewsletterCampaign
    {
        $c = NewsletterCampaign::findOrFail($id);
        if ($c->status !== 'draft') {
            throw ValidationException::withMessages(['status' => 'This newsletter is already scheduled or sent, so it cannot be changed.']);
        }

        return $c;
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $d = $request->validate([
            'subject' => ['required', 'string', 'max:150'],
            'body' => ['required', 'string', 'max:100000'],
            'button_text' => ['nullable', 'string', 'max:60', 'required_with:button_url'],
            'button_url' => ['nullable', 'url:http,https', 'max:500', 'required_with:button_text'],
        ]);
        $d['subject'] = strip_tags($d['subject']);
        $d['body'] = clean($d['body'], 'cms');

        return $d;
    }

    /** @return array<string, mixed> */
    private function present(NewsletterCampaign $c, ?\Illuminate\Support\Collection $counts = null, bool $full = false): array
    {
        $counts ??= $c->deliveries()->selectRaw('status, count(*) as total')->groupBy('status')->get();
        $n = $counts->pluck('total', 'status');

        return [
            'id' => $c->id, 'subject' => $c->subject, 'status' => $c->status, 'scheduled_at' => $c->scheduled_at?->toIso8601String(), 'sent_at' => $c->sent_at?->toIso8601String(),
            'created_at' => $c->created_at->toIso8601String(), 'sent' => (int) ($n['sent'] ?? 0), 'waiting' => (int) ($n['waiting'] ?? 0), 'failed' => (int) ($n['failed'] ?? 0),
        ] + ($full ? ['body' => $c->body, 'button_text' => $c->button_text, 'button_url' => $c->button_url] : []);
    }
}
