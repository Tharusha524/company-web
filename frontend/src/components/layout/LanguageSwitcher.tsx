import { Check, Globe } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { LOCALES, setLocale, useLocale, type Locale } from '@/lib/locale'
import { useEnabledLocales } from '@/lib/useEnabledLocales'
import { useSettings } from '@/lib/queries'

/** Switch language, then reload all website content in that language. */
function useChangeLocale() {
  return (code: Locale) => setLocale(code)
}

/** Keeps the chosen language valid: if it is switched off in the admin, go back to English. */
export function LocaleGuard() {
  const { data: settings } = useSettings()
  const locale = useLocale()
  const change = useChangeLocale()
  const enabled = useEnabledLocales()
  useEffect(() => {
    if (settings && !enabled.some((l) => l.code === locale)) change('en')
  }, [settings, enabled, locale, change])
  return null
}

/** Desktop: small globe menu in the header. Hidden when only English is on. */
export function LanguageMenu() {
  const locales = useEnabledLocales()
  const locale = useLocale()
  const change = useChangeLocale()
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (locales.length < 2) return null
  const active = LOCALES.find((l) => l.code === locale) ?? LOCALES[0]!

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Language: ${active.label}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
      >
        <Globe className="size-4" aria-hidden="true" /> {active.short}
      </button>
      {open && (
        <ul id={id} role="menu" className="absolute right-0 mt-2 w-40 overflow-hidden rounded-2xl border border-white/10 bg-navy-900/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {locales.map((l) => (
            <li key={l.code} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={l.code === locale}
                lang={l.code}
                onClick={() => {
                  change(l.code)
                  setOpen(false)
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-white/85 hover:bg-white/10"
              >
                {l.label}
                {l.code === locale && <Check className="size-4 text-teal-300" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Mobile menu: a row of language buttons. */
export function LanguageButtons() {
  const locales = useEnabledLocales()
  const locale = useLocale()
  const change = useChangeLocale()
  if (locales.length < 2) return null
  return (
    <div role="group" aria-label="Language" className="flex gap-2">
      {locales.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={l.code === locale}
          onClick={() => change(l.code)}
          className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${l.code === locale ? 'border-teal-400 bg-teal-500 text-navy-950' : 'border-white/15 text-white/80 hover:bg-white/10'}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}
