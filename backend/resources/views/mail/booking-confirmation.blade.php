<x-mail::message>
# {{ $cancelled ? 'Booking cancelled' : 'You are booked in' }}

Hello {{ $booking->name }},

@if ($cancelled)
Your {{ $booking->type === 'training' ? 'training session' : 'demo' }} on **{{ $booking->starts_at->format('l j F Y, g:i a') }}** has been cancelled. You are welcome to book a new time on our website at any time.
@else
Thank you for booking a {{ $booking->type === 'training' ? 'training session' : 'demo' }} with DIO Solutions.

- **When:** {{ $booking->starts_at->format('l j F Y, g:i a') }} ({{ $booking->duration_minutes }} minutes)
- **How:** {{ ['online' => 'Online meeting — we will send you the link', 'onsite' => 'At your business — our team will visit you', 'phone' => 'Phone call'][$booking->mode] ?? $booking->mode }}
@if ($booking->product)
- **Product:** {{ $booking->product->name }}
@endif

A calendar file is attached so you can add it to your calendar.

<x-mail::button :url="$manageUrl">
View or cancel the booking
</x-mail::button>
@endif

@if ($phone || $email)
Questions? @if ($phone)Call {{ $phone }}@endif @if ($phone && $email) or @endif @if ($email)email {{ $email }}@endif.
@endif

Kind regards,<br>
DIO Solutions — Digitalize Your Industry Operations
</x-mail::message>
