<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Services\Analytics\AdSource;
use App\Services\Analytics\Tracker;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Receives one anonymous page view from the website (sent with navigator.sendBeacon). */
class TrackController extends Controller
{
    public function __invoke(Request $request): Response
    {
        // sendBeacon posts text/plain, so read the JSON body ourselves.
        $data = json_decode($request->getContent(), true);
        $path = is_array($data) && is_string($data['path'] ?? null) ? $data['path'] : null;
        $referrer = is_array($data) && is_string($data['referrer'] ?? null) ? mb_substr($data['referrer'], 0, 500) : null;

        $valid = $path !== null
            && strlen($path) <= 191
            && preg_match('#^/[A-Za-z0-9\-_/.]*$#', $path) === 1
            && ! str_starts_with($path, '/admin');

        if ($valid
            && SiteSetting::where('key', 'analytics.enabled')->value('value') !== false
            && $request->header('DNT') !== '1'
            && ! Tracker::isBot($request->userAgent())) {
            Tracker::record(rtrim($path, '/') ?: '/', $referrer, $request->ip(), $request->userAgent(), $request->getHost());
            // Sent only with the first page of a visit that started from a tracked (advertising) link.
            if ($ad = AdSource::parse($data['campaign'] ?? null)) {
                Tracker::recordCampaign($ad);
            }
        }

        // Always the same answer, so nothing can be learned from it.
        return response()->noContent();
    }
}
