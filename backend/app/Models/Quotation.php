<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A price quotation the customer opens, accepts or declines through a private link. */
class Quotation extends Model
{
    public const STATUSES = ['draft', 'sent', 'accepted', 'declined', 'cancelled'];

    protected $fillable = [
        'number', 'token', 'lead_id', 'created_by', 'name', 'email', 'phone', 'company', 'title', 'items', 'amount', 'currency',
        'valid_until', 'notes', 'status', 'sent_at', 'first_viewed_at', 'last_viewed_at', 'view_count',
        'answered_at', 'accepted_name', 'answer_ip', 'decline_reason',
    ];

    protected $hidden = ['answer_ip'];

    protected function casts(): array
    {
        return [
            'items' => 'array', 'amount' => 'decimal:2', 'valid_until' => 'date', 'sent_at' => 'datetime',
            'first_viewed_at' => 'datetime', 'last_viewed_at' => 'datetime', 'answered_at' => 'datetime', 'view_count' => 'integer',
        ];
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public static function nextNumber(): string
    {
        $prefix = 'Q-'.now()->format('Y').'-';
        $last = static::where('number', 'like', $prefix.'%')->orderByDesc('id')->value('number');

        return $prefix.str_pad((string) ((int) substr((string) $last, strlen($prefix)) + 1), 4, '0', STR_PAD_LEFT);
    }

    /** Valid up to and including its last day. */
    public function isExpired(): bool
    {
        return $this->status === 'sent' && $this->valid_until !== null && $this->valid_until->endOfDay()->isPast();
    }

    public function url(): string
    {
        return rtrim((string) config('app.frontend_url'), '/').'/quotation/'.$this->token;
    }
}
