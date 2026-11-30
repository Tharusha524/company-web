<x-mail::message>
# {{ $heading }}

@foreach ($lines as $line)
{{ $line }}

@endforeach
@if ($buttonText && $buttonUrl)
<x-mail::button :url="$buttonUrl">
{{ $buttonText }}
</x-mail::button>
@endif

Kind regards,<br>
DIO Solutions — Digitalize Your Industry Operations
</x-mail::message>
