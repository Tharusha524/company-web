import { useMutation } from '@tanstack/react-query'
import { Bot, Send, Sparkles, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { api } from '@/lib/api'
import { settingText, useSettings, withLang } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  links?: { title: string; url: string }[]
}
const KEY = 'dio-assistant'

function load(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as ChatMessage[]).slice(-20) : []
  } catch {
    return []
  }
}

/** Turns "/products/erp" style paths inside an answer into links. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\/(?:[a-z0-9-]+\/?)+)/g)
  return (
    <>
      {parts.map((p, i) =>
        /^\/[a-z0-9-]/.test(p) ? (
          <Link key={i} to={p.replace(/\/$/, '')} className="font-medium text-teal-300 underline underline-offset-2">{p}</Link>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}

/**
 * Website chat assistant: AI answers from the website's own content when an API key is set,
 * free FAQ answers otherwise. Conversation is kept only for this browser tab.
 */
export function AssistantWidget() {
  const t = useText()
  const reduced = useReducedMotion()
  const { data: settings } = useSettings()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>(load)
  const [input, setInput] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-20)))
    } catch {
      // storage blocked: fine
    }
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: reduced ? 'auto' : 'smooth' })
  }, [messages, reduced])
  useEffect(() => {
    if (!open) return
    field.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const ask = useMutation({
    mutationFn: (history: ChatMessage[]) =>
      api.post<{ data: { reply: string; links: { title: string; url: string }[] } }>(withLang('/assistant'), {
        messages: history.slice(-11).map(({ role, content }) => ({ role, content })),
      }).then((r) => r.data),
    onSuccess: (d) => setMessages((m) => [...m, { role: 'assistant', content: d.reply, links: d.links }]),
    onError: () => setMessages((m) => [...m, { role: 'assistant', content: t('assistant.error') }]),
  })

  // Agent mode is the same assistant with a face and voice: no second chat button there.
  if (!settings || settings['assistant.enabled'] === false || pathname === '/agent') return null

  const send = (text: string) => {
    const content = text.trim().slice(0, 1000)
    if (!content || ask.isPending) return
    const next = [...messages, { role: 'user' as const, content }]
    setMessages(next)
    setInput('')
    ask.mutate(next)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(input)
  }
  const greeting = settingText(settings, 'assistant.greeting') ?? t('assistant.title')
  const suggestions = [t('assistant.suggest1'), t('assistant.suggest2'), t('assistant.suggest3')]

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="dio-assistant"
        aria-label={open ? t('assistant.close') : t('assistant.open')}
        className="fixed right-4 bottom-22 z-[55] grid size-14 place-items-center rounded-full bg-teal-500 text-navy-950 shadow-[0_10px_30px_-6px_rgba(79,192,191,0.6)] ring-1 ring-white/20 transition hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:right-6 sm:bottom-24"
      >
        {open ? <X className="size-6" aria-hidden="true" /> : <Bot className="size-6" aria-hidden="true" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id="dio-assistant"
            role="dialog"
            aria-label={t('assistant.title')}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-3 bottom-38 z-[56] flex max-h-[min(36rem,calc(100dvh-11rem))] flex-col overflow-hidden rounded-3xl border border-white/10 bg-navy-900/95 text-white shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-42 sm:w-96"
          >
            <header className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
              <span className="grid size-9 place-items-center rounded-xl bg-teal-500/15 text-teal-300"><Sparkles className="size-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold">{t('assistant.title')}</p>
                <p className="text-xs text-white/50">{t('assistant.subtitle')}</p>
              </div>
            </header>
            <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
              <p className="rounded-2xl rounded-tl-sm bg-white/[0.06] px-4 py-3 text-sm">{greeting}</p>
              {messages.length === 0 && (
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-teal-400/30 px-3 py-1.5 text-xs font-medium text-teal-200 hover:bg-teal-500/10">{s}</button>
                  ))}
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'flex justify-end' : ''}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${m.role === 'user' ? 'rounded-tr-sm bg-teal-500 text-navy-950' : 'rounded-tl-sm bg-white/[0.06]'}`}>
                    {m.role === 'assistant' ? <Rich text={m.content} /> : m.content}
                    {m.links && m.links.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {m.links.map((l) => <li key={l.url}><Link to={l.url} className="text-xs font-semibold text-teal-300 underline underline-offset-2">{l.title} →</Link></li>)}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
              {ask.isPending && <p className="text-xs text-white/50">{t('assistant.thinking')}</p>}
            </div>
            <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-3">
              <label htmlFor="assistant-input" className="sr-only">{t('assistant.placeholder')}</label>
              <input id="assistant-input" ref={field} value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder={t('assistant.placeholder')} className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm placeholder:text-white/40 focus:border-teal-400 focus:outline-none" />
              <button type="submit" disabled={!input.trim() || ask.isPending} aria-label={t('assistant.send')} className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-500 text-navy-950 hover:bg-teal-400 disabled:opacity-50"><Send className="size-4" aria-hidden="true" /></button>
            </form>
            <p className="px-5 pb-3 text-[11px] text-white/40">{t('assistant.note')} <Link to="/contact" className="underline">{t('assistant.human')}</Link></p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
