<?php

namespace App\Jobs;

use App\Models\WhatsAppConversation;
use App\Services\WhatsApp\WhatsAppBot;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Answers a WhatsApp chat. Runs right after Meta has been told "received" (so the reply
 * comes within seconds even without a queue worker); app:whatsapp-catch-up answers
 * anything this missed.
 */
class RespondToWhatsApp implements ShouldQueue
{
    use Queueable;

    public function __construct(public int $conversationId) {}

    public function handle(WhatsAppBot $bot): void
    {
        $conversation = WhatsAppConversation::find($this->conversationId);
        if ($conversation) {
            $bot->respond($conversation);
        }
    }
}
