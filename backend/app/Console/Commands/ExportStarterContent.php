<?php

namespace App\Console\Commands;

use App\Services\Backup\DatabaseDumper;
use Illuminate\Console\Command;

/**
 * Exports the website content (products, pages, photos list, settings, menus…) for the first
 * upload to the live server. Personal data and test activity are left out: those tables are
 * created empty. Used by scripts/package.py.
 */
class ExportStarterContent extends Command
{
    protected $signature = 'app:export-starter-content {path}';

    protected $description = 'Export website content (without personal data) for the first deployment';

    /** Tables created empty on the live server. */
    public const PRIVATE_TABLES = [
        'users', 'password_reset_tokens', 'sessions', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs',
        'personal_access_tokens', 'activity_logs', 'revisions', 'model_has_roles', 'model_has_permissions',
        'contact_enquiries', 'quote_requests', 'job_applications', 'submission_notes', 'leads', 'brochure_requests', 'bookings',
        'analytics_daily', 'analytics_pages', 'analytics_sources', 'analytics_visitors',
        'customers', 'customer_password_reset_tokens', 'customer_systems', 'customer_documents', 'invoices', 'payments',
        'tickets', 'ticket_messages', 'form_submissions', 'whatsapp_conversations', 'whatsapp_messages',
        'quotations', 'referrals', 'newsletter_subscribers', 'newsletter_campaigns', 'newsletter_deliveries',
        'webinar_registrations', 'analytics_campaigns',
    ];

    public function handle(): int
    {
        DatabaseDumper::dump($this->argument('path'), self::PRIVATE_TABLES);
        $this->info('Starter content exported (personal data left out).');

        return self::SUCCESS;
    }
}
