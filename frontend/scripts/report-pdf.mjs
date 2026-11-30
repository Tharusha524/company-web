// Renders the system report HTML to PDF (and page previews as PNG).
// Usage: node scripts/report-pdf.mjs <report.html> <out.pdf> [previewDir]
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'

const [html, out, previews] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.goto(pathToFileURL(html).href, { waitUntil: 'load' })
await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true })
if (previews) {
  await page.setViewportSize({ width: 794, height: 1123 })
  await page.emulateMedia({ media: 'print' })
  const pages = await page.locator('section.page').all()
  for (const [i, p] of pages.entries()) await p.screenshot({ path: `${previews}/p${i + 1}.png` })
  // Flag pages whose content runs past the footer.
  const over = await page.$$eval('section.page', (els) =>
    els.map((el, i) => {
      const foot = el.querySelector('.foot').getBoundingClientRect().top
      const kids = [...el.children].filter((c) => !c.classList.contains('foot'))
      const bottom = Math.max(...kids.map((c) => c.getBoundingClientRect().bottom))
      return bottom > foot ? `page ${i + 1} overflows by ${Math.round(bottom - foot)}px` : null
    }).filter(Boolean),
  )
  console.log(over.length ? over.join('\n') : 'no overflow')
}
await browser.close()
console.log('pdf written')
