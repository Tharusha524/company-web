// End-to-end check: website texts, product screenshots and photo focus points are all
// editable in the admin and show on the public site. Uses a TEMPORARY 2FA super admin and
// puts every change back afterwards.
// Usage: node scripts/check-admin-content.mjs [baseUrl] [screenshotDir]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const api = 'http://127.0.0.1:8000/api/v1'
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

const email = 'e2e-content@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Content Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
// Remember what we change, to restore it.
const originalTexts = tinker(`echo base64_encode(json_encode(App\\Models\\SiteSetting::where('key','site.texts')->value('value')));`)
const erpId = tinker(`echo App\\Models\\Product::where('slug','erp')->value('id');`)
const originalGallery = tinker(`echo base64_encode(json_encode(App\\Models\\ProductImage::where('product_id',${erpId})->orderBy('sort_order')->get(['media_id','caption','sort_order'])));`)
const photoId = tinker(`echo App\\Models\\Product::where('slug','erp')->value('image_id');`)
const originalFocal = tinker(`$m = App\\Models\\Media::find(${photoId}); echo $m->focal_x.','.$m->focal_y;`)

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
try {
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Content/ }).waitFor()
  ok('signed in with 2FA')

  /* 1. Website texts */
  await page.getByRole('link', { name: 'Website texts' }).click()
  await page.getByRole('heading', { name: 'Website texts' }).waitFor()
  const heading = page.getByLabel('Main heading').first() // Products page group comes first
  await heading.fill('Systems that keep your business running')
  if (shots) await page.screenshot({ path: `${shots}/texts.png`, fullPage: false })
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Saved — the website is updated.').waitFor()
  ok('changed the Products page heading')

  const pub = await browser.newPage()
  await pub.goto(`${base}/products`)
  await pub.getByRole('heading', { level: 1, name: 'Systems that keep your business running' }).waitFor()
  ok('public Products page shows the new heading')

  await page.getByRole('button', { name: 'Use default' }).first().click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByText('Saved — the website is updated.').waitFor()
  await pub.reload()
  await pub.getByRole('heading', { level: 1, name: 'Software that runs your daily operations' }).waitFor()
  ok('"Use default" puts the original heading back')

  /* 2. Product screenshots */
  await page.getByRole('link', { name: 'Products', exact: true }).click()
  await page.getByRole('link', { name: 'ERP System', exact: true }).click()
  const panel = page.getByText('Screenshots (product page)')
  await panel.waitFor()
  const before = (await (await fetch(`${api}/products/erp`)).json()).data.gallery.map((g) => g.url)
  await page.getByRole('button', { name: 'Move screenshot 2 up' }).click()
  await page.getByLabel('Caption').nth(1).fill('Checked by the admin test')
  if (shots) await page.screenshot({ path: `${shots}/gallery.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save screenshots' }).click()
  await page.getByText('Screenshots saved — the product page is updated.').waitFor()
  const after = (await (await fetch(`${api}/products/erp`)).json()).data.gallery
  if (after[0].url !== before[1] || after[1].image_caption !== 'Checked by the admin test') fail('gallery order/caption not saved')
  ok('reordered a screenshot and changed its caption')

  await pub.goto(`${base}/products/erp`)
  await pub.getByText('Checked by the admin test').first().waitFor({ state: 'attached' })
  ok('public product page shows the change')

  /* 3. Focus point */
  await page.getByRole('link', { name: 'Media library' }).click()
  const photoName = tinker(`echo App\\Models\\Media::find(${photoId})->original_name;`)
  await page.getByPlaceholder('Search by file name').fill(photoName)
  await page.getByRole('button', { name: photoName }).first().click()
  const picker = page.getByRole('button', { name: /set the focus point/ })
  const box = await picker.boundingBox()
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.3)
  await page.getByRole('button', { name: 'Save focus point' }).click()
  await page.getByText('Focus point saved.').waitFor()
  const focal = (await (await fetch(`${api}/products`)).json()).data.find((p) => p.slug === 'erp').image.focal
  if (Math.abs(focal.x - 0.2) > 0.03 || Math.abs(focal.y - 0.3) > 0.03) fail(`focus point not saved: ${JSON.stringify(focal)}`)
  ok('set a photo focus point (used by the cylinder and cards)')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(
    tinker(
      `App\\Models\\User::where('email','${email}')->delete();` +
        `App\\Models\\SiteSetting::where('key','site.texts')->first()?->update(['value' => json_decode(base64_decode('${originalTexts}'), true)]);` +
        `App\\Models\\ProductImage::where('product_id',${erpId})->delete();` +
        `foreach (json_decode(base64_decode('${originalGallery}'), true) as $g) { App\\Models\\ProductImage::create($g + ['product_id' => ${erpId}]); }` +
        `[$x, $y] = explode(',', '${originalFocal}'); App\\Models\\Media::find(${photoId})?->update(['focal_x' => $x, 'focal_y' => $y]);` +
        `App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
