// Agent mode (3D voice agent) in a real browser. The browser's speech services cannot run in a test,
// so pretend ones are put in their place: they "hear" a question and "speak" the answer.
// Usage: node scripts/check-agent.mjs [baseUrl] [screenshotDir]   (backend without AI keys = free FAQ answers)
import { chromium } from '@playwright/test'

const base = process.argv[2] ?? 'http://127.0.0.1:4173'
const shots = process.argv[3]
const ok = (m) => console.log('✔', m)
const fail = (m) => {
  throw new Error(m)
}
const errors = []

/** Pretend speech services. `mode`: 'hear' (a question), 'blocked' (microphone not allowed), 'none' (old browser). */
function fakeSpeech({ mode, heard, voices }) {
  if (mode === 'none') {
    delete window.SpeechRecognition
    delete window.webkitSpeechRecognition
  } else {
    class FakeRecognition {
      start() {
        window.__micStarts = (window.__micStarts ?? 0) + 1
        if (mode === 'blocked') return setTimeout(() => (this.onerror?.({ error: 'not-allowed' }), this.onend?.()), 100)
        const words = heard.split(' ')
        setTimeout(() => this.onsoundstart?.(), 100)
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: words.slice(0, 2).join(' ') } }] }), 400)
        setTimeout(() => {
          this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: heard } }] })
          this.onend?.()
        }, 1200)
      }
      stop() {}
      abort() {}
    }
    window.SpeechRecognition = FakeRecognition
  }
  window.__spoken = []
  class Utterance {
    constructor(text) {
      this.text = text
    }
  }
  let speaking = false
  const synth = {
    get speaking() {
      return speaking
    },
    pending: false,
    getVoices: () => voices.map(([name, lang]) => ({ name, lang, localService: true })),
    addEventListener() {},
    removeEventListener() {},
    cancel() {
      speaking = false
    },
    speak(u) {
      window.__spoken.push({ text: u.text, voice: u.voice?.name })
      speaking = true
      setTimeout(() => u.onstart?.(), 50)
      setTimeout(() => u.onboundary?.(), 300)
      setTimeout(() => {
        speaking = false
        u.onend?.()
      }, 1500)
    },
  }
  Object.defineProperty(window, 'speechSynthesis', { value: synth })
  window.SpeechSynthesisUtterance = Utterance
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const open = async (speech, viewport = { width: 1440, height: 950 }) => {
  const ctx = await browser.newContext({ viewport })
  const page = await ctx.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(() => localStorage.setItem('dio-consent', 'necessary'))
  await page.addInitScript(fakeSpeech, speech)
  return page
}
const status = (page) => page.locator('p[role="status"]').innerText()
const english = [['Test English Voice', 'en-US']]

try {
  /* Menu → page, face, no second chat button */
  const page = await open({ mode: 'hear', heard: 'Do you train our staff?', voices: english })
  await page.goto(`${base}/`)
  const link = page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Agent mode' })
  await link.click()
  await page.waitForURL('**/agent')
  await page.getByRole('heading', { name: 'Talk to the DIO AI agent' }).waitFor()
  ok('"Agent mode" is in the top menu and opens the agent page')

  await page.getByText('Starting the agent…').waitFor({ state: 'detached', timeout: 30000 })
  if (await page.getByText('The 3D view is not available').count()) fail('3D face did not start')
  const canvas = await page.locator('canvas').boundingBox()
  if (!canvas || canvas.width < 300) fail('3D face is missing or too small')
  if (await page.getByRole('button', { name: 'Open the chat assistant' }).count()) fail('chat bubble shown on the agent page')
  ok(`3D face is drawn (${Math.round(canvas.width)}×${Math.round(canvas.height)}), no extra chat bubble`)
  if (shots) await page.screenshot({ path: `${shots}/agent-desktop.png` })

  /* Voice conversation */
  const seen = new Set()
  const watch = setInterval(async () => seen.add(await status(page).catch(() => '')), 100)
  await page.getByRole('button', { name: 'Start talking' }).click()
  await page.getByText('Listening…').waitFor()
  await page.getByText('“Do you”').waitFor()
  if (shots) await page.screenshot({ path: `${shots}/agent-listening.png` })
  await page.getByText(/trains your staff/).waitFor()
  await page.getByText('Press the microphone and speak').waitFor({ timeout: 15000 })
  clearInterval(watch)
  for (const s of ['Listening…', 'Speaking…']) if (![...seen].includes(s)) fail(`never showed "${s}" (saw ${[...seen].join(' | ')})`)
  const spoken = await page.evaluate(() => window.__spoken)
  if (!spoken.length || spoken.some((s) => s.voice !== 'Test English Voice' || /\/[a-z]/.test(s.text)))
    fail(`answer not read aloud properly: ${JSON.stringify(spoken)}`)
  ok(`spoken question → listening → answer shown → read aloud in ${spoken.length} part(s) → ready again`)
  if (shots) await page.screenshot({ path: `${shots}/agent-answered.png` })

  /* Typing, voice off, clear */
  await page.getByRole('button', { name: 'Voice replies on' }).click()
  await page.getByLabel('Type your question…').fill('How do I get a price?')
  await page.getByRole('button', { name: 'Send' }).click()
  await page.getByText('How do I get a price?', { exact: true }).waitFor()
  await page.waitForFunction(() => document.querySelectorAll('aside .rounded-tl-sm').length >= 2)
  if ((await page.evaluate(() => window.__spoken.length)) !== spoken.length) fail('spoke while voice replies were off')
  await page.reload()
  await page.getByRole('heading', { name: 'Talk to the DIO AI agent' }).waitFor()
  await page.getByRole('button', { name: 'Voice replies off' }).waitFor({ timeout: 5000 }).catch(() => fail('voice choice not remembered'))
  if (!(await page.getByText('How do I get a price?', { exact: true }).count())) fail('conversation lost on reload')
  await page.getByRole('button', { name: 'Clear' }).click()
  await page.getByText('Try asking:').waitFor()
  ok('typing works, voice off is respected and remembered, conversation kept for the tab and can be cleared')

  /* Sinhala without a Sinhala voice */
  await page.getByRole('button', { name: 'Voice replies off' }).click()
  await page.getByRole('button', { name: 'සිංහල' }).click()
  await page.getByText('This device has no Sinhala voice').waitFor()
  ok('Sinhala chosen on a device without a Sinhala voice: the visitor is told answers come as text')

  /* Microphone blocked */
  const blocked = await open({ mode: 'blocked', heard: '', voices: english })
  await blocked.goto(`${base}/agent`)
  await blocked.getByRole('button', { name: 'Start talking' }).click()
  await blocked.getByText('The microphone is blocked').waitFor()
  if (!(await blocked.getByRole('button', { name: 'Start talking' }).isEnabled())) fail('mic button stuck after a block')
  ok('blocked microphone: clear message, the agent stays usable')

  /* Old browser + phone */
  const phone = await open({ mode: 'none', heard: '', voices: [] }, { width: 390, height: 844 })
  await phone.goto(`${base}/`)
  await phone.getByRole('button', { name: 'Open menu' }).click()
  await phone.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Agent mode' }).click()
  await phone.getByText('Talking works in Chrome, Edge and Safari').waitFor()
  if (await phone.getByRole('button', { name: 'Start talking' }).isEnabled()) fail('mic usable without speech support')
  await phone.getByLabel('Type your question…').fill('Do you train our staff?')
  await phone.getByRole('button', { name: 'Send' }).click()
  await phone.getByText(/trains your staff/).waitFor()
  const wide = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (wide > 0) fail(`phone page is ${wide}px too wide`)
  ok('phone: in the menu, fits the screen, typing works where the browser cannot listen')
  if (shots) {
    await phone.evaluate(() => scrollTo(0, 0))
    await phone.screenshot({ path: `${shots}/agent-phone.png`, fullPage: true })
  }

  if (errors.length) fail(`browser errors:\n${errors.join('\n')}`)
  console.log('ALL CHECKS PASSED')
} catch (e) {
  console.error('✘', e.message)
  process.exitCode = 1
} finally {
  await browser.close()
}
