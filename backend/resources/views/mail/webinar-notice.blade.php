<x-mail::message>
# {{ ['registered' => 'You are registered', 'tomorrow' => 'See you tomorrow', 'soon' => 'We start in about one hour', 'changed' => 'The details have changed', 'cancelled' => 'This workshop is cancelled'][$kind] }}

**{{ $webinar->title }}**

@if ($kind === 'cancelled')
We are sorry, this online workshop will not take place. Please see our website for other dates.
@else
{{ $webinar->starts_at->format('l, j F Y, g:i a') }} (Sri Lanka time), {{ $webinar->duration_minutes }} minutes, online.

@if ($webinar->join_url)
<x-mail::button :url="$webinar->join_url">
Join the workshop
</x-mail::button>

The button opens the meeting. Please keep this link for yourself.
@else
We will email you the link to join before the workshop starts.
@endif
@endif

[See the workshop page]({{ $pageUrl }})

Kind regards,<br>
DIO Solutions — Digitalize Your Industry Operations
</x-mail::message>
