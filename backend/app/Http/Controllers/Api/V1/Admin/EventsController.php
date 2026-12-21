<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Mail\WebinarNotice;
use App\Models\Webinar;
use App\Support\ActivityLogger;
use App\Support\CsvExport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Online workshops: details, registrations, and emails to registered people when something changes. */
class EventsController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('events.manage');

        return response()->json(['data' => Webinar::withCount('registrations')->orderByDesc('starts_at')->limit(200)->get()->map(fn (Webinar $w) => $this->present($w))]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('events.manage');
        $w = Webinar::withCount('registrations')->findOrFail($id);

        return response()->json(['data' => $this->present($w) + [
            'registrations' => $w->registrations()->orderBy('id')->limit(1000)->get()->map(fn ($r) => [
                'id' => $r->id, 'name' => $r->name, 'email' => $r->email, 'phone' => $r->phone, 'company' => $r->company, 'lead_id' => $r->lead_id, 'created_at' => $r->created_at->toIso8601String(),
            ]),
        ]]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('events.manage');
        $data = $this->validated($request);
        $w = Webinar::create($data + ['slug' => $this->slug($data['title'], $data['starts_at'])]);
        ActivityLogger::log('event_created', $w, "Workshop \"{$w->title}\" created");

        return $this->show($w->id)->setStatusCode(201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('events.manage');
        $w = Webinar::findOrFail($id);
        $before = $w->replicate();
        $w->fill($this->validated($request));
        $moved = $w->isDirty('starts_at');
        $newLink = $w->isDirty('join_url') && $w->join_url;
        $w->save();
        ActivityLogger::log('event_updated', $w, "Workshop \"{$w->title}\" updated");

        $kind = match (true) {
            $before->status === 'published' && $before->endsAt()->isFuture() && $w->status === 'cancelled' => 'cancelled',
            $w->status === 'published' && $w->endsAt()->isFuture() && ($moved || $newLink) => 'changed',
            default => null,
        };
        if ($moved) {
            $w->registrations()->update(['day_reminder_at' => null, 'hour_reminder_at' => null]);
        }
        if ($kind) {
            $w->registrations()->each(fn ($r) => Mail::to($r->email)->queue(new WebinarNotice($w, $r, $kind)));
        }

        return $this->show($id);
    }

    public function destroy(int $id): JsonResponse
    {
        Gate::authorize('events.manage');
        $w = Webinar::withCount('registrations')->findOrFail($id);
        if ($w->registrations_count > 0) {
            throw ValidationException::withMessages(['event' => 'People have registered, so this workshop cannot be deleted. Cancel it instead and they will get an email.']);
        }
        $w->delete();
        ActivityLogger::log('event_deleted', null, "Workshop \"{$w->title}\" deleted");

        return response()->json(null, 204);
    }

    public function export(int $id): StreamedResponse
    {
        Gate::authorize('events.manage');
        $w = Webinar::findOrFail($id);
        ActivityLogger::log('event_exported', $w, "Registrations for \"{$w->title}\" exported to CSV");

        return CsvExport::download($w->slug, ['name', 'email', 'phone', 'company', 'created_at'], $w->registrations()->getQuery());
    }

    private function slug(string $title, string $date): string
    {
        $base = (Str::slug(Str::limit($title, 120, '')) ?: 'workshop').'-'.substr($date, 0, 10);
        $slug = $base;
        for ($i = 2; Webinar::where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $d = $request->validate([
            'title' => ['required', 'string', 'max:191'],
            'language' => ['required', Rule::in(['en', 'si', 'ta'])],
            'summary' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string', 'max:50000'],
            'speaker' => ['nullable', 'string', 'max:150'],
            'starts_at' => ['required', 'date_format:Y-m-d\TH:i'],
            'duration_minutes' => ['required', 'integer', 'min:10', 'max:600'],
            'capacity' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'join_url' => ['nullable', 'url:https', 'max:500'],
            'recording_url' => ['nullable', 'url:https', 'max:500'],
            'status' => ['required', Rule::in(['draft', 'published', 'cancelled'])],
        ]);
        foreach (['title', 'summary', 'speaker'] as $k) {
            $d[$k] = isset($d[$k]) ? strip_tags($d[$k]) : null;
        }
        $d['description'] = isset($d['description']) ? clean($d['description'], 'cms') : null;
        $d['starts_at'] = Carbon::createFromFormat('Y-m-d\TH:i', $d['starts_at'], config('app.timezone'))->startOfMinute()->format('Y-m-d H:i:s');

        return $d;
    }

    /** @return array<string, mixed> */
    private function present(Webinar $w): array
    {
        return [
            'id' => $w->id, 'title' => $w->title, 'slug' => $w->slug, 'language' => $w->language, 'summary' => $w->summary, 'description' => $w->description,
            'speaker' => $w->speaker, 'starts_at' => $w->starts_at->format('Y-m-d\TH:i'), 'duration_minutes' => $w->duration_minutes, 'capacity' => $w->capacity,
            'join_url' => $w->join_url, 'recording_url' => $w->recording_url, 'status' => $w->status, 'is_past' => $w->endsAt()->isPast(), 'registrations_count' => $w->registrations_count,
        ];
    }
}
