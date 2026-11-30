<?php

namespace App\Services\Sales;

use App\Models\Booking;
use App\Models\SiteSetting;
use Carbon\CarbonImmutable;

/**
 * Free demo time slots, from the availability set in Admin → Settings → Demo booking:
 * working days, opening hours, slot length, minimum notice, how far ahead, and closed dates.
 */
final class BookingSlots
{
    /** @return array{enabled: bool, days: array<int,int>, start: string, end: string, slot: int, notice: int, ahead: int, blocked: array<int,string>} */
    public static function rules(): array
    {
        $s = SiteSetting::where('key', 'like', 'booking.%')->pluck('value', 'key');

        return [
            'enabled' => ($s['booking.enabled'] ?? false) === true,
            'days' => array_map('intval', (array) ($s['booking.days'] ?? [1, 2, 3, 4, 5])),
            'start' => (string) ($s['booking.start'] ?? '09:00'),
            'end' => (string) ($s['booking.end'] ?? '17:00'),
            'slot' => max(15, (int) ($s['booking.slot_minutes'] ?? 60)),
            'notice' => max(0, (int) ($s['booking.min_notice_hours'] ?? 24)),
            'ahead' => min(90, max(1, (int) ($s['booking.max_days_ahead'] ?? 30))),
            'blocked' => array_values(array_filter((array) ($s['booking.blocked_dates'] ?? []), 'is_string')),
        ];
    }

    /** @return array<int, array{date: string, slots: array<int, string>}> */
    public static function available(?string $type = 'demo'): array
    {
        $r = self::rules();
        $tz = config('app.timezone');
        $now = CarbonImmutable::now($tz);
        $earliest = $now->addHours($r['notice']);
        $lastDay = $now->startOfDay()->addDays($r['ahead']);

        $taken = Booking::query()
            ->where('status', 'confirmed')
            ->whereBetween('starts_at', [$now->startOfDay(), $lastDay->endOfDay()])
            ->get(['starts_at', 'duration_minutes'])
            ->map(fn (Booking $b) => [CarbonImmutable::parse($b->starts_at, $tz), CarbonImmutable::parse($b->starts_at, $tz)->addMinutes($b->duration_minutes)]);

        $days = [];
        for ($day = $now->startOfDay(); $day <= $lastDay; $day = $day->addDay()) {
            if (! in_array($day->dayOfWeekIso, $r['days'], true) || in_array($day->toDateString(), $r['blocked'], true)) {
                continue;
            }
            $open = $day->setTimeFromTimeString($r['start']);
            $close = $day->setTimeFromTimeString($r['end']);
            $slots = [];
            for ($t = $open; $t->addMinutes($r['slot']) <= $close; $t = $t->addMinutes($r['slot'])) {
                $end = $t->addMinutes($r['slot']);
                $clash = $taken->contains(fn ($b) => $t < $b[1] && $end > $b[0]);
                if ($t >= $earliest && ! $clash) {
                    $slots[] = $t->format('H:i');
                }
            }
            if ($slots) {
                $days[] = ['date' => $day->toDateString(), 'slots' => $slots];
            }
        }

        return $days;
    }

    public static function isFree(CarbonImmutable $start): bool
    {
        foreach (self::available() as $day) {
            if ($day['date'] === $start->toDateString()) {
                return in_array($start->format('H:i'), $day['slots'], true);
            }
        }

        return false;
    }
}
