<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WebinarRegistration extends Model
{
    protected $fillable = ['webinar_id', 'lead_id', 'name', 'email', 'phone', 'company', 'day_reminder_at', 'hour_reminder_at', 'consent_at', 'ip_address'];

    protected $hidden = ['ip_address'];

    protected function casts(): array
    {
        return ['day_reminder_at' => 'datetime', 'hour_reminder_at' => 'datetime', 'consent_at' => 'datetime'];
    }

    public function webinar(): BelongsTo
    {
        return $this->belongsTo(Webinar::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }
}
