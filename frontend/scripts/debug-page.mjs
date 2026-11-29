// Debug helper: node scripts/debug-page.mjs <url> — prints console errors, failed requests and h1.
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage(process.argv[3] === 'mobile' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {})
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text().slice(0, 300)))
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message.slice(0, 300)))
page.on('response', (r) => r.status() >= 400 && console.log('HTTP', r.status(), r.url()))
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
console.log('H1 count:', await page.locator('h1').count())
for (const h of await page.locator('h1').all()) console.log('H1:', JSON.stringify(await h.textContent()), 'visible:', await h.isVisible())
await browser.close()
