<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A visitor who downloaded a product brochure (left their contact details). */
class BrochureRequest extends Model
{
    protected $fillable = [
        'lead_id', 'product_id', 'name', 'email', 'phone', 'company', 'is_spam', 'spam_score',
        'consent_at', 'privacy_policy_version', 'ip_address', 'user_agent',
    ];

    protected $hidden = ['ip_address', 'user_agent'];

    protected function casts(): array
    {
        return ['is_spam' => 'boolean', 'consent_at' => 'datetime'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
