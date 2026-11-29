<x-mail::message>
# {{ $label }}

A new submission was received on the DIO Solutions website.

<x-mail::table>
| | |
|:--|:--|
@foreach ($fields as $field => $value)
@if (filled($value))
| **{{ $field }}** | {{ str_replace(["\r", "\n", '|'], [' ', ' ', '/'], $value) }} |
@endif
@endforeach
</x-mail::table>

<x-mail::button :url="$adminUrl">
Open in admin panel
</x-mail::button>

You can reply to this email to answer the sender directly.
</x-mail::message>
