// Visual check helper: node scripts/screenshots.mjs <url> <outDir>
// Uses the locally installed Google Chrome (no browser download needed).
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [url = 'http://127.0.0.1:5173/design-preview/b', outDir = 'screenshots'] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome' })

for (const [name, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['mobile', { width: 390, height: 844 }],
]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500) // hero entrance animations
  await page.screenshot({ path: join(outDir, `${name}-hero.png`) })

  // Scroll slowly so every scroll-triggered reveal runs, then capture the whole page.
  const height = await page.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < height; y += 400) {
    await page.evaluate((v) => window.scrollTo(0, v), y)
    await page.waitForTimeout(120)
  }
  await page.waitForTimeout(1500)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(outDir, `${name}-full.png`), fullPage: true })
  await page.close()
}

await browser.close()
console.log('saved to', outDir)
