// Quality check of every public page at phone and desktop size: sideways scrolling, page
// errors, images without alt text, buttons/links without a name, exactly one <h1>, page language.
// Usage: node scripts/qa-pages.mjs [baseUrl]
import { chromium } from '@playwright/test'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const paths = [
  '/', '/products', '/products/erp', '/products/supermarket-pos', '/services', '/services/requirement-analysis', '/industries',
  '/industries/supermarkets', '/about', '/faq', '/contact', '/request-a-quote', '/book-a-demo', '/pricing', '/find-your-system',
  '/help', '/careers', '/search?q=pos', '/privacy-policy', '/this-page-does-not-exist', '/portal/login',
]
const browser = await chromium.launch({ channel: 'chrome' })
let problems = 0
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
  await page.addInitScript(() => localStorage.setItem('dio-consent', 'necessary'))
  for (const path of paths) {
    const errors = []
    const onError = (e) => errors.push(e.message)
    const onConsole = (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text())
    page.on('pageerror', onError)
    page.on('console', onConsole)
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    const r = await page.evaluate(() => {
      const named = (el) =>
        (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent || '').trim() !== '' ||
        [...el.querySelectorAll('img[alt]')].some((i) => i.getAttribute('alt').trim() !== '')
      const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        noAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.src.slice(-50)),
        unnamed: [...document.querySelectorAll('a[href], button')].filter((el) => visible(el) && !named(el)).map((el) => el.outerHTML.slice(0, 90)),
        h1: document.querySelectorAll('h1').length,
        lang: document.documentElement.lang,
        dupIds: [...document.querySelectorAll('[id]')].map((e) => e.id).filter((id, i, a) => id && a.indexOf(id) !== i),
      }
    })
    const issues = []
    if (r.overflow > 1) issues.push(`scrolls sideways by ${r.overflow}px`)
    if (r.noAlt.length) issues.push(`images without alt: ${r.noAlt.join(', ')}`)
    if (r.unnamed.length) issues.push(`unnamed controls: ${r.unnamed.slice(0, 3).join(' | ')}`)
    if (r.h1 !== 1) issues.push(`${r.h1} <h1> headings`)
    if (!r.lang) issues.push('no page language')
    if (r.dupIds.length) issues.push(`duplicate ids: ${[...new Set(r.dupIds)].join(', ')}`)
    if (errors.length) issues.push(`errors: ${errors.slice(0, 2).join(' | ')}`)
    if (issues.length) {
      problems += issues.length
      console.log(`✘ ${w}px ${path}\n   - ${issues.join('\n   - ')}`)
    }
    page.off('pageerror', onError)
    page.off('console', onConsole)
  }
  await page.close()
}
await browser.close()
console.log(problems ? `${problems} problem(s) found` : `ALL ${paths.length} PAGES OK at phone and desktop size`)
