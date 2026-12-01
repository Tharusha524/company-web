<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FormSubmission extends Model
{
    protected $fillable = ['form_id', 'lead_id', 'data', 'name', 'email', 'phone', 'company', 'status', 'is_spam', 'spam_score', 'consent_at', 'ip_address', 'user_agent'];

    protected $hidden = ['ip_address', 'user_agent'];

    protected function casts(): array
    {
        return ['data' => 'array', 'is_spam' => 'boolean', 'consent_at' => 'datetime'];
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(Form::class);
    }
}
