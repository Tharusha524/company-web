// Measures scroll smoothness: scrolls each page with the mouse wheel and records every frame.
// Usage: node scripts/perf-scroll.mjs <baseUrl> [cpuSlowdown]
import { chromium } from '@playwright/test'

const [base = 'http://127.0.0.1:5173', slow = '1', css = ''] = process.argv.slice(2)
const paths = process.env.PATHS ? process.env.PATHS.split(',').map((p) => '/' + p.replace(/^\//, '')) : ['/', '/products/erp', '/services', '/about', '/contact', '/pricing']
const browser = await chromium.launch({ channel: 'chrome', headless: process.env.HEADED !== '1' })
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
})
for (const path of paths) {
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(slow) })
  await page.goto(base + path, { waitUntil: 'networkidle' })
  if (css) await page.addStyleTag({ content: css })
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    window.__f = []
    window.__lt = []
    let last = performance.now()
    const tick = (t) => {
      window.__f.push(t - last)
      last = t
      if (!window.__stop) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: false })
  })
  await page.mouse.move(700, 450)
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += 120) {
    await page.mouse.wheel(0, 120)
    await page.waitForTimeout(30)
  }
  await page.waitForTimeout(500)
  const r = await page.evaluate(() => {
    window.__stop = true
    const f = window.__f.slice(2)
    const total = f.reduce((a, b) => a + b, 0)
    return {
      fps: Math.round((f.length / total) * 1000),
      janky: f.filter((d) => d > 50).length,
      worst: Math.round(Math.max(...f)),
      longTasks: window.__lt.length,
      longestTask: Math.max(0, ...window.__lt),
    }
  })
  console.log(`${path.padEnd(16)} fps ${String(r.fps).padStart(3)} | stutters(>50ms) ${String(r.janky).padStart(3)} | worst frame ${r.worst}ms | long tasks ${r.longTasks} (max ${r.longestTask}ms)`)
  await page.close()
}
await browser.close()
