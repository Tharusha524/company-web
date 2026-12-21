/**
 * Voice for Agent mode, using only what the visitor's browser already has (free, no keys):
 * listening = Web Speech recognition (Chrome, Edge, Safari), talking = speechSynthesis voices.
 */
export type VoiceLang = 'en' | 'si'

const RECOGNITION_LANG: Record<VoiceLang, string> = { en: 'en-US', si: 'si-LK' }

interface RecognitionResult {
  isFinal: boolean
  0: { transcript: string }
}
interface RecognitionEvent {
  resultIndex: number
  results: ArrayLike<RecognitionResult>
}
interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  onsoundstart: (() => void) | null
}
type RecognitionConstructor = new () => Recognition

function recognitionClass(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const canListen = () => recognitionClass() !== null
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export interface ListenHandlers {
  /** Words heard so far, while the visitor is still talking. */
  onPartial: (text: string) => void
  /** Called once with everything that was said ('' when nothing was heard). */
  onFinal: (text: string) => void
  /** The microphone picked up sound. */
  onSound: () => void
  /** 'not-allowed' (microphone blocked), 'no-speech', 'network', … */
  onError: (code: string) => void
}

/** Listens for one question. Returns a function that stops listening early (what was heard is still sent). */
export function listen(lang: VoiceLang, handlers: ListenHandlers): () => void {
  const Recognition = recognitionClass()
  if (!Recognition) {
    handlers.onError('unsupported')
    return () => {}
  }
  const r = new Recognition()
  r.lang = RECOGNITION_LANG[lang]
  r.interimResults = true
  r.continuous = false
  r.maxAlternatives = 1
  let finalText = ''
  let failed = false
  r.onsoundstart = handlers.onSound
  r.onresult = (e) => {
    let partial = ''
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const result = e.results[i]!
      if (result.isFinal) finalText += result[0].transcript
      else partial += result[0].transcript
    }
    handlers.onPartial((finalText + partial).trim())
  }
  r.onerror = (e) => {
    // "aborted" only means we stopped it ourselves.
    if (e.error === 'aborted') return
    failed = e.error !== 'no-speech'
    handlers.onError(e.error)
  }
  r.onend = () => {
    if (!failed) handlers.onFinal(finalText.trim())
  }
  try {
    r.start()
  } catch {
    handlers.onError('busy')
  }
  return () => r.stop()
}

const hasSinhala = (text: string) => /\p{Script=Sinhala}/u.test(text)

/** Best voice for the text: Sinhala text needs a Sinhala voice; English prefers natural-sounding voices. */
export function pickVoice(voices: SpeechSynthesisVoice[], text: string): SpeechSynthesisVoice | null {
  if (hasSinhala(text)) return voices.find((v) => v.lang.toLowerCase().startsWith('si')) ?? null
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|online|google/i.test(v.name) ? 4 : 0) + (/en-(gb|us)/i.test(v.lang) ? 2 : 0) + (v.localService ? 0 : 1)
  return [...english].sort((a, b) => score(b) - score(a))[0] ?? null
}

export const hasSinhalaVoice = (voices: SpeechSynthesisVoice[]) =>
  voices.some((v) => v.lang.toLowerCase().startsWith('si'))

/** What is read aloud: no web addresses, list marks or formatting characters. */
export function speechText(reply: string): string {
  return reply
    .replace(/https?:\/\/\S*[^\s.,!?)]/g, '')
    .replace(/(^|[\s(])\/[a-z0-9][a-z0-9/-]*/gi, '$1')
    .replace(/[*_#`>|]/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([.,!?])/g, '$1')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

/** Sentences of at most ~180 characters: long single utterances stop halfway in Chrome. */
export function sentences(text: string): string[] {
  const parts = text.match(/[^.!?।\n]+[.!?।]*/g) ?? []
  const out: string[] = []
  for (const raw of parts) {
    let part = raw.trim()
    while (part.length > 180) {
      const cut = part.lastIndexOf(' ', 180)
      out.push(part.slice(0, cut > 40 ? cut : 180))
      part = part.slice(cut > 40 ? cut + 1 : 180)
    }
    if (part) out.push(part)
  }
  return out
}

export interface SpeakHandlers {
  onStart: () => void
  /** A word is being spoken (not every browser reports words). */
  onWord: () => void
  onEnd: () => void
}

/** Reads the text aloud. Returns a function that stops talking. */
export function speak(text: string, voice: SpeechSynthesisVoice | null, handlers: SpeakHandlers): () => void {
  const synth = window.speechSynthesis
  synth.cancel()
  const queue = sentences(speechText(text))
  if (!voice || queue.length === 0) {
    handlers.onEnd()
    return () => {}
  }
  let done = false
  let started = false
  const finish = () => {
    if (done) return
    done = true
    window.clearInterval(watchdog)
    handlers.onEnd()
  }
  // Kept here so the browser cannot throw them away mid-sentence (a known Chrome problem).
  const utterances = queue.map((part, i) => {
    const u = new SpeechSynthesisUtterance(part)
    u.voice = voice
    u.lang = voice.lang
    u.onstart = () => {
      if (!started) handlers.onStart()
      started = true
    }
    u.onboundary = handlers.onWord
    if (i === queue.length - 1) {
      u.onend = finish
      u.onerror = finish
    }
    synth.speak(u)
    return u
  })
  // Some browsers never report the end (or never start): finish anyway.
  const began = Date.now()
  const watchdog = window.setInterval(() => {
    const idle = !synth.speaking && !synth.pending
    if ((started && idle) || (!started && Date.now() - began > 5000)) finish()
  }, 400)
  return () => {
    utterances.length = 0
    synth.cancel()
    finish()
  }
}
