<?php

namespace App\Support;

/**
 * Single source of truth for admin roles and permissions.
 * Every protected API action is checked on the server against these.
 */
final class Permissions
{
    /** @return array<string, string> permission => description */
    public static function all(): array
    {
        return [
            'dashboard.view' => 'View the admin dashboard',
            'content.publish' => 'Publish and unpublish content',
            'pages.manage' => 'Manage pages and page sections',
            'services.manage' => 'Manage services',
            'products.manage' => 'Manage products',
            'projects.manage' => 'Manage projects and case studies',
            'industries.manage' => 'Manage industries',
            'posts.manage' => 'Manage insights / blog posts',
            'team.manage' => 'Manage team members',
            'clients.manage' => 'Manage clients and partners',
            'testimonials.manage' => 'Manage testimonials',
            'testimonials.approve' => 'Approve testimonials for publishing',
            'careers.manage' => 'Manage job positions',
            'applications.view' => 'View job applications and CVs',
            'applications.manage' => 'Update job application status and notes',
            'enquiries.view' => 'View contact enquiries and quote requests',
            'enquiries.manage' => 'Update enquiry status, assignment and notes',
            'enquiries.export' => 'Export enquiries',
            'media.manage' => 'Upload and manage media',
            'menus.manage' => 'Manage navigation menus',
            'seo.manage' => 'Manage SEO settings and redirects',
            'settings.manage' => 'Manage site settings',
            'users.manage' => 'Manage admin users',
            'roles.manage' => 'Manage roles and permissions',
            'activity.view' => 'View the activity log',
            'privacy.manage' => 'Export or delete personal data on request',
            'analytics.view' => 'View website visitor statistics',
            'backups.manage' => 'Download full backups of all data and files',
            'customers.manage' => 'Manage customer portal accounts, systems, documents and invoices',
            'support.manage' => 'Answer customer support tickets',
            'help.manage' => 'Manage help centre articles',
            'forms.manage' => 'Build forms and read what visitors send through them',
            'newsletter.manage' => 'Write and send newsletters, and see who subscribed',
            'events.manage' => 'Manage online workshops and see who registered',
            'whatsapp.manage' => 'Read and answer WhatsApp chats, and switch the bot on or off for a chat',
            'ai_documents.manage' => 'Upload the private PDFs the AI assistant reads to answer customers',
        ];
    }

    /** @return array<string, array<int, string>> role => permissions (super_admin gets everything via Gate::before) */
    public static function roles(): array
    {
        $all = array_keys(self::all());

        return [
            'super_admin' => $all,
            // Backups contain every piece of personal data, so only the super admin can take them.
            'administrator' => array_values(array_diff($all, ['roles.manage', 'backups.manage'])),
            'content_manager' => [
                'dashboard.view', 'content.publish', 'pages.manage', 'services.manage', 'products.manage',
                'industries.manage', 'posts.manage', 'team.manage', 'media.manage', 'menus.manage', 'help.manage', 'events.manage', 'ai_documents.manage',
            ],
            'support_manager' => [
                'dashboard.view', 'support.manage', 'customers.manage', 'help.manage', 'content.publish', 'media.manage', 'whatsapp.manage', 'ai_documents.manage',
            ],
            'project_manager' => [
                'dashboard.view', 'content.publish', 'projects.manage', 'clients.manage', 'media.manage',
            ],
            'hr_manager' => [
                'dashboard.view', 'careers.manage', 'applications.view', 'applications.manage',
            ],
            'marketing_manager' => [
                'dashboard.view', 'content.publish', 'posts.manage', 'testimonials.manage', 'seo.manage',
                'enquiries.view', 'enquiries.manage', 'media.manage', 'analytics.view', 'forms.manage', 'whatsapp.manage',
                'newsletter.manage', 'events.manage',
            ],
        ];
    }
}
