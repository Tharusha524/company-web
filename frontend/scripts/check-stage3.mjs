// End-to-end check for Stage 3: staff adds a customer → the customer sets a password and
// signs in to the portal → sees systems, documents, invoices → asks for support → staff
// replies → customer books training; plus the public help centre. Removes everything after.
// Usage: node scripts/check-stage3.mjs [baseUrl] [screenshotDir]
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

const staffEmail = 'e2e-support@dio.test'
const staffPassword = `Aa1!${randomBytes(12).toString('hex')}`
const customerEmail = `e2e-customer-${Date.now()}@example.lk`
const customerPassword = 'Portal-pass-2026'
tinker(`App\\Models\\User::where('email','${staffEmail}')->delete(); $u = App\\Models\\User::create(['name'=>'Support Tester','email'=>'${staffEmail}','password'=>'${staffPassword}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
tinker(`App\\Models\\HelpArticle::withTrashed()->where('slug','e2e-print-report')->forceDelete(); App\\Models\\HelpArticle::create(['title'=>['en'=>'E2E: How to print the daily report'],'slug'=>'e2e-print-report','summary'=>['en'=>'Print the end-of-day sales report.'],'body'=>['en'=>'<p>Open <strong>Reports</strong> and press Print.</p>'],'product_id'=>App\\Models\\Product::where('slug','supermarket-pos')->value('id'),'status'=>'published','published_at'=>now()->subMinute()]); App\\Support\\ContentCache::flush(); echo 'ok';`)

const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
try {
  /* Staff: add the customer */
  const admin = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  admin.on('pageerror', (e) => errors.push(e.message))
  await admin.goto(`${base}/admin/login`)
  await admin.getByLabel('Email').fill(staffEmail)
  await admin.getByLabel('Password', { exact: true }).fill(staffPassword)
  await admin.getByRole('button', { name: 'Sign in' }).click()
  await admin.waitForTimeout(30000 - (Date.now() % 30000) + 500) // a fresh 2FA code
  await admin.getByLabel('Authentication code').fill(totp(SECRET))
  await admin.getByRole('button', { name: 'Verify' }).click()
  await admin.getByRole('heading', { name: /Welcome, Support/ }).waitFor()

  await admin.getByRole('link', { name: 'Customers', exact: true }).click()
  await admin.getByRole('button', { name: 'Add customer' }).click()
  await admin.getByLabel('Company name').fill('E2E Super Mart')
  await admin.getByLabel('Contact person').fill('Kamal Perera')
  await admin.getByLabel('Email').fill(customerEmail)
  await admin.getByLabel('Phone (optional)').fill('0771234567')
  await admin.getByRole('button', { name: 'Add and send invitation' }).click()
  await admin.getByText('an invitation to set their password was emailed').waitFor()
  ok('staff added a customer (invitation emailed)')

  await admin.getByRole('tab', { name: /Systems/ }).click()
  await admin.locator('#s-new-product').selectOption({ label: 'Supermarket POS' })
  await admin.locator('#s-new-name').fill('POS — Main branch')
  await admin.locator('#s-new-renew').fill('2027-06-30')
  await admin.getByRole('button', { name: 'Add system' }).click()
  await admin.getByText('System added.').waitFor()
  await admin.getByRole('tab', { name: /Documents/ }).click()
  await admin.getByLabel('Title').fill('Support agreement')
  await admin.getByLabel(/File \(PDF/).setInputFiles({ name: 'agreement.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') })
  await admin.getByRole('button', { name: 'Upload' }).click()
  await admin.getByText('Document shared.').waitFor()
  await admin.getByRole('tab', { name: /Invoices/ }).click()
  await admin.getByLabel('Title').fill('Annual support 2027')
  await admin.getByLabel('Item 1 description').fill('Support and updates')
  await admin.getByLabel('Item 1 unit price (LKR)').fill('45000')
  await admin.getByRole('button', { name: 'Create and email invoice' }).click()
  await admin.getByText('Invoice created and emailed').waitFor()
  if (shots) await admin.screenshot({ path: `${shots}/stage3-admin-customer.png`, fullPage: true })
  ok('staff added a system, a document and an invoice')

  /* Customer: set the password (token as in the invitation email) and sign in */
  const token = tinker(`$c = App\\Models\\Customer::where('email','${customerEmail}')->first(); echo Password::broker('customers')->createToken($c);`)
  const portal = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  portal.on('pageerror', (e) => errors.push(e.message))
  await portal.goto(`${base}/portal/reset-password?token=${token}&email=${encodeURIComponent(customerEmail)}`)
  await portal.getByLabel('New password').fill(customerPassword)
  await portal.getByLabel('Type it again').fill(customerPassword)
  await portal.getByRole('button', { name: 'Save password' }).click()
  await portal.getByRole('link', { name: 'Sign in' }).click()
  await portal.getByLabel('Email').fill(customerEmail)
  await portal.getByLabel('Password').fill(customerPassword)
  await portal.getByRole('button', { name: 'Sign in' }).click()
  await portal.getByRole('heading', { name: 'Hello, Kamal' }).waitFor()
  await portal.getByText('POS — Main branch').waitFor()
  await portal.getByText('LKR 45,000.00').first().waitFor()
  if (shots) await portal.screenshot({ path: `${shots}/stage3-portal-dashboard.png`, fullPage: true })
  ok('customer set a password, signed in and sees their system and unpaid invoice')

  await portal.getByRole('link', { name: 'Documents' }).click()
  await portal.getByText('Support agreement').waitFor()
  const [dl] = await Promise.all([portal.waitForEvent('download'), portal.getByRole('link', { name: 'Download' }).click()])
  if (dl.suggestedFilename() !== 'agreement.pdf') fail(`document download name ${dl.suggestedFilename()}`)
  await portal.getByRole('link', { name: 'Invoices' }).click()
  await portal.getByText('Annual support 2027').waitFor()
  ok('customer downloads the shared document and sees the invoice')

  /* Support conversation */
  await portal.getByRole('link', { name: 'Support' }).click()
  await portal.getByRole('link', { name: 'New request' }).click()
  await portal.getByLabel(/What is the problem/).fill('E2E printer does not print bills')
  await portal.getByLabel('How urgent?').selectOption('high')
  await portal.getByLabel('Tell us more').fill('Since this morning the receipt printer prints nothing.')
  await portal.getByRole('button', { name: 'Send request' }).click()
  await portal.getByRole('heading', { name: /E2E printer does not print bills/ }).waitFor()
  ok('customer opened a support request')

  await admin.getByRole('link', { name: 'Support tickets' }).click()
  await admin.getByRole('link', { name: /E2E printer does not print bills/ }).click()
  await admin.getByLabel(/Reply to Kamal/).fill('Please switch the printer off and on, then try again.')
  await admin.getByRole('button', { name: 'Send reply' }).click()
  await admin.getByText('Please switch the printer off and on').waitFor()
  await admin.waitForFunction(() => document.querySelector('#reply')?.value === '')
  await admin.getByLabel('Private note', { exact: true }).check()
  await admin.getByLabel(/Private note \(only staff/).fill('E2E secret staff note')
  await admin.getByRole('button', { name: 'Save note' }).click()
  await admin.getByText('E2E secret staff note').waitFor()
  if (shots) await admin.screenshot({ path: `${shots}/stage3-admin-ticket.png`, fullPage: true })
  ok('staff replied and added a private note')

  await portal.reload()
  await portal.getByText('Please switch the printer off and on').waitFor()
  if (await portal.getByText('E2E secret staff note').count()) fail('customer can see the private note')
  await portal.getByLabel('Your reply').fill('That fixed it, thanks!')
  await portal.getByRole('button', { name: 'Send reply' }).click()
  await portal.getByText('That fixed it, thanks!').waitFor()
  await portal.getByRole('button', { name: /close it/ }).click()
  await portal.getByText('Closed', { exact: true }).waitFor()
  ok('customer sees the reply (not the private note), replies and closes the request')

  /* Training */
  await portal.getByRole('link', { name: 'Training' }).click()
  await portal.getByRole('group', { name: 'Day' }).getByRole('button').first().click().catch(async () => {
    await portal.locator('fieldset').first().getByRole('button').first().click()
  })
  await portal.locator('fieldset').nth(1).getByRole('button').first().click()
  await portal.getByRole('button', { name: /^Book / }).click()
  await portal.getByText(/Booked for/).waitFor()
  if (shots) await portal.screenshot({ path: `${shots}/stage3-portal-training.png`, fullPage: true })
  ok('customer booked a training session')

  /* Help centre */
  const pub = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await pub.goto(`${base}/help`)
  await pub.getByRole('heading', { name: 'E2E: How to print the daily report' }).click()
  await pub.getByText('and press Print').waitFor()
  if (shots) await pub.screenshot({ path: `${shots}/stage3-help.png`, fullPage: true })
  ok('help centre lists the guide and opens it')

  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 } })
  await mobile.goto(`${base}/portal/login`)
  await mobile.getByLabel('Email').waitFor()
  const over = await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  if (over) fail('portal sign-in scrolls sideways on a phone')
  ok('portal fits on a phone')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${staffEmail}')->delete();` +
        `$c = App\\Models\\Customer::where('email','${customerEmail}')->first(); if ($c) { foreach ($c->documents as $d) { Storage::disk('local')->delete($d->path); } foreach (App\\Models\\TicketMessage::whereIn('ticket_id', $c->tickets()->pluck('id'))->get() as $m) { if ($m->attachment_path) Storage::disk('local')->delete($m->attachment_path); } App\\Models\\Booking::where('customer_id',$c->id)->delete(); $c->delete(); }` +
        `DB::table('customer_password_reset_tokens')->where('email','${customerEmail}')->delete();` +
        `App\\Models\\HelpArticle::withTrashed()->where('slug','e2e-print-report')->forceDelete(); App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
