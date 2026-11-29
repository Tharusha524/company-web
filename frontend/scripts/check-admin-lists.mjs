// End-to-end check of Team, Testimonials (approval) and Redirects with a TEMPORARY super admin. Cleans up afterwards.
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const shots = process.argv[3]
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const tinker = (c) => execFileSync('E:/dev-tools/php84/php.exe', ['artisan', 'tinker', '--execute', c], { cwd: backend, encoding: 'utf8' }).trim()
const SECRET = 'JBSWY3DPEHPK3PXP'
function totp() {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of SECRET) bits += a.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const ctr = Buffer.alloc(8)
  ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', key).update(ctr).digest()
  const o = h[h.length - 1] & 0xf
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

const email = 'e2e-lists@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Lists Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
const ok = (m) => console.log('✔', m)
const dialog = () => page.getByRole('dialog')
try {
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(totp())
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Lists/ }).waitFor()
  ok('signed in')

  // Team
  await page.getByRole('link', { name: 'Team', exact: true }).click()
  await page.getByRole('button', { name: 'Add team member' }).click()
  await dialog().getByLabel('Full name').fill('E2E Team Member')
  await dialog().getByLabel('Job title').fill('Software Engineer')
  await dialog().getByText('Show on website').click()
  await dialog().getByRole('button', { name: 'Save' }).click()
  await page.getByText('Team member added.').waitFor()
  ok('team member added')

  // Testimonials: add (with consent) → approve → show
  await page.getByRole('link', { name: 'Testimonials' }).click()
  await page.getByRole('button', { name: 'Add testimonial' }).click()
  await dialog().getByLabel(/Quote/).fill('The POS system made our checkout much faster.')
  await dialog().getByLabel('Customer name').fill('E2E Customer')
  await dialog().getByText('Customer consent recorded').click()
  await dialog().getByRole('button', { name: 'Save' }).click()
  await page.getByText('Testimonial added.').waitFor()
  await page.getByRole('row', { name: /E2E Customer/ }).getByText('pending').waitFor()
  await page.getByRole('row', { name: /E2E Customer/ }).getByRole('button', { name: 'Approve' }).click()
  await page.getByText(/Approved\./).waitFor()
  await page.getByRole('row', { name: /E2E Customer/ }).getByRole('button').first().click()
  await dialog().getByText('Show on website (after approval)').click()
  await dialog().getByRole('button', { name: 'Save' }).click()
  await page.getByText('Saved.').waitFor()
  const publicT = await page.evaluate(async () => (await (await fetch('/api/v1/testimonials')).json()).data.map((t) => t.author_name))
  ok(`testimonial approved and shown; public testimonials: ${publicT.join(', ')}`)
  if (shots) await page.screenshot({ path: `${shots}/testimonials.png` })

  // Redirect, then visit the old address on the public site
  await page.getByRole('link', { name: 'Redirects' }).click()
  await page.getByRole('button', { name: 'Add redirect' }).click()
  await dialog().getByLabel('Old address').fill('/e2e-old-bizos')
  await dialog().getByLabel('New address').fill('/products/bizos')
  await dialog().getByRole('button', { name: 'Save' }).click()
  await page.getByText('Redirect added.').waitFor()
  await page.goto(`${base}/e2e-old-bizos`)
  await page.waitForURL('**/products/bizos')
  ok(`visiting /e2e-old-bizos landed on ${new URL(page.url()).pathname}`)
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${email}')->delete(); App\\Models\\TeamMember::where('name','E2E Team Member')->forceDelete(); App\\Models\\Testimonial::where('author_name','E2E Customer')->forceDelete(); App\\Models\\Redirect::where('from_path','/e2e-old-bizos')->delete(); App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
