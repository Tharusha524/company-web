<x-mail::message>
<div>{!! $html !!}</div>

@if ($campaign->button_text && $campaign->button_url)
<x-mail::button :url="$campaign->button_url">
{{ $campaign->button_text }}
</x-mail::button>
@endif

DIO Solutions — Digitalize Your Industry Operations

<x-slot:subcopy>
<x-mail::subcopy>
You receive this email because you signed up for news on our website.
@if ($unsubscribeUrl)
[Unsubscribe]({{ $unsubscribeUrl }})
@else
(This is a test. Real emails have an unsubscribe link here.)
@endif
</x-mail::subcopy>
</x-slot:subcopy>
</x-mail::message>
