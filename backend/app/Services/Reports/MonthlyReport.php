<?php

namespace App\Services\Reports;

use App\Mail\MonthlyReportMail;
use App\Models\Booking;
use App\Models\ContactEnquiry;
use App\Models\Lead;
use App\Models\NewsletterSubscriber;
use App\Models\QuoteRequest;
use App\Models\SiteSetting;
use App\Models\Ticket;
use App\Models\WhatsAppConversation;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/** One month of results for management: visitors, enquiries, demos, sales and support. */
final class MonthlyReport
{
    /** @return array<string, mixed> */
    public static function build(CarbonImmutable $month): array
    {
        $now = self::numbers($month);
        $before = self::numbers($month->subMonthNoOverflow());
        $range = [$month->toDateString(), $month->endOfMonth()->toDateString()];

        return [
            'month' => $month->format('F Y'),
            'previous_month' => $month->subMonthNoOverflow()->format('F'),
            'now' => $now,
            'before' => $before,
            'pages' => DB::table('analytics_pages')->whereBetween('date', $range)->select('path', DB::raw('SUM(views) as views'))
                ->groupBy('path')->orderByDesc('views')->limit(5)->get()->map(fn ($r) => ['path' => $r->path, 'views' => (int) $r->views])->all(),
            'ads' => Lead::whereNotNull('ad_source')->whereBetween('created_at', self::range($month))
                ->selectRaw('ad_source, count(*) as total')->groupBy('ad_source')->orderByDesc('total')->limit(5)->get()
                ->map(fn ($r) => ['source' => $r->ad_source, 'leads' => (int) $r->total])->all(),
            'waiting' => [
                'follow_ups' => Lead::whereIn('stage', Lead::OPEN_STAGES)->whereDate('follow_up_at', '<=', today())->count(),
                'tickets' => Ticket::where('status', 'open')->count(),
            ],
        ];
    }

    /** @return array<int, string> */
    public static function recipients(): array
    {
        $s = SiteSetting::whereIn('key', ['reports.recipients', 'notifications.enquiry_recipients'])->get()->keyBy('key');

        return array_values(array_filter((array) (($s['reports.recipients'] ?? null)?->value ?: ($s['notifications.enquiry_recipients'] ?? null)?->value ?: [])));
    }

    public static function send(CarbonImmutable $month, array $to): void
    {
        Mail::to($to)->send(new MonthlyReportMail(self::build($month)));
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private static function range(CarbonImmutable $month): array
    {
        return [$month->startOfMonth(), $month->endOfMonth()];
    }

    /** @return array<string, int|float|null> */
    private static function numbers(CarbonImmutable $month): array
    {
        $range = self::range($month);
        $days = DB::table('analytics_daily')->whereBetween('date', [$range[0]->toDateString(), $range[1]->toDateString()]);
        // A deal counts in the month its stage last changed to "won".
        $won = Lead::where('stage', 'won')->whereBetween('won_at', $range);
        $rating = Ticket::whereNotNull('rating')->whereBetween('rated_at', $range)->avg('rating');

        return [
            'visitors' => (int) (clone $days)->sum('visitors'),
            'views' => (int) (clone $days)->sum('views'),
            'enquiries' => ContactEnquiry::where('is_spam', false)->whereBetween('created_at', $range)->count()
                + QuoteRequest::where('is_spam', false)->whereBetween('created_at', $range)->count(),
            'whatsapp' => WhatsAppConversation::whereBetween('created_at', $range)->count(),
            'demos' => Booking::where('type', 'demo')->where('status', '!=', 'cancelled')->whereBetween('created_at', $range)->count(),
            'new_leads' => Lead::whereBetween('created_at', $range)->count(),
            'won' => (clone $won)->count(),
            'won_value' => (float) (clone $won)->sum('value'),
            'tickets_closed' => Ticket::whereBetween('closed_at', $range)->count(),
            'rating' => $rating !== null ? round((float) $rating, 1) : null,
            'subscribers' => NewsletterSubscriber::where('status', 'subscribed')->whereBetween('confirmed_at', $range)->count(),
        ];
    }
}
