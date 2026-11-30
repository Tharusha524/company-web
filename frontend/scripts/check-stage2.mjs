// End-to-end check for Stage 2: demo booking calendar, booking link, pricing plans,
// product finder quiz, product video + brochure, sales pipeline and bookings in the admin.
// Uses a TEMPORARY 2FA super admin and removes everything it creates.
// Usage: node scripts/check-stage2.mjs [baseUrl] [screenshotDir]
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

const email = 'e2e-stage2@dio.test'
const visitor = `e2e-visitor-${Date.now()}@example.lk`
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Sales Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
// Product page extras for ERP: a video link and a PDF brochure (restored afterwards).
const erp = JSON.parse(tinker(`$p = App\\Models\\Product::where('slug','erp')->first(); echo json_encode(['id'=>$p->id,'video'=>$p->video_url,'brochure'=>$p->brochure_id,'status'=>$p->status]);`))
const pdfId = tinker(`Storage::disk('public')->put('media/e2e-brochure.pdf', "%PDF-1.4\\n%%EOF"); $m = App\\Models\\Media::create(['disk'=>'public','directory'=>'media','filename'=>'e2e-brochure.pdf','original_name'=>'ERP brochure.pdf','mime_type'=>'application/pdf','extension'=>'pdf','size'=>14]); App\\Models\\Product::whereKey(${erp.id})->update(['video_url'=>'https://www.youtube.com/watch?v=dQw4w9WgXcQ','brochure_id'=>$m->id]); App\\Support\\ContentCache::flush(); echo $m->id;`)

const browser = await chromium.launch({ channel: 'chrome' })
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
const errors = []
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
try {
  const pub = await browser.newPage({ viewport: { width: 1440, height: 900 }, userAgent })
  pub.on('pageerror', (e) => errors.push(e.message))
  await pub.addInitScript(() => localStorage.setItem('dio-consent', 'necessary'))

  /* Demo booking */
  await pub.goto(`${base}/`)
  await pub.getByRole('link', { name: 'Book a demo' }).first().click()
  await pub.getByRole('heading', { name: 'Pick a time for your free demo' }).waitFor()
  ok('header "Book a demo" opens the calendar')
  const dayGroup = pub.getByRole('radiogroup', { name: 'Choose a day' })
  await dayGroup.getByRole('radio').first().click()
  await pub.getByRole('radiogroup', { name: 'Choose a time' }).getByRole('radio').first().click()
  await pub.getByRole('radio', { name: 'At my business' }).click()
  await pub.getByLabel('Which product would you like to see?').selectOption('erp')
  await pub.getByLabel('Full name').fill('E2E Demo Customer')
  await pub.getByLabel('Phone').fill('0771234567')
  await pub.getByLabel('Email').fill(visitor)
  await pub.getByRole('textbox', { name: /^Company/ }).fill('E2E Stores')
  await pub.getByLabel(/business address/).fill('12 Main Street, Gampaha')
  await pub.getByRole('checkbox').check()
  if (shots) await pub.screenshot({ path: `${shots}/stage2-booking.png`, fullPage: true })
  await pub.waitForTimeout(3000) // the anti-spam timer needs a few seconds, like a real visitor
  await pub.getByRole('button', { name: 'Confirm my demo' }).click()
  await pub.getByRole('heading', { name: 'You are booked in!' }).waitFor()
  ok('demo booked from the calendar')
  await pub.getByRole('link', { name: 'View or cancel the booking' }).click()
  await pub.getByText('Your demo is booked').waitFor()
  if (shots) await pub.screenshot({ path: `${shots}/stage2-manage.png` })
  ok('private booking link shows the booking')

  /* Product page: video + brochure */
  await pub.goto(`${base}/products/erp`)
  await pub.getByRole('heading', { name: /Watch ERP System/ }).waitFor()
  const iframesBefore = await pub.locator('iframe').count()
  if (iframesBefore !== 0) fail('video loaded before pressing play')
  await pub.getByRole('button', { name: /Play video/ }).click()
  await pub.locator('iframe[src*="youtube-nocookie.com/embed/dQw4w9WgXcQ"]').waitFor({ state: 'attached' })
  ok('video loads only after pressing play (privacy-friendly YouTube)')
  await pub.getByRole('button', { name: 'Download brochure' }).click()
  const dlg = pub.getByRole('dialog')
  await dlg.getByLabel('Full name').fill('E2E Demo Customer')
  await dlg.getByLabel('Email').fill(visitor)
  await dlg.getByRole('checkbox').check()
  await pub.waitForTimeout(3000)
  await dlg.getByRole('button', { name: 'Download the brochure' }).click()
  await dlg.getByText('Your download has started').waitFor()
  ok('brochure downloads after leaving details')
  await pub.keyboard.press('Escape')

  /* Quiz */
  await pub.goto(`${base}/products`)
  await pub.getByRole('link', { name: /Take the 1-minute quiz/ }).click()
  await pub.getByRole('button', { name: 'Gym or fitness centre' }).click()
  await pub.getByRole('button', { name: 'Member check-ins and payments' }).click()
  await pub.getByRole('button', { name: '1 to 10' }).click()
  await pub.getByRole('heading', { name: 'Our recommendation for you' }).waitFor()
  await pub.getByText('Best match').waitFor()
  const best = await pub.locator('article').first().getByRole('heading').innerText()
  if (!/Gym/.test(best)) fail(`quiz suggested "${best}" for a gym`)
  if (shots) await pub.screenshot({ path: `${shots}/stage2-quiz.png`, fullPage: true })
  ok(`quiz suggests "${best}" for a gym`)

  /* Admin */
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Sales/ }).waitFor()

  await page.getByRole('link', { name: 'Sales pipeline' }).click()
  await page.getByRole('heading', { name: 'Sales pipeline' }).waitFor()
  const demoColumn = page.getByRole('region', { name: 'Demo' })
  await demoColumn.getByText('E2E Demo Customer').waitFor()
  ok('pipeline: the booking created one lead, already in the "Demo" column')
  await demoColumn.getByText('E2E Demo Customer').click()
  const drawer = page.getByRole('dialog', { name: 'Customer' })
  await drawer.getByText('Downloaded brochure: ERP System').waitFor()
  await drawer.getByText(/Demo booked for/).waitFor()
  await drawer.getByLabel('Stage').selectOption('proposal')
  await drawer.getByLabel('New note').fill('Sent proposal by email')
  await drawer.getByRole('button', { name: 'Add' }).click()
  await drawer.getByText('Sent proposal by email').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/stage2-pipeline.png` })
  await page.keyboard.press('Escape')
  await page.getByRole('region', { name: 'Proposal sent' }).getByText('E2E Demo Customer').waitFor()
  ok('pipeline: history shows booking + brochure; moved to "Proposal sent" with a note')

  await page.getByRole('link', { name: 'Bookings' }).click()
  await page.getByText('E2E Demo Customer').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/stage2-bookings.png` })
  ok('Bookings page lists the demo')

  await page.getByRole('link', { name: 'Pricing plans' }).click()
  await page.getByRole('button', { name: /Add pricing plan/i }).click()
  await page.getByLabel('Product').selectOption({ label: 'BizOS' })
  await page.getByLabel('Plan name').fill('E2E Starter')
  await page.getByLabel('Price', { exact: true }).fill('LKR 4,500')
  await page.getByLabel('Paid').selectOption('month')
  await page.getByLabel('What is included').fill('Daily sales on your phone\nOne branch')
  await page.getByLabel(/Most popular/).check()
  await page.getByRole('button', { name: /^Save/ }).click()
  await page.getByText('E2E Starter').waitFor()
  ok('pricing plan added in the admin')

  const fresh = await browser.newPage({ userAgent })
  await fresh.goto(`${base}/pricing?product=bizos`)
  await fresh.getByRole('heading', { name: 'E2E Starter' }).waitFor()
  await fresh.getByText('per month').waitFor()
  if (shots) await fresh.screenshot({ path: `${shots}/stage2-pricing.png`, fullPage: true })
  ok('Pricing page shows the plan')

  await page.getByRole('link', { name: 'Product finder' }).click()
  await page.getByLabel('Question').first().waitFor()
  ok('Product finder editor loads the questions')

  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByText('Demo booking', { exact: true }).waitFor()
  ok('Settings has the demo booking hours')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${email}')->delete();` +
        `$ids = App\\Models\\Lead::where('email','${visitor}')->pluck('id'); App\\Models\\SubmissionNote::where('notable_type', App\\Models\\Lead::class)->whereIn('notable_id',$ids)->delete();` +
        `App\\Models\\Booking::where('email','${visitor}')->delete(); App\\Models\\BrochureRequest::where('email','${visitor}')->delete(); App\\Models\\Lead::whereIn('id',$ids)->delete();` +
        `App\\Models\\Plan::where('name->en','E2E Starter')->delete();` +
        `App\\Models\\Product::whereKey(${erp.id})->update(['video_url'=>${erp.video ? `'${erp.video}'` : 'null'},'brochure_id'=>${erp.brochure ?? 'null'}]);` +
        `App\\Models\\Media::whereKey(${pdfId})->delete(); Storage::disk('public')->delete('media/e2e-brochure.pdf');` +
        `App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
