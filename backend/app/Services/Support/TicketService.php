<?php

namespace App\Services\Support;

use App\Jobs\SendSmsAlert;
use App\Mail\PortalNotice;
use App\Models\Customer;
use App\Models\SiteSetting;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Models\User;
use App\Services\Submissions\PrivateFileStore;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use RuntimeException;

/** Adds messages to support tickets, keeps the status right, and tells the other side. */
final class TicketService
{
    public static function front(string $path = ''): string
    {
        return rtrim((string) config('app.frontend_url'), '/').$path;
    }

    /** @return array<int, string> */
    public static function staffEmails(): array
    {
        $s = SiteSetting::whereIn('key', ['notifications.support_recipients', 'notifications.enquiry_recipients'])->get()->keyBy('key');

        return array_values(array_filter((array) ($s['notifications.support_recipients']?->value ?: $s['notifications.enquiry_recipients']?->value ?: [])));
    }

    public static function addMessage(Ticket $ticket, string $body, Customer|User $author, ?UploadedFile $file = null, bool $internal = false): TicketMessage
    {
        $stored = null;
        if ($file) {
            $stored = PrivateFileStore::store($file, 'ticket-files', PrivateFileStore::ATTACHMENTS);
        }

        try {
            $message = DB::transaction(function () use ($ticket, $body, $author, $stored, $internal) {
                $m = $ticket->messages()->create([
                    'customer_id' => $author instanceof Customer ? $author->id : null,
                    'user_id' => $author instanceof User ? $author->id : null,
                    'body' => strip_tags($body),
                    'is_internal' => $author instanceof User && $internal,
                    'attachment_path' => $stored['path'] ?? null,
                    'attachment_name' => $stored['original_name'] ?? null,
                    'attachment_mime' => $stored['mime'] ?? null,
                    'attachment_size' => $stored['size'] ?? null,
                ]);
                if (! $m->is_internal) {
                    // Customer wrote → waiting for DIO ("open"); staff replied → waiting for the customer.
                    $ticket->update([
                        'status' => $author instanceof Customer ? 'open' : 'answered',
                        'last_reply_at' => now(),
                        'closed_at' => null,
                    ]);
                }

                return $m;
            });
        } catch (\Throwable $e) {
            PrivateFileStore::delete($stored['path'] ?? null);
            throw $e;
        }

        if (! $message->is_internal) {
            self::notify($ticket->fresh(['customer']), $message, $author);
        }

        return $message;
    }

    /** After staff close a request: ask the customer how it went. */
    public static function askForRating(Ticket $ticket): void
    {
        try {
            Mail::to($ticket->customer->email)->queue(new PortalNotice(
                "How did we do? Request #{$ticket->id}", 'Your support request is finished',
                ["**{$ticket->subject}**", 'Please tell us how we did. It takes a few seconds: choose 1 to 5 stars.', 'If the problem is still there, open the request and write a reply.'],
                'Rate our support', self::front("/portal/support/{$ticket->id}"),
            ));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    private static function notify(Ticket $ticket, TicketMessage $message, Customer|User $author): void
    {
        try {
            $excerpt = Str::limit($message->body, 400);
            if ($author instanceof Customer) {
                $first = $ticket->messages()->count() === 1;
                if ($staff = self::staffEmails()) {
                    Mail::to($staff)->queue(new PortalNotice(
                        ($first ? 'New support ticket' : 'Customer replied').": #{$ticket->id} {$ticket->subject}",
                        ($first ? 'New support ticket from ' : 'Reply from ').$ticket->customer->company,
                        ["**{$ticket->subject}** (priority: {$ticket->priority})", $excerpt],
                        'Open the ticket', self::front("/admin/support/{$ticket->id}"),
                    ));
                }
                if ($first && in_array($ticket->priority, ['high', 'urgent'], true)) {
                    SendSmsAlert::forLead("{$ticket->priority} support ticket", $ticket->customer->company, $ticket->customer->phone);
                }
            } else {
                Mail::to($ticket->customer->email)->queue(new PortalNotice(
                    "Reply to your support request #{$ticket->id}",
                    'DIO Solutions replied to your request',
                    ["**{$ticket->subject}**", $excerpt],
                    'View and reply', self::front("/portal/support/{$ticket->id}"),
                ));
            }
        } catch (\Throwable $e) {
            report($e); // the message is saved; email problems must not fail the request
        }
    }

    public static function fileError(RuntimeException $e): never
    {
        abort(response()->json(['message' => $e->getMessage(), 'errors' => ['attachment' => [$e->getMessage()]]], 422));
    }
}
