// Renders a flowing HTML document (normal page breaks) to an A4 PDF with page numbers.
// Usage: node scripts/doc-pdf.mjs <doc.html> <out.pdf> "<footer label>"
import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'

const [html, out, label = ''] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.goto(pathToFileURL(html).href, { waitUntil: 'load' })
await page.pdf({
  path: out,
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: `<div style="width:100%;margin:0 16mm;font:8px 'Segoe UI',Arial,sans-serif;color:#7a8794;display:flex;justify-content:space-between;border-top:1px solid #dbe2e8;padding-top:5px">
    <span>${label}</span><span class="pageNumber"></span></div>`,
})
await browser.close()
console.log('pdf written')
