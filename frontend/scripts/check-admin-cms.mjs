// End-to-end check of the admin CMS (editor, inbox, media) with a TEMPORARY 2FA-enabled super admin.
// Usage: node scripts/check-admin-cms.mjs [baseUrl] [screenshotDir]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

const email = 'e2e-cms@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'CMS Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
const enquiryId = tinker(`echo App\\Models\\ContactEnquiry::create(['name'=>'CMS Check Visitor','email'=>'cms-check@example.com','phone'=>'+94 77 000 0000','message'=>'Testing the admin inbox flow end to end.'])->id;`)
const originalTagline = tinker(`echo json_encode(App\\Models\\Product::where('slug','bizos')->first()->getTranslations('tagline'));`)

const img = join(mkdtempSync(join(tmpdir(), 'img-')), 'office.png')
writeFileSync(img, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
const ok = (msg) => console.log('✔', msg)
try {
  // Sign in with 2FA
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, CMS/ }).waitFor()
  ok('signed in with 2FA')

  // Products list → edit BizOS
  await page.getByRole('link', { name: 'Products', exact: true }).click()
  await page.getByRole('link', { name: 'BizOS', exact: true }).click()
  await page.getByLabel('Tagline').fill('Your daily business numbers at a glance')
  if (shots) await page.screenshot({ path: `${shots}/editor.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Published — the website is updated.').waitFor()
  const publicTagline = await page.evaluate(async () => (await (await fetch('/api/v1/products/bizos')).json()).data.tagline)
  ok(`edited published product; public API tagline = "${publicTagline}"`)

  // New draft service → placeholder publish is blocked → trash
  await page.goto(`${base}/admin/content/services/new`)
  await page.getByLabel('Service name').fill('E2E Temporary Service')
  ok(`slug auto-generated: ${await page.locator('#f-slug').inputValue()}`)
  await page.getByLabel('Summary').fill('[ADD APPROVED SUMMARY]')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await page.getByText('Saved as draft.').waitFor()
  ok('draft saved')
  await page.getByRole('button', { name: 'Publish' }).click()
  await page.getByText(/Replace these placeholders before publishing/).first().waitFor()
  ok('publishing with a placeholder was blocked')
  await page.getByRole('button', { name: 'Move to trash' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Move to trash' }).click()
  await page.waitForURL('**/admin/content/services')
  ok('moved to trash')

  // Inbox: status + note
  await page.goto(`${base}/admin/inbox/enquiries`)
  await page.getByRole('link', { name: /CMS Check Visitor/ }).click()
  await page.waitForURL(/\/admin\/inbox\/enquiries\/\d+/)
  await page.getByRole('combobox', { name: 'Status' }).selectOption('in_progress')
  await page.getByText('In progress', { exact: false }).first().waitFor()
  await page.getByLabel('Add a note').fill('Called the customer — visit booked.')
  await page.getByRole('button', { name: 'Add note' }).click()
  await page.getByText('Called the customer — visit booked.').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/inbox.png`, fullPage: true })
  ok('enquiry moved to In progress and a note was added')

  // Media: upload + delete
  await page.goto(`${base}/admin/media`)
  await page.getByLabel('Upload files').setInputFiles(img)
  await page.getByText('office.png').first().waitFor()
  ok('image uploaded')
  await page.getByRole('button', { name: 'Delete file' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await page.getByText('Select a file to see details.').waitFor()
  ok('image deleted')
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${email}')->delete();` +
        `App\\Models\\ContactEnquiry::where('id',${enquiryId})->each(fn($e)=>[$e->notes()->delete(),$e->delete()]);` +
        `App\\Models\\Service::withTrashed()->where('slug','e2e-temporary-service')->forceDelete();` +
        `$p = App\\Models\\Product::where('slug','bizos')->first(); $p->setTranslations('tagline', json_decode('${originalTagline}', true) ?: []); $p->saveQuietly(); App\\Support\\ContentCache::flush();` +
        `echo 'cleaned up';`,
    ),
  )
}
