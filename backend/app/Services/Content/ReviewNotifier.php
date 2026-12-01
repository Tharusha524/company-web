<?php

namespace App\Services\Content;

use App\Mail\PortalNotice;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

/**
 * Approval workflow emails: "waiting for approval" to everyone who can publish,
 * and "published" / "sent back" to the person who asked for approval.
 */
final class ReviewNotifier
{
    private static function admin(string $path): string
    {
        return rtrim((string) config('app.frontend_url'), '/').$path;
    }

    public static function submitted(string $what, string $title, string $editPath, User $by): void
    {
        $approvers = User::where('is_active', true)->get()
            ->filter(fn (User $u) => $u->id !== $by->id && $u->can('content.publish'))
            ->pluck('email')->all();
        if ($approvers === []) {
            return;
        }
        try {
            Mail::to($approvers)->queue(new PortalNotice(
                "Waiting for approval: {$title}",
                'Content is waiting for your approval',
                ["{$by->name} asked to publish the {$what} **{$title}**.", 'Please check it, then publish it or send it back with a note.'],
                'Review it', self::admin($editPath),
            ));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public static function decided(?int $authorId, string $what, string $title, string $editPath, bool $published, ?string $note = null): void
    {
        $author = $authorId ? User::where('is_active', true)->find($authorId) : null;
        if (! $author) {
            return;
        }
        try {
            Mail::to($author->email)->queue(new PortalNotice(
                $published ? "Published: {$title}" : "Sent back: {$title}",
                $published ? 'Your content is now live' : 'Your content needs changes',
                array_values(array_filter([
                    $published ? "The {$what} **{$title}** was approved and published." : "The {$what} **{$title}** was sent back to draft.",
                    $note ? "Note: {$note}" : null,
                ])),
                'Open it', self::admin($editPath),
            ));
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
