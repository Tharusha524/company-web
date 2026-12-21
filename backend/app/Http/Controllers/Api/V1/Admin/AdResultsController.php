<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Lead;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/** Which advertisements bring visitors, enquiries and sales. */
class AdResultsController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        Gate::authorize('analytics.view');
        $days = in_array((int) $request->query('days'), [7, 30, 90, 365], true) ? (int) $request->query('days') : 30;
        $from = CarbonImmutable::now(config('app.timezone'))->startOfDay()->subDays($days - 1);

        $rows = [];
        $key = fn ($r) => $r->source.'|'.$r->campaign;
        $visits = DB::table('analytics_campaigns')->where('date', '>=', $from->toDateString())
            ->selectRaw('source, campaign, SUM(visits) as visits')->groupBy('source', 'campaign')->get();
        foreach ($visits as $r) {
            $rows[$key($r)] = ['source' => $r->source, 'campaign' => $r->campaign, 'visits' => (int) $r->visits, 'leads' => 0, 'won' => 0, 'value' => 0.0];
        }
        // Customers who first wrote in this period, and what happened with them since.
        $leads = Lead::whereNotNull('ad_source')->where('created_at', '>=', $from)
            ->selectRaw("ad_source as source, COALESCE(ad_campaign, '') as campaign, COUNT(*) as leads, SUM(CASE WHEN stage = 'won' THEN 1 ELSE 0 END) as won, SUM(CASE WHEN stage = 'won' THEN COALESCE(value, 0) ELSE 0 END) as value")
            ->groupBy('ad_source', 'campaign')->toBase()->get();
        foreach ($leads as $r) {
            $rows[$key($r)] = ['leads' => (int) $r->leads, 'won' => (int) $r->won, 'value' => (float) $r->value]
                + ($rows[$key($r)] ?? ['source' => $r->source, 'campaign' => $r->campaign, 'visits' => 0]);
        }
        usort($rows, fn ($a, $b) => [$b['won'], $b['leads'], $b['visits']] <=> [$a['won'], $a['leads'], $a['visits']]);

        return response()->json(['data' => [
            'days' => $days,
            'rows' => $rows,
            'totals' => ['visits' => array_sum(array_column($rows, 'visits')), 'leads' => array_sum(array_column($rows, 'leads')), 'won' => array_sum(array_column($rows, 'won')), 'value' => array_sum(array_column($rows, 'value'))],
            'site_url' => rtrim((string) config('app.frontend_url'), '/'),
        ]]);
    }
}
