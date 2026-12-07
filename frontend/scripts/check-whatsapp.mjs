// End-to-end check for the WhatsApp chats admin: list, chat view, handing a chat between bot and
// staff, the 24-hour/not-connected reply guard, and the Settings section. WhatsApp itself is not
// connected locally, so sample chats are created directly. Uses a TEMPORARY 2FA super admin and
// removes everything it creates.
// Usage: node scripts/check-whatsapp.mjs [baseUrl] [screenshotDir]   (DB_PORT env is passed to artisan)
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

const email = 'e2e-whatsapp@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
const cleanup = `App\\Models\\WhatsAppConversation::whereIn('wa_id',['94700000901','94700000902'])->delete(); App\\Models\\User::where('email','${email}')->delete();`
tinker(cleanup + `$u = App\\Models\\User::create(['name'=>'WhatsApp Check','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)
const humanId = tinker(
  `$c = App\\Models\\WhatsAppConversation::create(['wa_id'=>'94700000901','name'=>'Nimal Perera','mode'=>'human','status'=>'open','handover_reason'=>'The customer asked for a person','unread'=>2,'last_customer_message_at'=>now()->subMinutes(5),'last_message_at'=>now()->subMinutes(4)]);` +
    `$c->messages()->create(['direction'=>'in','sender'=>'customer','type'=>'text','body'=>'Hi, how much is the supermarket POS?','status'=>'received','handled_at'=>now()]);` +
    `$c->messages()->create(['direction'=>'out','sender'=>'bot','type'=>'text','body'=>'Our *Supermarket POS* starts from the plans on dio.lk/pricing. Would you like a free demo?','status'=>'read']);` +
    `$c->messages()->create(['direction'=>'in','sender'=>'customer','type'=>'text','body'=>'Can I talk to a real person about 3 shops?','status'=>'received','handled_at'=>now()]);` +
    `$c->messages()->create(['direction'=>'out','sender'=>'bot','type'=>'text','body'=>'Thank you! A member of our team will reply to you here soon.','status'=>'delivered']);` +
    `echo $c->id;`,
)
tinker(
  `$c = App\\Models\\WhatsAppConversation::create(['wa_id'=>'94700000902','name'=>'Kamala','mode'=>'bot','status'=>'open','last_customer_message_at'=>now()->subDays(2),'last_message_at'=>now()->subDays(2)]);` +
    `$c->messages()->create(['direction'=>'in','sender'=>'customer','type'=>'text','body'=>'Do you train our staff?','status'=>'received','handled_at'=>now()]);` +
    `$c->messages()->create(['direction'=>'out','sender'=>'bot','type'=>'text','body'=>'Yes, DIO trains your staff on site after installation.','status'=>'read']); echo 'ok';`,
)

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
  await page.waitForTimeout(30000 - (Date.now() % 30000) + 500)
  await page.getByLabel('Authentication code').fill(totp(SECRET))
  await page.getByRole('button', { name: 'Verify' }).click()
  await page.getByRole('heading', { name: /Welcome, WhatsApp/ }).waitFor()

  /* Menu → list */
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'WhatsApp chats' }).click()
  await page.getByRole('heading', { name: 'WhatsApp chats' }).waitFor()
  await page.getByText('The WhatsApp bot is not connected yet').waitFor()
  await page.getByRole('link', { name: /Nimal Perera/ }).waitFor()
  await page.getByRole('link', { name: /Kamala/ }).waitFor()
  ok('menu opens WhatsApp chats; both sample chats are listed and the setup notice explains the keys')

  await page.getByRole('tab', { name: /Waiting for staff/ }).click()
  await page.getByRole('link', { name: /Nimal Perera/ }).waitFor()
  if (await page.getByRole('link', { name: /Kamala/ }).count()) fail('a bot chat is listed under "Waiting for staff"')
  ok('“Waiting for staff” shows only chats that need a person')

  /* Chat view */
  await page.getByRole('link', { name: /Nimal Perera/ }).click()
  await page.getByText('Can I talk to a real person about 3 shops?').waitFor()
  await page.getByText('The customer asked for a person. The bot is paused for this chat.').waitFor()
  await page.getByText('AI assistant').first().waitFor()
  if (shots) await page.screenshot({ path: `${shots}/whatsapp-chat.png` })
  ok('chat shows customer and bot messages and why staff were called')

  /* Reply guard: WhatsApp not connected locally */
  await page.getByLabel('Reply on WhatsApp').fill('Hi Nimal, this is the DIO team.')
  await page.getByRole('button', { name: 'Send on WhatsApp' }).click()
  await page.getByText('WhatsApp is not connected yet, so messages cannot be sent.').waitFor()
  ok('sending explains that WhatsApp is not connected (nothing is lost or faked)')

  /* Hand back to the bot and take over again */
  await page.getByRole('button', { name: 'Let the bot answer' }).click()
  await page.getByRole('button', { name: 'I’ll answer' }).waitFor()
  if (tinker(`echo App\\Models\\WhatsAppConversation::find(${humanId})->mode;`) !== 'bot') fail('mode was not saved')
  await page.getByRole('button', { name: 'I’ll answer' }).click()
  await page.getByRole('button', { name: 'Let the bot answer' }).waitFor()
  ok('staff can hand the chat to the bot and take it back')

  /* Old chat: 24-hour window closed */
  await page.getByRole('tab', { name: /^Open/ }).click()
  await page.getByRole('link', { name: /Kamala/ }).click()
  await page.getByText('WhatsApp only allows replies within 24 hours').waitFor()
  ok('chats older than 24 hours show “please call instead” instead of a reply box')

  /* Mobile */
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText('Do you train our staff?').waitFor()
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  if (wide) fail('the chat page scrolls sideways on a phone')
  if (shots) await page.screenshot({ path: `${shots}/whatsapp-mobile.png` })
  ok('chat page fits a phone screen')
  await page.setViewportSize({ width: 1440, height: 900 })

  /* Settings */
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('heading', { name: 'WhatsApp AI bot' }).waitFor()
  await page.getByText('WhatsApp is not connected yet.').waitFor()
  await page.getByText('Let the AI bot answer WhatsApp messages').waitFor()
  await page.getByText(/GEMINI_API_KEY \(Google\) or ANTHROPIC_API_KEY/).waitFor()
  ok('Settings has the WhatsApp bot section and explains both AI key options')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(tinker(cleanup + `echo 'cleaned up';`))
}
