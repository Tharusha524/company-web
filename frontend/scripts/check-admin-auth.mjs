// End-to-end check of admin sign-in + mandatory 2FA setup + 2FA challenge with a TEMPORARY super admin.
// Usage: node scripts/check-admin-auth.mjs [baseUrl] [screenshotDir]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const shots = process.argv[3]
const php = 'E:/dev-tools/php84/php.exe'
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const tinker = (code) => execFileSync(php, ['artisan', 'tinker', '--execute', code], { cwd: backend, encoding: 'utf8' }).trim()

/** RFC 6238 TOTP (SHA1, 6 digits, 30 s) from a base32 secret. */
function totp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)))
  const h = createHmac('sha1', key).update(counter).digest()
  const o = h[h.length - 1] & 0xf
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

const email = 'e2e-admin@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'E2E Admin','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); echo 'ok';`)

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
try {
  // 1. Sign in → forced 2FA setup
  await page.goto(`${base}/admin`)
  await page.waitForURL('**/admin/login')
  if (shots) await page.screenshot({ path: `${shots}/login.png` })
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Secure your account').waitFor()
  console.log('1. signed in → 2FA setup required: yes')

  // 2. Confirm password, read the key, enter a real TOTP code
  await page.getByLabel('Confirm your password').fill(password)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByAltText('Two-factor QR code').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/2fa-setup.png` })
  await page.getByText('Can’t scan? Enter the key manually').click()
  const secret = (await page.locator('details code').textContent()).trim()
  await page.getByLabel('6-digit code from the app').fill(totp(secret))
  await page.getByRole('button', { name: 'Turn on two-factor' }).click()
  await page.getByText('Two-factor authentication is on.').waitFor()
  console.log('2. 2FA confirmed, recovery codes shown:', await page.locator('ul.font-mono li').count())
  await page.getByRole('button', { name: /I have saved my codes/ }).click()

  // 3. Dashboard
  await page.getByRole('heading', { name: /Welcome, E2E/ }).waitFor()
  await page.waitForTimeout(800)
  if (shots) await page.screenshot({ path: `${shots}/dashboard.png`, fullPage: true })
  console.log('3. dashboard visible: yes')

  // 4. Sign out, sign in again → 2FA challenge
  await page.getByRole('button', { name: /Sign out/ }).click()
  await page.waitForURL('**/admin/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Two-factor check').waitFor()
  await page.getByLabel('Authentication code').fill('000000')
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('alert').waitFor()
  console.log('4. wrong code rejected:', (await page.getByRole('alert').textContent()).trim().slice(0, 60))
  // A code can be used only once (replay protection), so wait for the next 30-second window.
  await page.waitForTimeout((30 - (Math.floor(Date.now() / 1000) % 30) + 1) * 1000)
  await page.getByLabel('Authentication code').fill(totp(secret))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, E2E/ }).waitFor()
  console.log('5. signed in again with 2FA code: yes')
} finally {
  await browser.close()
  console.log(tinker(`App\\Models\\User::where('email','${email}')->delete(); echo 'temporary admin removed';`))
}
