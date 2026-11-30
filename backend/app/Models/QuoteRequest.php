<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class QuoteRequest extends Model
{
    protected $fillable = [
        'product_id',
        'service_id',
        'name',
        'email',
        'phone',
        'company',
        'description',
        'budget_range',
        'timeline',
        'attachment_path',
        'attachment_original_name',
        'attachment_mime',
        'attachment_size',
        'status',
        'is_spam',
        'spam_score',
        'assigned_to',
        'consent_at',
        'privacy_policy_version',
        'ip_address',
        'user_agent',
        'source_url',
        'notified_at',
    ];

    protected $hidden = [
        'ip_address',
        'user_agent',
        'attachment_path',
    ];

    protected function casts(): array
    {
        return [
            'is_spam' => 'boolean',
            'spam_score' => 'integer',
            'consent_at' => 'datetime',
            'notified_at' => 'datetime',
            'attachment_size' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function notes(): MorphMany
    {
        return $this->morphMany(SubmissionNote::class, 'notable')->latest();
    }
}
