// End-to-end check for Sinhala/Tamil: switch a language on, translate content and a
// website text in the admin, then see the website change language. Restores everything.
// Usage: node scripts/check-languages.mjs [baseUrl] [screenshotDir]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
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

const email = 'e2e-lang@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Lang Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
const before = tinker(`echo base64_encode(json_encode(['locales'=>App\\Models\\SiteSetting::where('key','general.locales')->first()->value,'texts'=>App\\Models\\SiteSetting::where('key','site.texts')->first()->value,'erp'=>App\\Models\\Product::where('slug','erp')->first()->getTranslations('name')]));`)

const SI_NAME = 'ERP පද්ධතිය'
const SI_TITLE = 'ඔබේ දෛනික කටයුතු සඳහා මෘදුකාංග'
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  // Each code works once: wait for a fresh 30-second window so a recent run's code is not reused.
  await page.waitForTimeout(30000 - (Date.now() % 30000) + 500)
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Lang/ }).waitFor()

  // 1. Switch Sinhala on
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByLabel(/Offer the website in Sinhala/).check()
  await page.getByRole('button', { name: 'Save settings' }).click()
  await page.getByText('Settings saved').waitFor()
  ok('Sinhala switched on in Settings')

  // 2. Translate the ERP product name
  await page.getByRole('link', { name: 'Translations' }).click()
  await page.getByRole('heading', { name: 'Translations' }).waitFor()
  await page.getByPlaceholder('Find a text').fill('ERP System')
  const erpId = tinker(`echo App\\Models\\Product::where('slug','erp')->value('id');`)
  const nameBox = page.locator(`[id="tr-c-products-${erpId}-name-"]`)
  await nameBox.fill(SI_NAME)
  if (shots) await page.screenshot({ path: `${shots}/lang-translations.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save translations' }).click()
  await page.getByText(/Saved 1 translation/).waitFor()
  ok('translated the ERP product name')

  // 3. Translate the Products page heading (Website texts, Sinhala tab)
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Website texts' }).click()
  await page.getByRole('tab', { name: /Sinhala/ }).click()
  await page.getByLabel('Main heading').first().fill(SI_TITLE)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Saved — the website is updated.').waitFor()
  ok('translated the Products page heading in Website texts')

  // 4. Website in Sinhala
  const pub = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  pub.on('pageerror', (e) => errors.push(e.message))
  await pub.goto(`${base}/products`)
  await pub.getByText('ERP System').first().waitFor()
  await pub.getByRole('button', { name: /Language: English/ }).click()
  await pub.getByRole('menuitemradio', { name: 'සිංහල' }).click()
  await pub.getByRole('heading', { level: 1, name: SI_TITLE }).waitFor()
  await pub.getByText(SI_NAME).first().waitFor()
  const lang = await pub.evaluate(() => document.documentElement.lang)
  if (lang !== 'si') fail(`html lang is ${lang}`)
  if (shots) await pub.screenshot({ path: `${shots}/lang-products-si.png` })
  ok('website switched to Sinhala (heading + product name), html lang="si"')
  await pub.getByRole('link', { name: 'Services' }).first().click()
  await pub.getByRole('heading', { level: 1 }).waitFor()
  ok('untranslated pages still show in English')
  await pub.reload()
  await pub.goto(`${base}/products`)
  await pub.getByRole('heading', { level: 1, name: SI_TITLE }).waitFor()
  ok('language is remembered after reloading')

  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 } })
  await mobile.goto(`${base}/products?lang=si`)
  await mobile.getByRole('heading', { level: 1, name: SI_TITLE }).waitFor()
  await mobile.getByRole('button', { name: 'Open menu' }).click()
  await mobile.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'English' }).click()
  await mobile.getByRole('heading', { level: 1, name: 'Software that runs your daily operations' }).waitFor()
  ok('a ?lang=si link opens in Sinhala; the mobile menu switches back to English')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(
    tinker(
      `$b = json_decode(base64_decode('${before}'), true); App\\Models\\User::where('email','${email}')->delete();` +
        `App\\Models\\SiteSetting::where('key','general.locales')->first()->update(['value'=>$b['locales']]);` +
        `App\\Models\\SiteSetting::where('key','site.texts')->first()->update(['value'=>$b['texts']]);` +
        `$p = App\\Models\\Product::where('slug','erp')->first(); $p->replaceTranslations('name', $b['erp']); $p->save();` +
        `App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
