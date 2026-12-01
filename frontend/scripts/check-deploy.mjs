// Tests an UNPACKED deployment package exactly as on the live server: setup page, database
// update, first admin, sign-in, then public pages (Google tags, 404s, headers, no cookies,
// no blocked scripts/styles). Usage: node scripts/check-deploy.mjs <baseUrl> <setupToken> [screenshotDir]
import { chromium } from '@playwright/test'

const [base, token, shots] = process.argv.slice(2)
const ok = (m) => console.log('✔', m)
const fail = (m) => {
  throw new Error(m)
}
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  /* Setup page */
  const missing = await page.goto(`${base}/install?token=wrong`)
  if (missing.status() !== 404) fail('setup page opens without the right token')
  await page.goto(`${base}/install?token=${token}`)
  await page.getByText('Health check').waitFor()
  await page.getByRole('button', { name: 'Update database' }).click()
  await page.getByText('✔ migrate').waitFor({ timeout: 120000 })
  const result = await page.locator('pre').innerText()
  if (/✘ (migrate|db:seed|config:cache|route:cache)/.test(result)) fail(`update step failed:\n${result}`)
  ok('setup page: "Update database" ran migrations, seeders and caches')

  await page.getByLabel('Full name').fill('Deploy Owner')
  await page.getByLabel('Email').fill('owner@example.lk')
  await page.getByRole('button', { name: 'Create admin' }).click()
  await page.getByText('Super admin created').waitFor()
  const link = (await page.locator('pre').innerText()).match(/https?:\/\/\S+reset-password\S+/)?.[0]
  if (!link) fail('no password link shown')
  if (shots) await page.screenshot({ path: `${shots}/deploy-setup.png`, fullPage: true })
  ok('setup page: first super admin created, password link shown')

  /* First sign-in */
  await page.goto(link)
  await page.getByLabel('New password', { exact: true }).fill('Live-Owner-Pass-2026!')
  await page.getByLabel(/Confirm|again/i).fill('Live-Owner-Pass-2026!')
  const saved = page.waitForResponse((r) => r.url().includes('/reset-password') && r.request().method() === 'POST')
  await page.getByRole('button', { name: /Save|Set|Reset/ }).click()
  if ((await saved).status() >= 300) fail('could not set the password')
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill('owner@example.lk')
  await page.getByLabel('Password', { exact: true }).fill('Live-Owner-Pass-2026!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText(/two-factor|two-step|authenticator/i).first().waitFor()
  if (shots) await page.screenshot({ path: `${shots}/deploy-2fa.png` })
  ok('owner signs in and is asked to set up two-step sign-in')

  /* Public pages */
  const pub = await browser.newPage({ viewport: { width: 390, height: 844 } })
  pub.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  pub.on('pageerror', (e) => errors.push(e.message))
  const home = await pub.goto(`${base}/`)
  const h = home.headers()
  if (!h['content-security-policy'] || h['x-frame-options'] !== 'SAMEORIGIN') fail('security headers missing on pages')
  if (h['set-cookie']) fail('the home page sets a cookie')
  await pub.getByRole('heading', { level: 1 }).waitFor()
  await pub.waitForTimeout(1500)
  if (shots) await pub.screenshot({ path: `${shots}/deploy-home.png` })
  ok('home page renders from the package, with security headers and no cookies')

  const erp = await pub.goto(`${base}/products/erp`)
  const html = await erp.text()
  if (!html.includes('<title>ERP System — DIO Solutions</title>') || !html.includes('og:title')) fail('product page has no server-side Google tags')
  await pub.getByRole('heading', { level: 1, name: 'ERP System' }).waitFor()
  await pub.locator('img[src*="/storage/"]').first().waitFor({ state: 'attached' })
  ok('product page: Google tags in the HTML, uploaded photos load')

  const notFound = await pub.goto(`${base}/no-such-page`)
  if (notFound.status() !== 404) fail(`unknown page returned ${notFound.status()}`)
  const sitemap = await pub.goto(`${base}/sitemap.xml`)
  if (!(await sitemap.text()).includes('/products/erp')) fail('sitemap misses products')
  ok('unknown pages return 404; sitemap lists the products')

  const blocked = errors.filter((e) => /Content Security Policy|Refused to/i.test(e))
  if (blocked.length) fail(`blocked by security rules: ${blocked.slice(0, 3).join(' | ')}`)
  const other = errors.filter((e) => !/Failed to load resource|401|404/.test(e))
  if (other.length) fail(`page errors: ${other.slice(0, 3).join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
}
