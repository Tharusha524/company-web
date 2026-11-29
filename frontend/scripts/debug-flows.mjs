// Debug helper for the mobile menu and contact form flows.
import { chromium } from '@playwright/test'

const base = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'chrome' })

// Mobile menu
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  await page.goto(base + '/', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Open menu' }).click()
  const nav = page.getByRole('navigation', { name: 'Mobile' })
  console.log('menu visible:', await nav.isVisible(), 'links:', await nav.getByRole('link').allTextContents())
  await nav.getByRole('link', { name: 'Services' }).click()
  await page.waitForTimeout(1500)
  console.log('URL after click:', page.url())
  await page.close()
}

// Contact form
{
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('response', async (r) => {
    if (r.url().includes('/api/') || r.url().includes('/sanctum/')) console.log('HTTP', r.status(), r.request().method(), r.url().replace(base, ''))
  })
  await page.goto(base + '/contact', { waitUntil: 'networkidle' })
  await page.getByLabel('Full name').fill('Debug Visitor')
  await page.getByLabel('Email').fill(`debug+${Date.now()}@example.com`)
  await page.getByLabel('How can we help?').fill('Debugging the contact form end to end.')
  await page.getByRole('checkbox').check()
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: 'Send message' }).click()
  await page.waitForTimeout(3000)
  console.log('alerts:', await page.getByRole('alert').allTextContents())
  console.log('status:', await page.getByRole('status').allTextContents())
  await page.close()
}

await browser.close()
