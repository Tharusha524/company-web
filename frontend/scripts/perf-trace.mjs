// Records a Chrome performance trace while scrolling one page and prints where the time goes.
// Usage: node scripts/perf-trace.mjs <url> [extraCss]
import { chromium } from '@playwright/test'

const [url, css = ''] = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chrome', headless: process.env.HEADED !== '1' })
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
})
const page = await ctx.newPage()
await page.goto(url, { waitUntil: 'networkidle' })
if (css) await page.addStyleTag({ content: css })
await page.waitForTimeout(1500)
const cdp = await ctx.newCDPSession(page)
const events = []
cdp.on('Tracing.dataCollected', (d) => events.push(...d.value))
const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r))
await cdp.send('Tracing.start', {
  categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu,viz,v8.execute',
  transferMode: 'ReportEvents',
})
await page.mouse.move(700, 450)
for (let i = 0; i < 40; i++) {
  await page.mouse.wheel(0, 120)
  await page.waitForTimeout(30)
}
await page.waitForTimeout(300)
await cdp.send('Tracing.end')
await done

const totals = new Map()
for (const e of events) {
  if (e.ph !== 'X' || !e.dur) continue
  const key = `${e.name}`
  const t = totals.get(key) || { ms: 0, n: 0, threads: new Set() }
  t.ms += e.dur / 1000
  t.n++
  t.threads.add(e.tid)
  totals.set(key, t)
}
const rows = [...totals.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 25)
for (const [name, t] of rows) console.log(`${t.ms.toFixed(0).padStart(7)} ms  x${String(t.n).padStart(5)}  ${name}`)

// Which script functions ran most?
const fn = new Map()
for (const e of events) {
  if (e.name !== 'FunctionCall' || !e.dur) continue
  const d = e.args?.data || {}
  const key = `${d.functionName || '(anon)'} ${(d.url || '').split('/').pop()}:${d.lineNumber}`
  fn.set(key, (fn.get(key) || 0) + e.dur / 1000)
}
console.log('\nTop script functions:')
for (const [k, ms] of [...fn.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`${ms.toFixed(0).padStart(7)} ms  ${k}`)
await browser.close()
