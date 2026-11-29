import { defineConfig } from '@playwright/test'

/**
 * End-to-end tests against the PRODUCTION build of the frontend (vite preview),
 * which Playwright builds and starts automatically. The Laravel API must be running
 * (php artisan serve). Uses the locally installed Google Chrome.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // One at a time locally: `php artisan serve` handles a single request at a time on Windows.
  workers: process.env.CI ? 2 : 1,
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 180_000,
  },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
})
