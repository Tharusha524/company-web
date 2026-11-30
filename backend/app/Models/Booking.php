<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A demo (or training) appointment booked from the website calendar. */
class Booking extends Model
{
    protected $fillable = [
        'type', 'lead_id', 'customer_id', 'product_id', 'name', 'email', 'phone', 'company', 'starts_at',
        'duration_minutes', 'mode', 'notes', 'status', 'token', 'is_spam', 'consent_at',
        'ip_address', 'user_agent', 'cancelled_at',
    ];

    protected $hidden = ['ip_address', 'user_agent', 'token'];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'consent_at' => 'datetime',
            'is_spam' => 'boolean',
            'duration_minutes' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }
}
