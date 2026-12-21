<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\WebinarFormRequest;
use App\Mail\WebinarNotice;
use App\Models\Webinar;
use App\Services\Sales\LeadService;
use App\Services\Sales\SalesAlert;
use App\Services\Submissions\SpamGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

/** Free online workshops: list, details and registration. The meeting link is only ever sent by email. */
class EventsController extends Controller
{
    public function index(): JsonResponse
    {
        $all = Webinar::published()->orderBy('starts_at')->get();

        return response()->json(['data' => [
            'upcoming' => $all->filter(fn (Webinar $w) => $w->endsAt()->isFuture())->map(fn ($w) => $this->present($w))->values(),
            // Old workshops stay only when people can watch them.
            'past' => $all->filter(fn (Webinar $w) => $w->endsAt()->isPast() && $w->recording_url)->sortByDesc('starts_at')->take(12)->map(fn ($w) => $this->present($w))->values(),
        ]])->header('Cache-Control', 'no-store');
    }

    public function show(string $slug): JsonResponse
    {
        $w = Webinar::whereIn('status', ['published', 'cancelled'])->where('slug', $slug)->firstOrFail();

        return response()->json(['data' => $this->present($w) + [
            'description' => $w->description ? clean($w->description, 'cms') : null,
        ]])->header('Cache-Control', 'no-store');
    }

    public function register(WebinarFormRequest $request, string $slug): JsonResponse
    {
        $webinar = Webinar::published()->where('slug', $slug)->firstOrFail();
        if ($webinar->endsAt()->isPast()) {
            throw ValidationException::withMessages(['event' => 'Sorry, this workshop has already finished.']);
        }
        $d = $request->validated();
        $answer = response()->json(['message' => 'You are registered. Please check your email.'], 201);
        if (SpamGuard::evaluate($request, [$d['company'] ?? null])['is_spam']) {
            return $answer;
        }

        // One registration at a time, so the last seat is never given twice.
        $person = Cache::lock("webinar-{$webinar->id}", 10)->block(5, function () use ($webinar, $d, $request) {
            if ($existing = $webinar->registrations()->where('email', $d['email'])->first()) {
                return $existing;
            }
            if ($webinar->seatsLeft() === 0) {
                throw ValidationException::withMessages(['event' => 'Sorry, this workshop is full.']);
            }

            return $webinar->registrations()->create([
                'name' => $d['name'], 'email' => $d['email'], 'phone' => $d['phone'] ?? null,
                'company' => isset($d['company']) ? strip_tags($d['company']) : null, 'consent_at' => now(), 'ip_address' => $request->ip(),
            ]);
        });

        if ($person->wasRecentlyCreated) {
            LeadService::attach($person, 'webinar');
            SalesAlert::send("New workshop registration: {$person->name}", 'Someone registered for a workshop',
                ["**{$person->name}**".($person->company ? " ({$person->company})" : '').' — '.($person->phone ?: $person->email), "Workshop: {$webinar->title}"],
                'See registrations', "/admin/events/{$webinar->id}");
        }
        try {
            Mail::to($person->email)->queue(new WebinarNotice($webinar, $person, 'registered'));
        } catch (\Throwable $e) {
            report($e);
        }

        return $answer;
    }

    /** @return array<string, mixed> */
    private function present(Webinar $w): array
    {
        $past = $w->endsAt()->isPast();

        return [
            'title' => $w->title, 'slug' => $w->slug, 'summary' => $w->summary, 'speaker' => $w->speaker, 'language' => $w->language,
            'starts_at' => $w->starts_at->toIso8601String(), 'duration_minutes' => $w->duration_minutes, 'seats_left' => $w->seatsLeft(),
            'state' => match (true) {
                $w->status === 'cancelled' => 'cancelled',
                $past => 'past',
                $w->seatsLeft() === 0 => 'full',
                default => 'open',
            },
            'recording_url' => $past ? $w->recording_url : null,
        ];
    }
}
