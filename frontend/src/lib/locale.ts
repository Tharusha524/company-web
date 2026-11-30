import { useSyncExternalStore } from 'react'

/** Website languages. Sinhala and Tamil appear only after they are switched on in Admin → Settings. */
export type Locale = 'en' | 'si' | 'ta'

export const LOCALES: { code: Locale; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'si', label: 'සිංහල', short: 'සිං' },
  { code: 'ta', label: 'தமிழ்', short: 'த' },
]

const KEY = 'dio-lang'
const listeners = new Set<() => void>()
const isLocale = (v: unknown): v is Locale => v === 'en' || v === 'si' || v === 'ta'

function initial(): Locale {
  if (typeof window === 'undefined') return 'en'
  // A shared link like dio.lk/products?lang=si opens in Sinhala.
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (isLocale(fromUrl)) return fromUrl
  try {
    const saved = localStorage.getItem(KEY)
    if (isLocale(saved)) return saved
  } catch {
    // storage blocked: English
  }
  return 'en'
}

let current: Locale = initial()
if (typeof document !== 'undefined') document.documentElement.lang = current

/** Used by the API helper to ask for content in this language. */
export const currentLocale = () => current

export function setLocale(next: Locale) {
  if (next === current) return
  current = next
  document.documentElement.lang = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // remembered for this visit only
  }
  listeners.forEach((l) => l())
}

export function useLocale(): Locale {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => 'en' as Locale,
  )
}
