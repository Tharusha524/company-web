<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class JobApplication extends Model
{
    protected $fillable = [
        'job_position_id',
        'name',
        'email',
        'phone',
        'portfolio_url',
        'cover_letter',
        'cv_path',
        'cv_original_name',
        'cv_mime',
        'cv_size',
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
        'cv_path',
    ];

    protected function casts(): array
    {
        return [
            'is_spam' => 'boolean',
            'spam_score' => 'integer',
            'consent_at' => 'datetime',
            'notified_at' => 'datetime',
            'cv_size' => 'integer',
        ];
    }

    public function jobPosition(): BelongsTo
    {
        return $this->belongsTo(JobPosition::class);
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
