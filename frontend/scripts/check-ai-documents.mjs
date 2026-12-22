// End-to-end check for Admin → AI documents: upload a PDF, see it ready, switch it off and on,
// ask the website assistant a question only the PDF answers, then delete it.
// Uses a TEMPORARY 2FA super admin and removes everything it creates.
// Usage: node scripts/check-ai-documents.mjs [baseUrl] [screenshotDir]
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { writeFileSync, mkdtempSync } from 'node:fs'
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

/** A tiny real PDF with one line of text per item. */
function pdf(lines) {
  let stream = 'BT /F1 11 Tf 14 TL 50 800 Td\n'
  for (const l of lines) stream += `(${l.replace(/[\\()]/g, (c) => '\\' + c)}) Tj T*\n`
  stream += 'ET'
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [5 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>',
  ]
  let out = '%PDF-1.4\n'
  const offs = objs.map((b, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${b}\nendobj\n`
    return at
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return out
}

const dir = mkdtempSync(join(tmpdir(), 'ai-docs-'))
const file = join(dir, 'Gym System Facts.pdf')
writeFileSync(file, pdf(['DIO Gym Management System facts', 'The Gym Management System can send birthday wishes to members by SMS automatically.', 'Each gym can add up to 15 trainers.']))

const email = 'e2e-aidocs@dio.test'
const password = `Aa1!${randomBytes(12).toString('hex')}`
const cleanup = `App\\Models\\AiDocument::where('title','like','Gym System Facts%')->get()->each(fn($d)=>app(App\\Services\\Ai\\CompanyDocuments::class)->delete($d)); App\\Models\\User::where('email','${email}')->delete();`
tinker(cleanup + `$u = App\\Models\\User::create(['name'=>'Docs Check','email'=>'${email}','password'=>'${password}']); $u->assignRole('super_admin'); $u->forceFill(['two_factor_secret'=>encrypt('${SECRET}'),'two_factor_recovery_codes'=>encrypt(json_encode(['a-b'])),'two_factor_confirmed_at'=>now()])->save(); echo 'ok';`)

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
  await page.getByRole('heading', { name: /Welcome, Docs/ }).waitFor()

  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'AI documents' }).click()
  await page.getByRole('heading', { name: 'AI documents' }).waitFor()
  await page.getByText('No documents yet').or(page.getByRole('table')).first().waitFor()
  ok('menu opens AI documents')

  await page.getByLabel('PDF file').setInputFiles(file)
  if ((await page.getByLabel('Name (optional)').inputValue()) !== 'Gym System Facts') fail('name was not filled from the file name')
  await page.getByRole('button', { name: 'Upload' }).click()
  await page.getByText('Uploaded. The AI now uses this document.').waitFor()
  const row = page.getByRole('row', { name: /Gym System Facts/ })
  await row.getByText('Ready').waitFor()
  await row.getByText('1 page').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/ai-documents.png` })
  ok('PDF uploads and shows as Ready')

  const sw = row.getByRole('switch')
  await sw.click()
  await page.waitForFunction(() => document.querySelector('[role=switch]')?.getAttribute('aria-checked') === 'false')
  await sw.click()
  await page.waitForFunction(() => document.querySelector('[role=switch]')?.getAttribute('aria-checked') === 'true')
  ok('switch turns the document off and on')

  const status = await page.evaluate(() => fetch('/api/v1/admin/ai/documents', { headers: { Accept: 'application/json' } }).then((r) => r.json()))
  if (status.meta.ai) {
    const answer = await page.evaluate(() =>
      fetch('/api/v1/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'How many trainers can one gym add in the gym system?' }] }) }).then((r) => r.json()),
    )
    console.log('   AI answer:', answer.data?.reply)
    if (answer.data?.mode !== 'ai' || !/15|fifteen/i.test(answer.data?.reply ?? '')) fail('the assistant did not use the PDF')
    ok('website assistant answers from the PDF')
  } else {
    console.log('   (AI key not set: skipped the live answer check)')
  }

  await row.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await row.waitFor({ state: 'detached' })
  ok('delete removes the document')

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`)
  console.log('ALL CHECKS PASSED')
} finally {
  await browser.close()
  console.log(tinker(cleanup + `echo 'cleaned up';`))
}
