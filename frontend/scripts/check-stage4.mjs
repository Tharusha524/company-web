// End-to-end check for Stage 4: chat assistant (free FAQ mode — no API key), partner page with
// its application form, form builder, approval workflow, and AI buttons hidden without a key.
// Uses a TEMPORARY 2FA super admin and removes everything it creates.
// Usage: node scripts/check-stage4.mjs [baseUrl] [screenshotDir]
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

const email = 'e2e-stage4@dio.test'
const partnerEmail = `e2e-partner-${Date.now()}@example.lk`
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Stage Four','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
const partnerStatus = tinker(`echo App\\Models\\Page::where('slug','partners')->value('status');`)
tinker(`App\\Models\\Page::where('slug','partners')->update(['status'=>'published','published_at'=>now()->subMinute()]); App\\Support\\ContentCache::flush(); echo 'ok';`)
const reviewId = tinker(`$j = App\\Models\\JobPosition::create(['title'=>['en'=>'E2E Waiting Job'],'slug'=>'e2e-waiting-job','status'=>'review','employment_type'=>'full_time']); echo $j->id;`)

const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
try {
  const pub = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  pub.on('pageerror', (e) => errors.push(e.message))
  await pub.addInitScript(() => localStorage.setItem('dio-consent', 'necessary'))

  /* Chat assistant (free mode) */
  await pub.goto(`${base}/`)
  await pub.getByRole('button', { name: 'Open the chat assistant' }).click()
  const chat = pub.getByRole('dialog', { name: 'DIO assistant' })
  await chat.getByRole('button', { name: 'Do you train our staff?' }).click()
  await chat.getByText(/trains your staff/).waitFor()
  await chat.getByLabel('Type your question…').fill('xyzzy plugh')
  await chat.getByRole('button', { name: 'Send' }).click()
  await chat.getByText('I could not find an answer').waitFor()
  if (shots) await pub.screenshot({ path: `${shots}/stage4-assistant.png` })
  ok('chat assistant answers from the FAQ (no API key) and points to people when it cannot')
  await pub.keyboard.press('Escape')

  /* Partner page + its form */
  await pub.goto(`${base}/partners`)
  await pub.getByRole('heading', { level: 1, name: 'Become a partner' }).waitFor()
  const form = pub.getByRole('form', { name: 'Apply to become a partner' })
  await form.getByLabel('Your name').fill('E2E Partner')
  await form.getByLabel('Company name').fill('E2E IT Shop')
  await form.getByLabel('Email').fill(partnerEmail)
  await form.getByLabel('Phone').fill('0771234567')
  await form.getByLabel('City or area').fill('Kandy')
  await form.getByLabel('How would you like to work with us?').selectOption({ index: 1 })
  await form.getByRole('checkbox').last().check()
  if (shots) await pub.screenshot({ path: `${shots}/stage4-partners.png`, fullPage: true })
  await pub.waitForTimeout(3000)
  await form.getByRole('button', { name: 'Send application' }).click()
  await pub.getByText('Our partnership team will contact you soon').waitFor()
  ok('partner page shows the application form and it sends')

  /* Admin */
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForTimeout(30000 - (Date.now() % 30000) + 500)
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Stage/ }).waitFor()

  await page.getByText(/Waiting for your approval/).waitFor()
  await page.getByRole('link', { name: /E2E Waiting Job/ }).click()
  await page.getByText('This is waiting for your approval').waitFor()
  await page.getByRole('button', { name: 'Send back' }).click()
  await page.getByLabel(/What should be changed/).fill('Please add the salary range')
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click()
  await page.getByText('Sent back to draft').waitFor()
  ok('approval: the dashboard lists waiting content and the approver sends it back with a note')

  await page.getByRole('link', { name: 'Forms', exact: true }).click()
  await page.getByRole('link', { name: 'Partner applications' }).click()
  await page.getByRole('tab', { name: 'Answers' }).click()
  await page.getByText('E2E IT Shop').waitFor()
  ok('the partner application is in Forms → Answers')

  await page.getByRole('link', { name: 'All forms' }).click()
  await page.getByRole('button', { name: 'New form' }).click()
  await page.getByLabel('Name (for staff)').fill('E2E Seminar')
  await page.getByLabel('Title (shown to visitors)').fill('Join our free seminar')
  await page.getByRole('button', { name: 'Add field' }).click()
  await page.getByLabel('Field 3 question').fill('Number of seats')
  await page.getByLabel('Field 3 type').selectOption('select')
  await page.getByLabel('Field 3 choices').fill('1, 2, 3')
  if (shots) await page.screenshot({ path: `${shots}/stage4-form-builder.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save form' }).click()
  await page.getByText('Form saved.').waitFor()
  const fresh = await browser.newPage()
  await fresh.goto(`${base}/forms/e2e-seminar`)
  await fresh.getByLabel('Number of seats').waitFor()
  ok('a new form built in the admin appears at /forms/e2e-seminar')

  /* AI is switched off without a key */
  await page.getByRole('link', { name: 'Translations' }).click()
  await page.getByRole('heading', { name: 'Translations' }).waitFor()
  await page.waitForTimeout(800)
  if (await page.getByText(/AI translate/).count()) fail('AI buttons are shown although no API key is set')
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Settings' }).click()
  await page.getByText('AI is not connected').waitFor()
  ok('AI buttons stay hidden and Settings explains how to switch AI on')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${email}')->delete();` +
        `App\\Models\\JobPosition::withTrashed()->whereKey(${reviewId})->forceDelete();` +
        `App\\Models\\Form::where('slug','e2e-seminar')->delete();` +
        `$ids = App\\Models\\FormSubmission::where('email','${partnerEmail}')->pluck('lead_id'); App\\Models\\FormSubmission::where('email','${partnerEmail}')->delete(); App\\Models\\Lead::whereIn('id',$ids->filter())->delete();` +
        `App\\Models\\Page::where('slug','partners')->update(['status'=>'${partnerStatus || 'draft'}']);` +
        `App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
