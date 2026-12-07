// Lists compositing layers at several scroll positions: count, painted area, and the biggest
// layers with the reason Chrome made them. Usage: node scripts/perf-layers.mjs <url> [y1,y2,...]
import { chromium } from '@playwright/test'

const [url, ys = '0,1400,2600,4000'] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome', headless: false })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(url, { waitUntil: 'networkidle' })
await p.waitForTimeout(1200)
const cdp = await p.context().newCDPSession(p)
let layers = []
cdp.on('LayerTree.layerTreeDidChange', (e) => e.layers && (layers = e.layers))
await cdp.send('DOM.getDocument', { depth: -1 })
await cdp.send('LayerTree.enable')
for (const y of ys.split(',').map(Number)) {
  await p.evaluate((y) => window.scrollTo(0, y), y)
  await p.waitForTimeout(900)
  const drawn = layers.filter((l) => l.drawsContent && !l.invisible)
  const area = drawn.reduce((a, l) => a + l.width * l.height, 0) / (1440 * 900)
  console.log(`\n--- scrollY ${y}: ${layers.length} layers, ${drawn.length} drawn, painted area ${area.toFixed(1)} screens`)
  const reasons = new Map()
  for (const l of drawn) {
    const r = await cdp.send('LayerTree.compositingReasons', { layerId: l.layerId }).then((x) => (x.compositingReasonIds || []).join(',')).catch(() => '?')
    l._r = r
    reasons.set(r, (reasons.get(r) || 0) + 1)
  }
  for (const [r, n] of [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${String(n).padStart(3)}x  ${r || '(none)'}`)
  for (const l of drawn.sort((a, c) => c.width * c.height - a.width * a.height).slice(0, 8)) {
    let d = ''
    if (l.backendNodeId) {
      const { node } = await cdp.send('DOM.describeNode', { backendNodeId: l.backendNodeId }).catch(() => ({ node: null }))
      if (node) d = `${node.localName}.${(node.attributes?.[node.attributes.indexOf('class') + 1] || '').slice(0, 70)}`
    }
    console.log(`     ${String(l.width).padStart(5)}x${String(l.height).padEnd(5)} ${l._r.slice(0, 45).padEnd(45)} ${d}`)
  }
}
await b.close()
