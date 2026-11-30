<x-mail::message>
# {{ $cancelled ? 'A booking was cancelled' : 'New '.($booking->type === 'training' ? 'training' : 'demo').' booking' }}

- **When:** {{ $booking->starts_at->format('l j F Y, g:i a') }} ({{ $booking->duration_minutes }} min)
- **How:** {{ ['online' => 'Online', 'onsite' => 'On-site visit', 'phone' => 'Phone call'][$booking->mode] ?? $booking->mode }}
- **Name:** {{ $booking->name }}
- **Phone:** {{ $booking->phone }}
- **Email:** {{ $booking->email }}
@if ($booking->company)
- **Company:** {{ $booking->company }}
@endif
@if ($booking->product)
- **Product:** {{ $booking->product->name }}
@endif
@if ($booking->notes)

**Notes:** {{ $booking->notes }}
@endif

<x-mail::button :url="$adminUrl">
Open bookings
</x-mail::button>
</x-mail::message>
