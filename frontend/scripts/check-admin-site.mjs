// End-to-end check of Pages, Menus, Settings, Users and Activity log with a TEMPORARY super admin.
// Original FAQ sections, header menu and business hours are restored afterwards.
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
function totp(s) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const c of s) bits += a.indexOf(c).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const ctr = Buffer.alloc(8)
  ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', key).update(ctr).digest()
  const o = h[h.length - 1] & 0xf
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

const email = 'e2e-site@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
tinker(`App\\Models\\User::where('email','${email}')->delete(); $u = App\\Models\\User::create(['name'=>'Site Tester','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
// Snapshot what we change, to restore it afterwards.
const backup = tinker(`$faq = App\\Models\\Page::where('slug','faq')->first(); echo base64_encode(json_encode(['faq'=>$faq->sections()->get(['type','data','is_visible','sort_order'])->toArray(),'faq_status'=>$faq->status,'hours'=>App\\Models\\SiteSetting::where('key','contact.business_hours')->value('value')]));`)

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
page.on('response', async (r) => { if (r.url().includes('/admin/users') && r.request().method() !== 'GET') console.log('API', r.request().method(), r.status(), (await r.text()).slice(0, 300)) })
const ok = (m) => console.log('✔', m)
const publicJson = (path) => page.evaluate(async (p) => (await fetch(p)).json(), path)
try {
  await page.goto(`${base}/admin/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, Site/ }).waitFor()
  ok('signed in')

  // Pages: add an FAQ question
  await page.getByRole('link', { name: 'Pages', exact: true }).click()
  await page.getByRole('link', { name: 'Frequently asked questions' }).click()
  await page.getByRole('button', { name: 'Add question' }).click()
  await page.getByRole('textbox', { name: 'Question 7' }).fill('Do you work outside Hettimulla?')
  await page.getByRole('textbox', { name: 'Answer 7' }).fill('Yes, our team travels to visit customers.')
  if (shots) await page.screenshot({ path: `${shots}/page-editor.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByText('Saved — the website is updated.').waitFor()
  const faq = await publicJson('/api/v1/pages/faq')
  ok(`FAQ saved; public page now has ${faq.data.sections[0].data.items.length} questions`)

  // Menus: add an item to the header
  await page.getByRole('link', { name: 'Menus' }).click()
  await page.getByLabel('Menu label').first().waitFor() // existing items loaded
  const before = await page.getByLabel('Menu label').count()
  await page.getByRole('button', { name: 'Add menu item' }).click()
  await page.getByLabel('Menu label').last().fill('FAQ')
  await page.getByLabel('Menu link').last().fill('/faq')
  await page.getByRole('button', { name: 'Save menu' }).click()
  await page.getByText('Menu saved — the website is updated.').waitFor()
  const menu = await publicJson('/api/v1/menus/header')
  ok(`header menu saved (${before} → ${menu.data.length} items): ${menu.data.map((m) => m.label).join(', ')}`)
  await page.getByLabel('Menu link').last().fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Save menu' }).click()
  await page.getByText(/Links must start with/).first().waitFor()
  ok('unsafe javascript: link rejected')

  // Settings: business hours
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByLabel('Business hours').fill('Mon–Fri 8.30 am – 5.30 pm')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await page.getByText('Settings saved — the website is updated.').waitFor()
  const settings = await publicJson('/api/v1/settings')
  ok(`settings saved; public business hours = "${settings.data['contact.business_hours']}"`)

  // Users: add + deactivate
  await page.getByRole('link', { name: 'Users & roles' }).click()
  await page.getByRole('button', { name: 'Add user' }).click() // waits until enabled (roles loaded)
  await page.getByLabel('Full name').fill('Temp Editor')
  await page.getByLabel('Email', { exact: true }).fill('temp-editor@dio.test')
  await page.getByRole('button', { name: 'Create user' }).click()
  await page.getByText('User created.').waitFor()
  await page.getByRole('row', { name: /Temp Editor/ }).getByRole('button', { name: 'Deactivate' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Deactivate' }).click()
  await page.getByText('User updated.').waitFor()
  await page.getByRole('row', { name: /Temp Editor/ }).getByText('Deactivated').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/users.png`, fullPage: true })
  ok('user created (password link emailed) and deactivated')

  // Activity log shows what we did
  await page.getByRole('link', { name: 'Activity log' }).click()
  await page.getByText(/Admin user temp-editor@dio.test created/).first().waitFor()
  ok('activity log recorded the changes')
} finally {
  await browser.close()
  console.log(
    tinker(
      `$b = json_decode(base64_decode('${backup}'), true);` +
        `$faq = App\\Models\\Page::where('slug','faq')->first(); $faq->sections()->delete(); foreach ($b['faq'] as $s) { $faq->sections()->create($s); } App\\Models\\Page::where('id',$faq->id)->update(['status'=>$b['faq_status']]);` +
        `App\\Models\\SiteSetting::where('key','contact.business_hours')->update(['value'=>json_encode($b['hours'])]);` +
        `App\\Models\\Menu::where('location','header')->first()->allItems()->where('url','/faq')->delete();` +
        `App\\Models\\User::whereIn('email',['${email}','temp-editor@dio.test'])->delete();` +
        `App\\Support\\ContentCache::flush(); echo 'restored and cleaned up';`,
    ),
  )
}
