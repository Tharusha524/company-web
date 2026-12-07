// Screenshots key public pages (top + middle) for before/after visual comparison.
// Usage: node scripts/shots-compare.mjs <baseUrl> <outDir>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const [base, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
for (const [name, path] of [['home', '/'], ['erp', '/products/erp'], ['contact', '/contact'], ['services', '/services']]) {
  const page = await ctx.newPage()
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${out}/${name}-1.png` })
  await page.evaluate(() => window.scrollTo(0, 1500))
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${out}/${name}-2.png` })
  await page.close()
}
await browser.close()
