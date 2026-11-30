// End-to-end check for Stage 1: WhatsApp button, cookie notice, visitor statistics,
// automatic Careers menu, new settings and backups. Uses a TEMPORARY 2FA super admin and
// restores everything afterwards.
// Usage: node scripts/check-stage1.mjs [baseUrl] [screenshotDir]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const shots = process.argv[3]
const php = 'E:/dev-tools/php84/php.exe'
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const tinker = (code) => execFileSync(php, ['artisan', 'tinker', '--execute', code], { cwd: backend, encoding: 'utf8' }).trim()

const SECRET = 'JBSWY3DPEHPK3PXP'
function totp(secret) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of secret) bits += a.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const ctr = Buffer.alloc(8)
  ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', key).update(ctr).digest()
  const o = h[h.length - 1] & 0xf
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

const email = 'e2e-stage1@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Stage Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
const keys = ['whatsapp.enabled', 'menus.auto_careers', 'analytics.enabled', 'cookies.banner']
const original = tinker(`echo base64_encode(json_encode(App\\Models\\SiteSetting::whereIn('key', ${JSON.stringify(keys).replace(/"/g, "'")})->get(['key','value'])->pluck('value','key')));`)
const today = tinker(`echo now(config('app.timezone'))->toDateString();`)
const viewsBefore = Number(tinker(`echo (int) DB::table('analytics_daily')->where('date','${today}')->value('views');`) || 0)
const jobId = tinker(`$j = App\\Models\\JobPosition::create(['title'=>['en'=>'E2E Support Engineer'],'slug'=>'e2e-support-engineer','status'=>'published','published_at'=>now()->subMinute()]); App\\Support\\ContentCache::flush(); echo $j->id;`)

const browser = await chromium.launch({ channel: 'chrome' })
// Headless Chrome calls itself "HeadlessChrome" and is (rightly) not counted as a visitor.
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
const errors = []
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
try {
  /* Public site */
  const pub = await browser.newPage({ viewport: { width: 1440, height: 900 }, userAgent })
  pub.on('pageerror', (e) => errors.push(e.message))
  await pub.goto(`${base}/`)
  const wa = pub.getByRole('link', { name: 'Chat on WhatsApp' })
  await wa.waitFor()
  const href = await wa.getAttribute('href')
  if (!href.startsWith('https://wa.me/94777912897?text=')) fail(`WhatsApp link wrong: ${href}`)
  ok(`WhatsApp button links to ${href.slice(0, 40)}…`)

  const notice = pub.getByRole('region', { name: 'Your privacy' })
  await notice.waitFor()
  if (shots) await pub.screenshot({ path: `${shots}/stage1-home.png` })
  await pub.getByRole('button', { name: 'Only necessary' }).click()
  await notice.waitFor({ state: 'hidden' })
  await pub.reload()
  await pub.getByRole('link', { name: 'Chat on WhatsApp' }).waitFor()
  if (await pub.getByRole('region', { name: 'Your privacy' }).isVisible()) fail('cookie notice came back after choosing')
  await pub.getByRole('button', { name: 'Cookie settings' }).click()
  await pub.getByRole('region', { name: 'Your privacy' }).waitFor()
  await pub.getByRole('button', { name: 'Allow all' }).click()
  ok('cookie notice: choice remembered, reopened from the footer')

  await pub.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Careers' }).waitFor()
  ok('"Careers" appeared in the top menu while a job is open')

  for (const path of ['/products', '/services']) {
    await pub.goto(`${base}${path}`)
    await pub.waitForTimeout(800)
  }
  const viewsAfter = Number(tinker(`echo (int) DB::table('analytics_daily')->where('date','${today}')->value('views');`) || 0)
  if (viewsAfter < viewsBefore + 3) fail(`page views not counted (${viewsBefore} → ${viewsAfter})`)
  ok(`page views counted (${viewsBefore} → ${viewsAfter})`)

  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 } })
  await mobile.goto(`${base}/`)
  await mobile.getByRole('link', { name: 'Chat on WhatsApp' }).waitFor()
  if (shots) await mobile.screenshot({ path: `${shots}/stage1-mobile.png` })
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (overflow) fail('mobile page scrolls sideways')
  ok('mobile: button and notice fit, no sideways scroll')

  /* Admin */
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Stage/ }).waitFor()
  ok('signed in with 2FA')

  await page.getByRole('link', { name: 'Statistics' }).click()
  await page.getByRole('heading', { name: 'Statistics' }).waitFor()
  await page.getByRole('heading', { name: 'Visitors per day' }).waitFor()
  await page.getByText('/services').first().waitFor()
  if (shots) await page.screenshot({ path: `${shots}/stage1-statistics.png`, fullPage: true })
  ok('Statistics page shows visitors, pages and sources')

  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByText('WhatsApp button', { exact: true }).waitFor()
  await page.getByLabel('Show the WhatsApp button').uncheck()
  if (shots) await page.screenshot({ path: `${shots}/stage1-settings.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save settings' }).click()
  await page.getByText('Settings saved').waitFor()
  // A new visitor (browsers may keep public content for up to 60 seconds).
  const fresh = await browser.newPage({ userAgent })
  await fresh.goto(`${base}/contact`)
  await fresh.getByRole('heading', { level: 1 }).waitFor()
  await fresh.waitForTimeout(800)
  if (await fresh.getByRole('link', { name: 'Chat on WhatsApp' }).count()) fail('WhatsApp button still shown after switching off')
  ok('switching the WhatsApp button off in Settings hides it on the website')

  await page.getByRole('link', { name: 'Backups' }).click()
  await page.getByRole('heading', { name: 'Backups' }).waitFor()
  await page.getByRole('button', { name: 'Create backup' }).first().click()
  await page.getByLabel('Confirm your password').fill('wrong-password')
  await page.getByRole('button', { name: 'Download' }).click()
  await page.getByText('The password is not correct.').waitFor()
  await page.getByLabel('Confirm your password').fill(password)
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download' }).click()])
  const file = await download.path()
  const raw = readFileSync(file)
  const sql = (raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString('utf8')
  if (!sql.includes('CREATE TABLE') || !sql.includes('site_settings')) fail('backup file is not a database dump')
  if (shots) await page.screenshot({ path: `${shots}/stage1-backups.png` })
  ok(`database backup downloaded (${download.suggestedFilename()}, ${Math.round(sql.length / 1024)} KB of SQL)`)

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${email}')->delete();` +
        `App\\Models\\JobPosition::whereKey(${jobId})->forceDelete();` +
        `foreach (json_decode(base64_decode('${original}'), true) as $k => $v) { App\\Models\\SiteSetting::where('key',$k)->first()?->update(['value' => $v]); }` +
        `App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
