<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/** A potential customer moving through the sales pipeline (one open lead per email). */
class Lead extends Model
{
    public const STAGES = ['new', 'contacted', 'demo', 'proposal', 'won', 'lost'];

    public const OPEN_STAGES = ['new', 'contacted', 'demo', 'proposal'];

    protected $fillable = [
        'name', 'email', 'phone', 'company', 'source', 'product_id', 'stage', 'value',
        'follow_up_at', 'reminded_on', 'assigned_to', 'last_activity_at',
    ];

    protected function casts(): array
    {
        return [
            'value' => 'decimal:2',
            'follow_up_at' => 'date',
            'reminded_on' => 'date',
            'last_activity_at' => 'datetime',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function enquiries(): HasMany
    {
        return $this->hasMany(ContactEnquiry::class);
    }

    public function quotes(): HasMany
    {
        return $this->hasMany(QuoteRequest::class);
    }

    public function brochureRequests(): HasMany
    {
        return $this->hasMany(BrochureRequest::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function notes(): MorphMany
    {
        return $this->morphMany(SubmissionNote::class, 'notable')->latest();
    }
}
