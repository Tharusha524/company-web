<x-mail::message>
# Thank you, {{ $name }}

@if ($custom)
{!! nl2br(e($custom)) !!}
@elseif ($isApplication)
We have received your job application. Our team will review it carefully and contact you if your profile matches the role.
@else
We have received your message. Our team will review it and contact you soon.
@endif

@if ($phone || $email)
If you need to reach us in the meantime:

@if ($phone)
- Phone: {{ $phone }}
@endif
@if ($email)
- Email: {{ $email }}
@endif
@endif

Kind regards,<br>
DIO Solutions — Digitalize Your Industry Operations
</x-mail::message>
