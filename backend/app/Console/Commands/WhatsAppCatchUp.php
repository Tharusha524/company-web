<?php

namespace App\Console\Commands;

use App\Models\WhatsAppConversation;
use App\Services\WhatsApp\WhatsAppBot;
use App\Services\WhatsApp\WhatsAppCloud;
use Illuminate\Console\Command;

/** Safety net: answers WhatsApp messages the instant reply missed (e.g. a timeout). Runs every minute. */
class WhatsAppCatchUp extends Command
{
    protected $signature = 'app:whatsapp-catch-up';

    protected $description = 'Answer WhatsApp messages that are still waiting for the bot';

    public function handle(WhatsAppCloud $cloud, WhatsAppBot $bot): int
    {
        if (! $cloud->isConfigured()) {
            return self::SUCCESS;
        }

        WhatsAppConversation::where('mode', 'bot')->where('status', 'open')
            ->whereHas('messages', fn ($q) => $q->where('direction', 'in')->whereNull('handled_at')
                ->where('created_at', '<', now()->subMinute())
                ->where('created_at', '>', now()->subHours(23)))
            ->limit(20)->get()
            ->each(fn (WhatsAppConversation $c) => $bot->respond($c));

        return self::SUCCESS;
    }
}
