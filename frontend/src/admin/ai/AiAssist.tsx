import { Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { aiError, useAiAssist, useAiConfigured, type AiAction } from './useAi'

const LABELS: Record<AiAction, string> = {
  improve: 'Improve the wording',
  shorten: 'Make it shorter',
  seo: 'Write a Google description',
  translate_si: 'Translate to Sinhala',
  translate_ta: 'Translate to Tamil',
}

/**
 * Small "AI" menu next to a text field. The result replaces the text only after the user
 * picks an action, and they can undo with Ctrl+Z / editing as usual.
 */
export function AiMenu({ text, onResult, actions = ['improve', 'shorten'], html = false }: { text: string; onResult: (t: string) => void; actions?: AiAction[]; html?: boolean }) {
  const configured = useAiConfigured()
  const assist = useAiAssist()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  if (!configured) return null
  const run = (action: AiAction) => {
    setOpen(false)
    setError(null)
    assist.mutate({ action, text, html }, { onSuccess: onResult, onError: (e) => setError(aiError(e)) })
  }

  return (
    <div ref={box} className="relative inline-flex items-center gap-2">
      <button
        type="button"
        disabled={!text.trim() || assist.isPending}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-40"
      >
        <Sparkles className="size-3.5" aria-hidden="true" /> {assist.isPending ? 'Writing…' : 'AI'}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
      {open && (
        <ul role="menu" className="absolute top-6 right-0 z-30 w-56 rounded-xl bg-white p-1 shadow-lift ring-1 ring-line">
          {actions.map((a) => (
            <li key={a} role="none">
              <button type="button" role="menuitem" onClick={() => run(a)} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-navy-800 hover:bg-surface">{LABELS[a]}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
