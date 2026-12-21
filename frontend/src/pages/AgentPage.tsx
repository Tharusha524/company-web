import { useMutation } from '@tanstack/react-query'
import { CalendarCheck, FileText, Mic, MicOff, Send, Square, Trash2, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Rich } from '@/components/layout/AssistantWidget'
import { AgentFace } from '@/features/agent/AgentFace'
import { canDraw3d } from '@/features/agent/support'
import { STATE_VISUALS } from '@/features/agent/face/stateVisuals'
import type { AssistantState } from '@/features/agent/types'
import { canListen, canSpeak, hasSinhalaVoice, listen, pickVoice, speak, type VoiceLang } from '@/features/agent/voice'
import { api } from '@/lib/api'
import { useLocale } from '@/lib/locale'
import { useDemoHref, useSettings, withLang } from '@/lib/queries'
import { useText, type TextKey } from '@/lib/siteTexts'
import { NotFoundPage } from './NotFoundPage'

interface Message {
  role: 'user' | 'assistant'
  content: string
  links?: { title: string; url: string }[]
}
const KEY = 'dio-agent'
const VOICE_KEY = 'dio-agent-voice'

function load(): Message[] {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Message[]).slice(-20) : []
  } catch {
    return []
  }
}

/** The browser's voices arrive a moment after the page opens. */
function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => (canSpeak() ? speechSynthesis.getVoices() : []))
  useEffect(() => {
    if (!canSpeak()) return
    const update = () => setVoices(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  return voices
}

const STATE_TEXT: Record<AssistantState, TextKey> = {
  idle: 'agent.state.idle',
  listening: 'agent.state.listening',
  thinking: 'agent.state.thinking',
  speaking: 'agent.state.speaking',
  executing: 'agent.state.thinking',
  error: 'agent.state.error',
}

/**
 * Agent mode: the JARVIS 3D face as a voice agent for visitors. It uses the same AI as the
 * chat assistant (Gemini or Claude key; free FAQ answers without one) and the browser's own
 * free speech recognition and voices.
 */
export function AgentPage() {
  const t = useText()
  const locale = useLocale()
  const demoHref = useDemoHref()
  const { data: settings } = useSettings()
  const voices = useVoices()
  const listenSupported = canListen()

  const [messages, setMessages] = useState<Message[]>(load)
  const [state, setState] = useState<AssistantState>('idle')
  const [lang, setLang] = useState<VoiceLang>(locale === 'si' ? 'si' : 'en')
  const [voiceOn, setVoiceOn] = useState(() => {
    try {
      return localStorage.getItem(VOICE_KEY) !== 'off'
    } catch {
      return true
    }
  })
  const [heard, setHeard] = useState('')
  const [notice, setNotice] = useState<TextKey | null>(null)
  const [input, setInput] = useState('')
  const [faceReady, setFaceReady] = useState(false)
  const [noFace, setNoFace] = useState(() => !canDraw3d())

  const list = useRef<HTMLDivElement>(null)
  const stopListening = useRef<(() => void) | null>(null)
  const stopSpeaking = useRef<(() => void) | null>(null)
  const live = useRef({ state, messages, voiceOn, voices, soundAt: 0, wordAt: 0 })
  useEffect(() => {
    Object.assign(live.current, { state, messages, voiceOn, voices })
  })

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-20)))
    } catch {
      // storage blocked: fine
    }
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  // Leaving the page stops the microphone and the voice.
  useEffect(
    () => () => {
      stopListening.current?.()
      if (canSpeak()) speechSynthesis.cancel()
    },
    [],
  )

  /** Loudness for the face (0–1): the browser does not give the real level, so it follows words and sounds. */
  const readAudioLevel = useCallback(() => {
    const now = performance.now()
    const { state: s, soundAt, wordAt } = live.current
    const time = now / 1000
    if (s === 'speaking') {
      const word = Math.max(0, 1 - (now - wordAt) / 260)
      return Math.min(1, 0.22 + 0.42 * Math.abs(Math.sin(time * 11)) * (0.6 + 0.4 * Math.sin(time * 3.7)) + word * 0.3)
    }
    if (s === 'listening') return soundAt ? 0.22 + 0.22 * Math.abs(Math.sin(time * 9)) : 0.06
    return 0
  }, [])

  const say = (reply: string) => {
    const { voiceOn: on, voices: all } = live.current
    if (!on || !canSpeak()) {
      setState('idle')
      return
    }
    const voice = pickVoice(all, reply)
    if (!voice) {
      if (/\p{Script=Sinhala}/u.test(reply)) setNotice('agent.noSinhalaVoice')
      setState('idle')
      return
    }
    stopSpeaking.current = speak(reply, voice, {
      onStart: () => setState('speaking'),
      onWord: () => {
        live.current.wordAt = performance.now()
      },
      onEnd: () => {
        stopSpeaking.current = null
        setState((s) => (s === 'speaking' || s === 'thinking' ? 'idle' : s))
      },
    })
  }

  const ask = useMutation({
    mutationFn: (history: Message[]) =>
      api
        .post<{ data: { reply: string; links: { title: string; url: string }[] } }>(withLang('/assistant'), {
          messages: history.slice(-11).map(({ role, content }) => ({ role, content })),
          voice: true,
        })
        .then((r) => r.data),
    onSuccess: (d) => {
      setMessages((m) => [...m, { role: 'assistant', content: d.reply, links: d.links }])
      say(d.reply)
    },
    onError: () => {
      setMessages((m) => [...m, { role: 'assistant', content: t('assistant.error') }])
      setState('error')
      window.setTimeout(() => setState((s) => (s === 'error' ? 'idle' : s)), 2500)
    },
  })

  const send = (text: string) => {
    const content = text.trim().slice(0, 1000)
    if (!content || ask.isPending) return
    stopSpeaking.current?.()
    const next = [...live.current.messages, { role: 'user' as const, content }]
    setMessages(next)
    setInput('')
    setNotice(null)
    setState('thinking')
    ask.mutate(next)
  }

  const startListening = () => {
    stopSpeaking.current?.()
    setNotice(null)
    setHeard('')
    live.current.soundAt = 0
    setState('listening')
    stopListening.current = listen(lang, {
      onPartial: setHeard,
      onSound: () => {
        live.current.soundAt = performance.now()
      },
      onFinal: (text) => {
        stopListening.current = null
        setHeard('')
        if (text) send(text)
        else {
          setState('idle')
          setNotice('agent.nothing')
        }
      },
      onError: (code) => {
        stopListening.current = null
        setHeard('')
        setState('idle')
        setNotice(
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'agent.blocked'
            : code === 'no-speech'
              ? 'agent.nothing'
              : 'agent.voiceError',
        )
      },
    })
  }

  const micPressed = () => {
    if (state === 'listening') stopListening.current?.()
    else if (state !== 'thinking') startListening()
  }

  const toggleVoice = () => {
    const on = !voiceOn
    setVoiceOn(on)
    if (!on) stopSpeaking.current?.()
    try {
      localStorage.setItem(VOICE_KEY, on ? 'on' : 'off')
    } catch {
      // storage blocked: fine
    }
  }

  const clear = () => {
    stopSpeaking.current?.()
    setMessages([])
    setNotice(null)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(input)
  }

  if (settings && settings['assistant.enabled'] === false) return <NotFoundPage />

  const visual = STATE_VISUALS[state]
  const status = state === 'idle' && !listenSupported ? t('agent.state.idleTyping') : t(STATE_TEXT[state])
  const sinhalaMissing = lang === 'si' && voiceOn && canSpeak() && voices.length > 0 && !hasSinhalaVoice(voices)
  const shownNotice: TextKey | null = notice ?? (!listenSupported ? 'agent.unsupported' : null)
  const suggestions = [t('assistant.suggest1'), t('assistant.suggest2'), t('assistant.suggest3')]

  return (
    <section className="relative -mt-20 overflow-hidden bg-[#030b16] pt-20 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_35%_45%,rgba(31,182,255,0.16),transparent_70%)]"
      />
      <div className="relative mx-auto grid max-w-(--container-content) gap-8 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:py-12">
        {/* The agent */}
        <div className="flex min-w-0 flex-col items-center text-center">
          <p className="text-xs font-semibold tracking-[0.25em] text-cyan-300/80 uppercase">{t('agent.eyebrow')}</p>
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{t('agent.title')}</h1>
          <p className="mt-3 max-w-xl text-sm text-white/65 sm:text-base">{t('agent.text')}</p>

          <div className="relative mt-2 aspect-square w-full max-w-[min(34rem,52vh)] min-w-64">
            <AgentFace
              state={state}
              failed={noFace}
              readAudioLevel={readAudioLevel}
              onReady={() => setFaceReady(true)}
              onFailure={() => setNoFace(true)}
            />
            {!faceReady && !noFace && (
              <div role="status" className="absolute inset-0 grid place-items-center text-sm text-white/60">
                <span className="flex flex-col items-center gap-3">
                  <span className="size-10 animate-spin rounded-full border-2 border-white/15 border-t-cyan-300" />
                  {t('agent.loading')}
                </span>
              </div>
            )}
          </div>

          <p
            role="status"
            className="mt-1 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-sm"
          >
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full shadow-[0_0_12px_currentColor]"
              style={{ backgroundColor: visual.primary, color: visual.primary }}
            />
            {status}
          </p>
          <p className="mt-2 min-h-6 max-w-xl text-base text-cyan-100/90 italic" aria-live="polite">
            {heard && `“${heard}”`}
          </p>

          {/* Controls */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
            <div
              role="group"
              aria-label={t('agent.lang')}
              className="flex rounded-full border border-white/15 p-1 text-sm"
            >
              {(['en', 'si'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  disabled={state === 'listening'}
                  onClick={() => setLang(code)}
                  className={`rounded-full px-3.5 py-1.5 font-medium transition ${lang === code ? 'bg-cyan-400/20 text-cyan-100' : 'text-white/60 hover:text-white'}`}
                >
                  {code === 'en' ? 'English' : 'සිංහල'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={micPressed}
              disabled={!listenSupported || state === 'thinking'}
              aria-label={state === 'listening' ? t('agent.mic.stop') : t('agent.mic.start')}
              className={`relative grid size-20 place-items-center rounded-full text-[#031018] transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40 ${state === 'listening' ? 'bg-teal-300 shadow-[0_0_40px_rgba(34,230,208,0.7)]' : 'bg-cyan-400 shadow-[0_0_30px_rgba(56,200,255,0.45)] hover:bg-cyan-300'}`}
            >
              {state === 'listening' && (
                <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-teal-300/40" />
              )}
              {state === 'listening' ? (
                <Square className="relative size-7" aria-hidden="true" />
              ) : listenSupported ? (
                <Mic className="relative size-8" aria-hidden="true" />
              ) : (
                <MicOff className="relative size-8" aria-hidden="true" />
              )}
            </button>

            {state === 'speaking' ? (
              <button
                type="button"
                onClick={() => stopSpeaking.current?.()}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/10"
              >
                <Square className="size-4" aria-hidden="true" /> {t('agent.speech.stop')}
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleVoice}
                aria-pressed={voiceOn}
                disabled={!canSpeak()}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-40"
              >
                {voiceOn ? (
                  <Volume2 className="size-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="size-4" aria-hidden="true" />
                )}
                {voiceOn ? t('agent.voice.on') : t('agent.voice.off')}
              </button>
            )}
          </div>

          {(shownNotice || sinhalaMissing || noFace) && (
            <div className="mt-5 max-w-lg space-y-2 text-sm text-amber-100/90">
              {shownNotice && <p>{t(shownNotice)}</p>}
              {sinhalaMissing && shownNotice !== 'agent.noSinhalaVoice' && <p>{t('agent.noSinhalaVoice')}</p>}
              {noFace && <p>{t('agent.noFace')}</p>}
            </div>
          )}
        </div>

        {/* Conversation */}
        <aside className="flex max-h-[44rem] min-h-[28rem] min-w-0 flex-col overflow-hidden rounded-3xl border border-cyan-300/15 bg-[#06182a]/80 shadow-[0_0_60px_-20px_rgba(31,182,255,0.35)]">
          <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <h2 className="font-display font-semibold">{t('agent.conversation')}</h2>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white/55 hover:text-white"
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> {t('agent.clear')}
              </button>
            )}
          </header>
          <div ref={list} className="flex-1 space-y-4 overflow-y-auto px-5 py-4" aria-live="polite">
            {messages.length === 0 && (
              <div>
                <p className="text-sm text-white/60">{t('agent.empty')}</p>
                <div className="mt-3 flex flex-col items-start gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-2xl border border-cyan-300/25 px-3.5 py-2 text-left text-sm text-cyan-100 hover:bg-cyan-400/10"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'text-right' : ''}>
                <p className="mb-1 text-[11px] font-semibold tracking-wide text-white/40 uppercase">
                  {m.role === 'user' ? t('agent.you') : t('agent.name')}
                </p>
                <div
                  className={`inline-block max-w-[90%] rounded-2xl px-4 py-3 text-left text-sm leading-relaxed whitespace-pre-line ${m.role === 'user' ? 'rounded-tr-sm bg-cyan-400 text-[#031018]' : 'rounded-tl-sm bg-white/[0.06]'}`}
                >
                  {m.role === 'assistant' ? <Rich text={m.content} /> : m.content}
                  {m.links && m.links.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {m.links.map((l) => (
                        <li key={l.url}>
                          <Link to={l.url} className="text-xs font-semibold text-cyan-300 underline underline-offset-2">
                            {l.title} →
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            {ask.isPending && <p className="text-xs text-white/50">{t('assistant.thinking')}</p>}
          </div>
          <div className="flex gap-2 border-t border-white/10 px-3 pt-3">
            <Link
              to={demoHref}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-teal-600 px-3 py-2 text-xs font-semibold hover:bg-teal-500"
            >
              <CalendarCheck className="size-3.5" aria-hidden="true" /> {t('agent.demo')}
            </Link>
            <Link
              to="/request-a-quote"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/10"
            >
              <FileText className="size-3.5" aria-hidden="true" /> {t('agent.quote')}
            </Link>
          </div>
          <form onSubmit={submit} className="flex gap-2 p-3">
            <label htmlFor="agent-input" className="sr-only">
              {t('agent.placeholder')}
            </label>
            <input
              id="agent-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder={t('agent.placeholder')}
              className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm placeholder:text-white/40 focus:border-cyan-300 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || ask.isPending}
              aria-label={t('agent.send')}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-cyan-400 text-[#031018] hover:bg-cyan-300 disabled:opacity-50"
            >
              <Send className="size-4" aria-hidden="true" />
            </button>
          </form>
          <p className="px-5 pb-4 text-[11px] text-white/40">{t('agent.privacy')}</p>
        </aside>
      </div>
    </section>
  )
}
