<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactEnquiry;
use App\Models\QuoteRequest;
use App\Services\Reports\MonthlyReport;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

/** Website visitor statistics for the admin "Statistics" page. */
class AnalyticsController extends Controller
{
    /** Emails last month's report to the person who asks for it. */
    public function emailReport(Request $request): JsonResponse
    {
        Gate::authorize('analytics.view');
        $month = CarbonImmutable::now(config('app.timezone'))->startOfMonth()->subMonthNoOverflow();
        try {
            MonthlyReport::send($month, [$request->user()->email]);
        } catch (TransportExceptionInterface $e) {
            report($e);
            throw ValidationException::withMessages(['report' => 'The email could not be sent. Please check the email settings.']);
        }

        return response()->json(['message' => "The report for {$month->format('F Y')} was sent to {$request->user()->email}."]);
    }

    public function __invoke(Request $request): JsonResponse
    {
        Gate::authorize('analytics.view');

        $days = in_array((int) $request->query('days'), [7, 30, 90], true) ? (int) $request->query('days') : 30;
        $to = CarbonImmutable::now(config('app.timezone'))->startOfDay();
        $from = $to->subDays($days - 1);
        $range = [$from->toDateString(), $to->toDateString()];

        $daily = DB::table('analytics_daily')->whereBetween('date', $range)->get()->keyBy(fn ($r) => (string) $r->date);
        $series = [];
        for ($d = $from; $d <= $to; $d = $d->addDay()) {
            $row = $daily[$d->toDateString()] ?? null;
            $series[] = ['date' => $d->toDateString(), 'visitors' => (int) ($row->visitors ?? 0), 'views' => (int) ($row->views ?? 0)];
        }

        $views = (int) $daily->sum('views');
        $visitors = (int) $daily->sum('visitors');
        $mobile = (int) $daily->sum('mobile_views');

        // Leads in the same period (spam excluded) — used for the conversion rate.
        $createdBetween = [$from->startOfDay(), $to->endOfDay()];
        $enquiries = ContactEnquiry::where('is_spam', false)->whereBetween('created_at', $createdBetween)->count();
        $quotes = QuoteRequest::where('is_spam', false)->whereBetween('created_at', $createdBetween)->count();

        $top = fn (string $table, string $column) => DB::table($table)
            ->whereBetween('date', $range)
            ->select($column, DB::raw('SUM(views) as views'))
            ->groupBy($column)
            ->orderByDesc('views')
            ->limit(10)
            ->get()
            ->map(fn ($r) => ['name' => $r->{$column}, 'views' => (int) $r->views]);

        return response()->json(['data' => [
            'days' => $days,
            'totals' => [
                'visitors' => $visitors,
                'views' => $views,
                'leads' => $enquiries + $quotes,
                // Only meaningful when leads came from counted visitors (not before counting started).
                'conversion' => $visitors > 0 && $enquiries + $quotes <= $visitors ? round(($enquiries + $quotes) / $visitors * 100, 1) : null,
                'mobile_share' => $views > 0 ? round($mobile / $views * 100) : 0,
            ],
            'series' => $series,
            'pages' => $top('analytics_pages', 'path'),
            'sources' => $top('analytics_sources', 'source'),
        ]]);
    }
}
