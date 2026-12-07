<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A WhatsApp chat with one customer number, answered by the AI bot or by staff. */
class WhatsAppConversation extends Model
{
    protected $table = 'whatsapp_conversations';

    protected $fillable = [
        'wa_id', 'name', 'mode', 'status', 'handover_reason', 'lead_id', 'assigned_to', 'unread',
        'last_customer_message_at', 'last_message_at',
    ];

    protected function casts(): array
    {
        return [
            'unread' => 'integer',
            'last_customer_message_at' => 'datetime',
            'last_message_at' => 'datetime',
        ];
    }

    public function messages(): HasMany
    {
        return $this->hasMany(WhatsAppMessage::class, 'conversation_id');
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /** Free-form replies are only allowed within 24 hours of the customer's last message. */
    public function windowOpen(): bool
    {
        return $this->last_customer_message_at !== null && $this->last_customer_message_at->gt(now()->subHours(24));
    }

    /** "+94 77 123 4567"-style display of the number. */
    public function phone(): string
    {
        return '+'.$this->wa_id;
    }
}
