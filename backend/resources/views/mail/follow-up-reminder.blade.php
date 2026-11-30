<x-mail::message>
# Customers to follow up today

@foreach ($leads as $lead)
- **{{ $lead->name }}**@if ($lead->company) ({{ $lead->company }})@endif — {{ ucfirst($lead->stage) }}@if ($lead->product), {{ $lead->product->name }}@endif<br>
  {{ $lead->phone ?: $lead->email }}@if ($lead->follow_up_at && $lead->follow_up_at->isPast() && ! $lead->follow_up_at->isToday()) · overdue since {{ $lead->follow_up_at->format('j M') }}@endif

@endforeach

<x-mail::button :url="$url">
Open the sales pipeline
</x-mail::button>
</x-mail::message>
