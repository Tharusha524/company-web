<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\RespondToWhatsApp;
use App\Services\WhatsApp\WhatsAppBot;
use App\Services\WhatsApp\WhatsAppCloud;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * The address Meta calls for the WhatsApp bot: /api/v1/whatsapp/webhook
 * GET  = Meta checks the address once during setup (verify token).
 * POST = new messages and delivery updates, signed with the app secret.
 */
class WhatsAppWebhookController extends Controller
{
    public function verify(Request $request, WhatsAppCloud $cloud): Response
    {
        $token = (string) config('services.whatsapp.verify_token');
        abort_unless(
            $cloud->isConfigured()
            && $request->query('hub_mode') === 'subscribe'
            && hash_equals($token, (string) $request->query('hub_verify_token')),
            403,
        );

        return response((string) $request->query('hub_challenge'), 200, ['Content-Type' => 'text/plain']);
    }

    public function receive(Request $request, WhatsAppCloud $cloud, WhatsAppBot $bot): JsonResponse
    {
        abort_unless($cloud->isConfigured(), 404);
        abort_unless($cloud->validSignature($request->getContent(), $request->header('X-Hub-Signature-256')), 403);

        foreach ($bot->receive((array) $request->json()->all()) as $conversationId) {
            // Answer after Meta has its "200 OK" (Meta expects a quick response).
            RespondToWhatsApp::dispatchAfterResponse($conversationId);
        }

        return response()->json(['ok' => true]);
    }
}
