<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** One newsletter email. */
class NewsletterCampaign extends Model
{
    protected $fillable = ['subject', 'body', 'button_text', 'button_url', 'status', 'scheduled_at', 'sent_at', 'created_by'];

    protected function casts(): array
    {
        return ['scheduled_at' => 'datetime', 'sent_at' => 'datetime'];
    }

    public function deliveries(): HasMany
    {
        return $this->hasMany(NewsletterDelivery::class);
    }
}
