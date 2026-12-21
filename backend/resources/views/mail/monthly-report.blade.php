<x-mail::message>
# Website report: {{ $r['month'] }}

<x-mail::table>
| | {{ $r['month'] }} | {{ $r['previous_month'] }} |
|:--|--:|--:|
@foreach ($rows as $row)
| {{ $row['label'] }} | **{{ $row['now'] }}** | {{ $row['before'] }} |
@endforeach
</x-mail::table>

@if ($r['ads'])
## Customers from advertising

@foreach ($r['ads'] as $ad)
- {{ ucfirst($ad['source']) }}: {{ $ad['leads'] }}
@endforeach

@endif
@if ($r['pages'])
## Most viewed pages

@foreach ($r['pages'] as $p)
- {{ $p['path'] === '/' ? 'Home page' : $p['path'] }}: {{ number_format($p['views']) }} views
@endforeach

@endif
@if ($r['waiting']['follow_ups'] || $r['waiting']['tickets'])
## Waiting now

@if ($r['waiting']['follow_ups'])
- {{ $r['waiting']['follow_ups'] }} {{ $r['waiting']['follow_ups'] === 1 ? 'customer' : 'customers' }} to follow up
@endif
@if ($r['waiting']['tickets'])
- {{ $r['waiting']['tickets'] }} support {{ $r['waiting']['tickets'] === 1 ? 'request' : 'requests' }} waiting for a reply
@endif

@endif
<x-mail::button :url="$url">
See all statistics
</x-mail::button>
</x-mail::message>
