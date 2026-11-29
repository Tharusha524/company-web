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
        ];
    }

    /** @return array<string, array<int, string>> role => permissions (super_admin gets everything via Gate::before) */
    public static function roles(): array
    {
        $all = array_keys(self::all());

        return [
            'super_admin' => $all,
            'administrator' => array_values(array_diff($all, ['roles.manage'])),
            'content_manager' => [
                'dashboard.view', 'content.publish', 'pages.manage', 'services.manage', 'products.manage',
                'industries.manage', 'posts.manage', 'team.manage', 'media.manage', 'menus.manage',
            ],
            'project_manager' => [
                'dashboard.view', 'content.publish', 'projects.manage', 'clients.manage', 'media.manage',
            ],
            'hr_manager' => [
                'dashboard.view', 'careers.manage', 'applications.view', 'applications.manage',
            ],
            'marketing_manager' => [
                'dashboard.view', 'content.publish', 'posts.manage', 'testimonials.manage', 'seo.manage',
                'enquiries.view', 'enquiries.manage', 'media.manage',
            ],
        ];
    }
}
