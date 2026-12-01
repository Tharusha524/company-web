# Deployment (developer notes)

The step-by-step guide for the company is **DIO-Go-Live-Guide.pdf** (source: `guide-src/guide.html`).
These notes are for whoever builds the packages.

## Hosting model

- CyberPanel / OpenLiteSpeed, **PHP 8.4**, MariaDB, no SSH.
- One site: `dio.lk`, document root `dio-website/public`.
- Laravel serves every page: `routes/site.php` → `SpaController` returns `resources/spa/index.html`
  (the Vite build) with per-page title/description/Open Graph tags, 404 status for unknown
  addresses and 301s from Admin → Redirects. Public pages run **without** sessions or cookies.
- Built assets (`public/assets/*`, hashed) are served directly by the web server with a one-year cache
  (`public/.htaccess`). Security headers come from `SecurityHeaders` middleware (+ `.htaccess` for static files).
- One cron job runs `artisan schedule:run` every minute (queue, scheduled publishing, reminders, retention, heartbeat).
- No terminal: `/install?token=DEPLOY_TOKEN` runs migrations/seeders/caches, creates the first super admin and
  shows a health check. The page does not exist while `DEPLOY_TOKEN` is empty.

## Building packages

```
python scripts/package.py            # first installation: code + website + uploads + starter content + new .env
python scripts/package.py --update   # later updates: code + website only (no .env, no uploads, no data)
```

Output goes to `deploy/` (git-ignored — the first-installation zip contains secrets).
`database/starter-content.sql.gz` is produced by `php artisan app:export-starter-content`: all tables,
but personal-data tables (users, submissions, leads, customers, analytics …) are created empty.

## Verifying a package

Unpack it to a short path, point `.env` at an empty local database, import the starter content, run
`php artisan serve --port=8100` in the unpacked folder, then:

```
node frontend/scripts/check-deploy.mjs http://127.0.0.1:8100 <DEPLOY_TOKEN>
```

It runs the setup page, creates the first admin, signs in, and checks pages, headers, cookies, 404s and the sitemap.
