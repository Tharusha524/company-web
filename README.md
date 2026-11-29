# DIO Solutions — Company Website & Admin CMS

Public website and admin CMS for **DIO Solutions** (dio.lk).
Specification: `Claude_Code_Company_Website_Master_Prompt_v3.docx`.

## Stack

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query, React Hook Form + Zod, Motion, Lucide |
| Backend | Laravel 13.44 on PHP 8.4.28, Sanctum (cookie auth), API under `/api/v1` |
| Database | MySQL / MariaDB (`comapany_web` locally) |
| Hosting | CyberPanel, single domain, no SSH (deploy via File Manager, phpMyAdmin and Cron Jobs) |

## Folder structure

```
frontend/   React app (public site + lazy-loaded /admin)
backend/    Laravel API
docs/       Architecture, API, admin and deployment guides
```

## Frontend commands

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 (API proxied to http://127.0.0.1:8000)
npm run build      # type-check + production build into dist/
npm run lint
npm test
npm run format
```

## Backend commands

Local tools (separate from XAMPP's PHP 8.2): PHP 8.4 in `E:\dev-tools\php84`, Composer in `E:\dev-tools\composer`.
Start XAMPP MySQL first. Database: `comapany_web` (root, no password, local only).

```bash
cd backend
E:\dev-tools\php84\php.exe artisan serve --host=127.0.0.1 --port=8000
E:\dev-tools\php84\php.exe artisan test
E:\dev-tools\composer\composer.bat install
```

Health check: http://127.0.0.1:8000/api/v1/health

## Status

- [x] Phase 0 — Discovery
- [x] Phase 1 — Design direction chosen: Concept B "Orbit" (dev preview at /design-preview/b)
- [x] Phase 2 — Foundation (frontend + backend + database connected)
- [~] Phase 3 — Backend: 51-table schema, 29 models, roles/permissions, production-safe seeders, tests done.
      Admin login security done (Fortify: login, 2FA, lockout, password reset, activity log).
      Public content API done (17 endpoints, published-only, cached, ?lang=en|si|ta).
      Media library done (safe uploads, WebP variants, in-use delete protection).
      Public forms done (contact, quote, job application; spam protection; private CVs; queued emails; retention).


First admin account (asks for a strong password, no defaults exist):

```bash
cd backend
E:\dev-tools\php84\php.exe artisan app:create-admin you@example.com --name="Your Name"
```

- [x] Phase 4 — Public website (design B, live CMS data): Home, Products, Services, Industries, Projects,
      Insights, Careers (+ application form), About, FAQ, Privacy/Terms/Cookies, Contact, Quote, Search, 404.
      Content with placeholders like [ADD APPROVED …] cannot be published (server-enforced).
- [x] Phase 5 — Admin CMS: login + 2FA, dashboard, inbox, content editor (revisions, redirects, categories, tags, clients),
      media, pages & sections, menus, settings, users & roles, activity log, team, testimonials (approval), clients, redirects.
- [ ] Phase 6 — Integration review: remove remaining hard-coded content, final content wiring (next)

Local preview content (development only — publishes the draft products/services/industries/home page):

```bash
cd backend
E:\dev-tools\php84\php.exe artisan db:seed --class=DevelopmentPreviewSeeder
```

End-to-end tests (Laravel API running; Playwright builds and serves the frontend itself): `cd frontend && npm run e2e`
