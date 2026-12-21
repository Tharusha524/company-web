// End-to-end check for the growth features: calculators, online quotation, recommendations,
// newsletter, online workshops, advertising results, support ratings and video tutorials.
// Uses a TEMPORARY 2FA super admin and customer, and removes everything it creates.
// Usage: node scripts/check-growth.mjs [baseUrl] [screenshotDir] [sales|portal]   (no part = both, one after the other)
// The two parts do not depend on each other, so they can run at the same time.
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const shots = process.argv[3] || undefined
const part = process.argv[4]
const php = 'E:/dev-tools/php84/php.exe'
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const tinker = (code) =>
  execFileSync(php, ['artisan', 'tinker', '--execute', code], { cwd: backend, encoding: 'utf8' }).trim()

// A different secret for each part: one code cannot be used twice.
const SECRET = part === 'portal' ? 'KRSXG5CTMVRXEZLU' : 'JBSWY3DPEHPK3PXP'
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

const run = `${part ?? 'all'}${Date.now()}`
const staff = `e2e-growth-${part ?? 'all'}@dio.test`
const password = `Aa1!${randomBytes(12).toString('hex')}`
const mail = (who) => `e2e-growth-${who}-${run}@example.lk`
const campaign = `E2E offer ${run}`

// Everything is prepared (and later restored) through the app's own models.
const before = JSON.parse(
  tinker(
    `${part === 'portal' ? '' : 'Cache::clear();'} App\\Models\\User::where('email','${staff}')->delete(); $u = App\\Models\\User::create(['name'=>'Growth Tester','email'=>'${staff}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save();` +
      `$c = App\\Models\\Customer::create(['company'=>'E2E Mart','name'=>'Nimal Silva','email'=>'${mail('customer')}','phone'=>'0771234567','password'=>'${password}','is_active'=>true]);` +
      `$t = $c->tickets()->create(['subject'=>'E2E closed request','priority'=>'normal','status'=>'closed','closed_at'=>now(),'last_reply_at'=>now()]);` +
      `App\\Models\\HelpArticle::withTrashed()->where('slug','e2e-video-${run.toLowerCase()}')->forceDelete(); $a = new App\\Models\\HelpArticle(['title'=>['en'=>'E2E ${part ?? 'all'}: Add a new product'],'slug'=>'e2e-video-${run.toLowerCase()}','summary'=>['en'=>'A short video.'],'body'=>['en'=>'<p>Watch.</p>'],'product_id'=>App\\Models\\Product::where('slug','supermarket-pos')->value('id'),'status'=>'published','published_at'=>now()->subMinute()]); $a->video_url='https://www.youtube.com/watch?v=dQw4w9WgXcQ'; $a->save(); App\\Support\\ContentCache::flush();` +
      `echo json_encode(['ticket'=>$t->id,'calc'=>App\\Models\\SiteSetting::where('key','like','calculator.%')->get(['key','value'])]);`,
  ),
)

const browser = await chromium.launch({ channel: 'chrome' })
const userAgent =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
const errors = []
const ok = (msg) => console.log('✔', msg)
const fail = (msg) => {
  throw new Error(msg)
}
const open = async (consent, viewport = { width: 1440, height: 900 }) => {
  const ctx = await browser.newContext({ viewport, userAgent })
  const p = await ctx.newPage()
  p.setDefaultTimeout(90000) // the local PHP server answers one request at a time
  p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`))
  p.on('response', (r) => r.status() >= 500 && errors.push(`${r.status()} ${r.url()}`))
  await p.addInitScript((c) => localStorage.setItem('dio-consent', c), consent)
  return p
}
const shot = async (p, name, fullPage = true) => {
  if (!shots) return
  if (fullPage) {
    // scroll through once, so parts that fade in are visible on the picture
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 60))
      }
      scrollTo(0, 0)
    })
    await p.waitForTimeout(400)
  }
  await p.screenshot({ path: `${shots}/growth-${name}.png`, fullPage })
}
// Forms are sent at once on purpose: the website itself waits for the anti-spam timer.

try {
  /* ---------- Staff sign in ---------- */
  const admin = await open('necessary')
  await admin.goto(`${base}/admin/login`)
  await admin.getByLabel('Email').fill(staff)
  await admin.getByLabel('Password', { exact: true }).fill(password)
  await admin.getByRole('button', { name: 'Sign in' }).click()
  await admin.getByLabel('Authentication code').fill(totp(SECRET))
  await admin.getByRole('button', { name: 'Verify' }).click()
  await admin.getByRole('heading', { name: /Welcome, Growth/ }).waitFor()
  const nav = (name) => admin.getByRole('link', { name, exact: true }).click()

  const pub = await open('all')
  if (part !== 'portal') {
    /* ---------- Calculators ---------- */
    await nav('Calculators')
    await admin.getByRole('heading', { name: 'Price calculator' }).waitFor()
    await admin.getByRole('button', { name: 'Add product' }).click()
    const set = admin.getByRole('group').last()
    await set.getByRole('combobox').first().selectOption('supermarket-pos')
    await set.getByLabel('Starting price (LKR)').fill('50000')
    await set.getByRole('button', { name: 'Add a question' }).click()
    await set.getByRole('textbox', { name: 'Question' }).fill('Counters')
    await set.getByLabel('Price for each extra').fill('10000')
    await set.getByRole('button', { name: 'Add an extra' }).click()
    await set.getByRole('textbox', { name: 'Extra' }).fill('Staff training')
    await set.getByLabel('Price', { exact: true }).fill('5000')
    await admin.getByLabel('Show the price calculator on the website').check()
    await admin.getByLabel('Show the savings calculator on the website').check()
    await admin.getByRole('button', { name: 'Save changes' }).click()
    await admin.getByText('Saved. The website is updated.').waitFor()
    await shot(admin, 'admin-calculators')

    await pub.goto(`${base}/?utm_source=facebook&utm_medium=paid&utm_campaign=${encodeURIComponent(campaign)}`)
    await pub.getByRole('contentinfo').waitFor()
    await pub.waitForTimeout(1500)
    await pub.goto(`${base}/price-calculator`)
    await pub.getByRole('radio', { name: /Supermarket POS/ }).click()
    await pub.getByRole('button', { name: 'More: Counters' }).click()
    await pub.getByRole('button', { name: 'More: Counters' }).click()
    await pub.getByLabel(/Staff training/).check()
    await pub.getByText(/67,500.*82,500/).waitFor() // 75,000 ± 10%
    await shot(pub, 'price')
    await pub.goto(`${base}/savings-calculator`)
    await pub
      .getByText(/hours$/)
      .first()
      .waitFor()
    await shot(pub, 'savings')
    ok('calculators: prices entered in the admin give 75,000 ± 10% on the website; savings page works')

    /* ---------- Quote request from the calculator → advertising lead ---------- */
    await pub.goto(`${base}/price-calculator`)
    await pub.getByRole('radio', { name: /Supermarket POS/ }).click()
    await pub.locator('a[href*="/request-a-quote?product="]').click()
    await pub.waitForURL(/request-a-quote/)
    const details = pub.locator('textarea').first()
    if (!/price calculator/.test(await details.inputValue())) fail('the estimate was not copied into the quote form')
    await pub.getByLabel('Full name').fill('E2E Ad Customer')
    await pub.getByLabel('Email').fill(mail('lead'))
    await pub.getByLabel('Phone').fill('0771234567')
    for (const box of await pub
      .locator('main form input[type=checkbox][required], main form label:has-text("privacy") input')
      .all())
      await box.check()
    await shot(pub, 'quote')
    await pub.locator('main form button[type=submit]').click()
    await pub.waitForFunction(() => /thank|received|reference/i.test(document.querySelector('main')?.innerText ?? ''))
    ok('quote form opens with the estimate inside and sends')

    /* ---------- Newsletter ---------- */
    await pub.goto(`${base}/`)
    await pub.getByRole('button', { name: 'Sign up for the newsletter' }).click()
    await pub.getByLabel('Your email').fill(mail('news'))
    await pub.getByRole('button', { name: 'Sign up', exact: true }).click()
    await pub.getByText(/check your email and click the link/).waitFor()
    const newsToken = tinker(
      `echo App\\Models\\NewsletterSubscriber::where('email','${mail('news')}')->value('token');`,
    )
    await pub.goto(`${base}/newsletter/confirm/${newsToken}`)
    await pub.getByRole('heading', { name: 'You are signed up' }).waitFor()
    await nav('Newsletter')
    await admin.getByRole('link', { name: 'Write a newsletter' }).click()
    await admin.getByLabel(/^Subject/).fill('E2E 3 ways to count stock faster')
    await admin.locator('#newsletter-body, [contenteditable=true]').last().click()
    await admin.keyboard.type('Count small groups every day.')
    await shot(admin, 'admin-newsletter')
    await admin.getByRole('button', { name: 'Send now' }).click()
    await admin.getByRole('button', { name: 'Yes, send' }).click()
    await admin.getByText(/Sending:|Sent to/).waitFor()
    execFileSync(php, ['artisan', 'app:send-newsletters'], { cwd: backend })
    await admin.reload()
    await admin.getByText(/Sent to \d+ pe/).waitFor()
    await pub.goto(`${base}/newsletter/unsubscribe/${newsToken}`)
    await pub.getByRole('button', { name: 'Yes, stop the emails' }).click()
    await pub.getByRole('heading', { name: 'Done' }).waitFor()
    ok('newsletter: sign up → confirm → staff sends → person stops it')

    /* ---------- Workshop ---------- */
    await nav('Online workshops')
    await admin
      .getByRole('link', { name: /workshop/i })
      .filter({ hasText: /new|add/i })
      .first()
      .click()
    await admin.getByLabel('Title').fill(`E2E Payroll without mistakes ${run}`)
    const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
    await admin.getByLabel('Date and time (Sri Lanka)').fill(`${soon}T15:00`)
    await admin.getByLabel(/^Link to join/).fill('https://meet.google.com/e2e-secret')
    await admin.getByLabel(/^Number of seats/).fill('10')
    await admin.getByLabel(/^Short text/).fill('Learn it in 30 minutes.')
    await admin.getByRole('button', { name: 'Publish on website' }).click()
    await admin.getByText('The workshop is on the website').waitFor()
    await pub.goto(`${base}/events`)
    await shot(pub, 'events')
    await pub.getByRole('link', { name: new RegExp(`E2E Payroll without mistakes ${run}`) }).click()
    await pub.getByText('10 seats left').waitFor()
    if ((await pub.content()).includes('e2e-secret')) fail('the private join link is visible on the website')
    await pub.getByLabel('Full name').fill('E2E Guest')
    await pub.getByLabel('Email').fill(mail('guest'))
    await pub.locator('main form input[type=checkbox]').check()
    await shot(pub, 'event')
    await pub.getByRole('button', { name: 'Register free' }).click()
    await pub.getByText('You are registered').waitFor()
    await admin.reload()
    await admin.getByText(mail('guest')).waitFor()
    await shot(admin, 'admin-event')
    ok('workshop: published, visitor registered, staff sees them; join link stays private')

    /* ---------- Recommend a friend ---------- */
    await pub.goto(`${base}/refer-a-friend`)
    await pub.getByLabel('Friend’s name').fill('E2E Friend')
    await pub.getByLabel('Friend’s phone').fill('0779876543')
    await pub.getByLabel('Your name').fill('E2E Helper')
    await pub.getByLabel('Your email').fill(mail('helper'))
    for (const box of await pub.locator('main form input[type=checkbox]').all()) await box.check()
    await shot(pub, 'refer')
    await pub.getByRole('button', { name: 'Recommend my friend' }).click()
    await pub
      .getByText(/thank you/i)
      .first()
      .waitFor()
    await nav('Recommendations')
    const row = admin.getByRole('row', { name: /E2E Friend/ })
    await row.waitFor()
    await row.getByRole('button', { name: 'Mark as given' }).click()
    await row.getByLabel('What did you give?').fill('Gift card')
    await row.getByRole('button', { name: 'Save' }).click()
    await row.getByText('Gift card').waitFor()
    await shot(admin, 'admin-referrals')
    await row.getByRole('link', { name: 'Open in pipeline' }).click()
    const drawer = admin.getByRole('dialog', { name: 'Customer' })
    await drawer.getByText('E2E Friend').first().waitFor()
    ok('recommendation: friend (phone only, no email) becomes a lead; reward marked as given')

    /* ---------- Quotation from the pipeline ---------- */
    await drawer.getByRole('link', { name: 'Write a quotation' }).click()
    await admin.getByRole('heading', { name: 'New quotation' }).waitFor()
    if ((await admin.getByLabel('Name', { exact: true }).inputValue()) !== 'E2E Friend')
      fail('the customer was not filled in')
    await admin.getByLabel('Email', { exact: true }).fill(mail('friend'))
    await admin.getByLabel('Title').fill('E2E POS for 3 counters')
    await admin.getByLabel('Item 1', { exact: true }).fill('Supermarket POS licence')
    await admin.getByLabel('Quantity 1').fill('3')
    await admin.getByLabel('Price 1').fill('45000')
    await admin.getByText('Total: LKR 135,000.00').waitFor()
    await shot(admin, 'admin-quotation-new')
    await admin.getByRole('button', { name: 'Save and send to customer' }).click()
    await admin.getByText(`Sent to ${mail('friend')}.`).waitFor()
    await admin.getByRole('link', { name: /See customer/ }).waitFor()
    const qToken = tinker(`echo App\\Models\\Quotation::where('email','${mail('friend')}')->value('token');`)
    await pub.goto(`${base}/quotation/${qToken}`)
    await pub.getByRole('button', { name: 'Accept this quotation' }).waitFor()
    await shot(pub, 'quotation')
    await pub.getByRole('button', { name: 'Accept this quotation' }).click()
    await pub.getByRole('checkbox').check()
    await pub.getByRole('button', { name: 'Yes, I accept' }).click()
    await pub.getByText('You accepted this quotation').waitFor()
    await admin.reload()
    await admin.getByText(/by E2E Friend/).waitFor()
    await shot(admin, 'admin-quotation')
    if (tinker(`echo App\\Models\\Lead::where('name','E2E Friend')->latest('id')->value('stage');`) !== 'won')
      fail('the accepted quotation did not move the lead to Won')
    ok('quotation: written from the pipeline, sent, accepted online; the lead moved to Won')

    /* ---------- Advertising results ---------- */
    await nav('Advertising results')
    const ad = admin.getByRole('row', { name: new RegExp(campaign, 'i') })
    await ad.waitFor()
    const cells = await ad.getByRole('cell').allInnerTexts()
    if (cells[2] !== '1' || cells[3] !== '3' || cells[4] !== '1' || !/135,000/.test(cells[5]))
      // quote + workshop + recommendation
      fail(`advertising row is ${cells.join(' | ')}`)
    await shot(admin, 'admin-ads')
    ok('advertising results: the Facebook link shows 1 visit, 3 customers, 1 won and LKR 135,000')

    /* ---------- Phone ---------- */
    const phone = await open('necessary', { width: 390, height: 780 })
    const wide = []
    for (const path of [
      '/',
      '/price-calculator',
      '/savings-calculator',
      '/events',
      '/refer-a-friend',
      '/tutorials',
      `/quotation/${qToken}`,
    ]) {
      await phone.goto(`${base}${path}`)
      await phone.getByRole('contentinfo').waitFor()
      // Wait for the real content, not the grey loading boxes.
      await phone.waitForFunction(() => !document.querySelector('main .animate-pulse') && document.querySelector('main h1, main article'))
      await phone.waitForTimeout(500)
      if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(path)
      if (path !== '/' && path !== '/events') await shot(phone, `phone-${path.split('/')[1]}`)
    }
    if (wide.length) fail(`these pages scroll sideways on a phone: ${wide.join(', ')}`)
    ok('new pages fit on a phone')
  }

  if (part !== 'sales') {
    /* ---------- Portal: rating and personal link ---------- */
    const portal = await open('necessary', { width: 1280, height: 860 })
    await portal.goto(`${base}/portal/login`)
    await portal.getByLabel('Email').fill(mail('customer'))
    await portal.getByLabel('Password').fill(password)
    await portal.getByRole('button', { name: 'Sign in' }).click()
    await portal.getByRole('heading', { name: 'Hello, Nimal' }).waitFor()
    await portal.goto(`${base}/portal/support/${before.ticket}`)
    await portal.getByRole('radio', { name: '5 stars' }).click()
    await portal.getByLabel(/Anything to add/).fill('E2E very fast help')
    await portal.getByRole('button', { name: 'Send my rating' }).click()
    await portal.getByText('Thank you for your rating').waitFor()
    await shot(portal, 'portal-rating')
    await portal.getByRole('link', { name: 'Recommend a friend' }).click()
    const link = await portal.getByLabel('Your link').last().inputValue()
    await shot(portal, 'portal-refer')
    await pub.goto(`${base}${new URL(link).pathname}`)
    await pub.getByRole('heading', { name: /E2E Mart/ }).waitFor()
    await shot(pub, 'invite')
    await nav('Support tickets')
    await admin
      .getByRole('tab', { name: /Closed|All/ })
      .last()
      .click()
    await admin.getByText(/out of 5 \(\d+ rating/).waitFor()
    ok('portal: customer gave 5 stars (staff sees it) and has a personal link that works')

    /* ---------- Tutorials ---------- */
    await pub.goto(`${base}/tutorials`)
    await pub
      .getByText(`E2E ${part ?? 'all'}: Add a new product`)
      .first()
      .waitFor()
    await shot(pub, 'tutorials')
    ok('tutorials page lists the video')

    /* ---------- Statistics and settings ---------- */
    await nav('Statistics')
    await admin.getByRole('button', { name: /Email me last month/ }).click()
    await admin
      .getByText(/sent|email/i)
      .first()
      .waitFor()
    await shot(admin, 'admin-statistics', false)
    await nav('Settings')
    await admin.waitForTimeout(1200)
    await shot(admin, 'admin-settings')
  }

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} catch (e) {
  if (shots)
    for (const [i, c] of browser.contexts().entries())
      await c
        .pages()[0]
        ?.screenshot({ path: `${shots}/growth-FAILED-${i}.png` })
        .catch(() => undefined)
  if (errors.length) console.log('page errors:', errors.join(' | '))
  throw e
} finally {
  await browser.close()
  const calc = Buffer.from(JSON.stringify(before.calc)).toString('base64')
  console.log(
    tinker(
      `$like='e2e-growth-%-${run}@example.lk';` +
        (part === 'portal'
          ? ''
          : `App\\Models\\SiteSetting::where('key','like','calculator.%')->get()->each->delete(); foreach (json_decode(base64_decode('${calc}'), true) as $s) { App\\Models\\SiteSetting::create($s + ['group'=>'calculator','is_public'=>false]); }`) +
        `App\\Models\\Quotation::where('email','like',$like)->delete();` +
        `App\\Models\\Referral::where('referrer_email','like',$like)->delete();` +
        `App\\Models\\Webinar::where('title','E2E Payroll without mistakes ${run}')->delete();` +
        `App\\Models\\NewsletterSubscriber::where('email','like',$like)->delete(); App\\Models\\NewsletterCampaign::where('subject','E2E 3 ways to count stock faster')->delete();` +
        `DB::table('quote_requests')->where('email','like',$like)->delete();` +
        `App\\Models\\Lead::where('email','like',$like)->orWhere('name','E2E Friend')->get()->each->delete();` +
        `App\\Models\\Customer::where('email','like',$like)->delete();` +
        `DB::table('analytics_campaigns')->where('campaign','like','E2E offer%')->delete();` +
        `App\\Models\\HelpArticle::withTrashed()->where('slug','e2e-video-${run.toLowerCase()}')->forceDelete();` +
        `App\\Models\\User::where('email','${staff}')->delete(); App\\Support\\ContentCache::flush(); echo 'cleaned up';`,
    ),
  )
}
