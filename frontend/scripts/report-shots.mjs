// Takes the screenshots used in the system report PDF.
// Usage: node scripts/report-shots.mjs <outDir>
import { chromium } from '@playwright/test'

const out = process.argv[2]
const base = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

const open = async (path) => {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
}

await open('/')
await page.screenshot({ path: `${out}/home.jpg`, type: 'jpeg', quality: 80 })
await page.screenshot({ path: `${out}/navbar.png`, clip: { x: 0, y: 0, width: 1440, height: 84 } })

// One thumbnail per page for the navigation map (top of the page, below the menu bar).
const pages = {
  'pg-home': '/',
  'pg-products': '/products',
  'pg-product': '/products/erp',
  'pg-services': '/services',
  'pg-service': '/services/requirement-analysis',
  'pg-industries': '/industries',
  'pg-industry': '/industries/supermarkets',
  'pg-about': '/about',
  'pg-contact': '/contact',
  'pg-quote': '/request-a-quote',
  'pg-search': '/search',
  'pg-careers': '/careers',
}
for (const [name, path] of Object.entries(pages)) {
  await open(path)
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 72, clip: { x: 0, y: 0, width: 1440, height: 900 } })
}

await open('/products/erp')
await page.screenshot({ path: `${out}/product.jpg`, type: 'jpeg', quality: 80 })

const m = await browser.newPage({ viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' })
await m.goto(`${base}/`, { waitUntil: 'networkidle' })
await m.getByRole('button', { name: 'Open menu' }).click()
await m.waitForTimeout(800)
await m.screenshot({ path: `${out}/mobile-menu.png` })
await browser.close()
console.log('done')
