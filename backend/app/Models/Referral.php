<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A business recommended to DIO by an existing customer. */
class Referral extends Model
{
    protected $fillable = [
        'customer_id', 'lead_id', 'product_id', 'referrer_name', 'referrer_email', 'referrer_phone', 'name', 'email', 'phone', 'company',
        'message', 'reward_status', 'reward_note', 'rewarded_at', 'is_spam', 'consent_at', 'ip_address', 'user_agent',
    ];

    protected $hidden = ['ip_address', 'user_agent'];

    protected function casts(): array
    {
        return ['is_spam' => 'boolean', 'rewarded_at' => 'datetime', 'consent_at' => 'datetime'];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** waiting → won (reward due) → rewarded, or lost; follows the sales pipeline. */
    public function progress(): string
    {
        return match (true) {
            $this->reward_status === 'given' => 'rewarded',
            $this->lead?->stage === 'won' => 'won',
            $this->lead?->stage === 'lost' => 'lost',
            default => 'waiting',
        };
    }
}
