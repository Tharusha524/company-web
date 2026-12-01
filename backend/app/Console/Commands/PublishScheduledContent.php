<?php

namespace App\Console\Commands;

use App\Admin\ContentTypes;
use App\Models\Page;
use App\Support\ContentCache;
use Illuminate\Console\Command;

/**
 * Scheduled publishing: content with a future publish date is hidden until that time
 * (see Publishable). This makes it appear right away by refreshing the website cache
 * when a scheduled time has just passed. Runs every minute from the single cron job.
 */
class PublishScheduledContent extends Command
{
    protected $signature = 'app:publish-scheduled';

    protected $description = 'Refresh the website cache when scheduled content goes live';

    public function handle(): int
    {
        $since = now()->subMinutes(2);
        $models = [...array_map(fn ($ct) => $ct->model, ContentTypes::all()), Page::class];

        foreach ($models as $model) {
            if ($model::where('status', 'published')->whereBetween('published_at', [$since, now()])->exists()) {
                ContentCache::flush();
                $this->info('Scheduled content went live — website cache refreshed.');

                break;
            }
        }

        return self::SUCCESS;
    }
}
