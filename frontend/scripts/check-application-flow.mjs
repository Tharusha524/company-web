// Manual end-to-end check of the careers flow with a TEMPORARY job (created and removed by artisan).
// Usage: node scripts/check-application-flow.mjs
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const php = 'E:/dev-tools/php84/php.exe'
const backend = fileURLToPath(new URL('../../backend/', import.meta.url))
const tinker = (code) => execFileSync(php, ['artisan', 'tinker', '--execute', code], { cwd: backend, encoding: 'utf8' }).trim()

const slug = 'e2e-temporary-role'
tinker(`App\\Models\\JobPosition::where('slug','${slug}')->forceDelete(); App\\Models\\JobPosition::create(['title'=>['en'=>'E2E Temporary Role'],'slug'=>'${slug}','department'=>'Engineering','location'=>'Hettimulla','summary'=>['en'=>'Temporary role used by an automated check.'],'description'=>['en'=>"First paragraph.\\n\\nSecond paragraph."],'status'=>'published','published_at'=>now()->subMinute()]); echo 'created';`)

const dir = mkdtempSync(join(tmpdir(), 'cv-'))
const cvPath = join(dir, 'My CV.pdf')
writeFileSync(cvPath, '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
try {
  await page.goto(`http://127.0.0.1:5173/careers`, { waitUntil: 'networkidle' })
  console.log('careers list shows role:', await page.getByText('E2E Temporary Role').isVisible())
  await page.getByText('E2E Temporary Role').click()
  await page.waitForURL(`**/careers/${slug}`)
  console.log('detail h1:', await page.locator('h1').textContent())

  await page.getByRole('button', { name: 'Submit application' }).click()
  console.log('empty-form errors:', (await page.getByRole('alert').allTextContents()).length)

  await page.getByLabel('Full name').fill('E2E Applicant')
  await page.getByLabel('Email').fill(`e2e-apply+${Date.now()}@example.com`)
  await page.getByLabel('Phone').fill('+94 77 123 4567')
  await page.locator('input[type=file]').setInputFiles(cvPath)
  await page.getByRole('checkbox').check()
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: 'Submit application' }).click()
  await page.getByRole('status').filter({ hasText: 'Thank you' }).waitFor({ timeout: 15000 })
  console.log('success shown: yes')

  console.log(
    'stored:',
    tinker(`$a = App\\Models\\JobApplication::latest('id')->first(); echo json_encode(['name'=>$a->name,'cv_path'=>$a->cv_path,'private_exists'=>Illuminate\\Support\\Facades\\Storage::disk('local')->exists($a->cv_path),'public_exists'=>Illuminate\\Support\\Facades\\Storage::disk('public')->exists($a->cv_path),'spam'=>$a->is_spam]);`),
  )
} finally {
  await browser.close()
  // Clean up the temporary job, the test application and its CV file.
  console.log(
    tinker(`$j = App\\Models\\JobPosition::withTrashed()->where('slug','${slug}')->first(); if ($j) { foreach ($j->applications as $a) { Illuminate\\Support\\Facades\\Storage::disk('local')->delete($a->cv_path); $a->delete(); } $j->forceDelete(); } echo 'cleaned up';`),
  )
}
