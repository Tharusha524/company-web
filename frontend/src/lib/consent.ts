import { useSyncExternalStore } from 'react'

/**
 * Cookie choice for content from other companies (YouTube videos, chat widgets).
 * Our own visitor statistics are cookieless and need no consent.
 *   'all'       — third-party embeds may load
 *   'necessary' — show a click-to-load placeholder instead
 *   null        — not chosen yet (the notice is shown)
 */
export type Consent = 'all' | 'necessary' | null

const KEY = 'dio-consent'
const OPEN_EVENT = 'dio-consent-open'
const listeners = new Set<() => void>()

function read(): Consent {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'all' || v === 'necessary' ? v : null
  } catch {
    return null
  }
}

let current: Consent = typeof window === 'undefined' ? null : read()

export function setConsent(value: Exclude<Consent, null>) {
  current = value
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  listeners.forEach((l) => l())
}

export function useConsent(): Consent {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => null,
  )
}

/** Re-open the cookie notice (footer "Cookie settings"). */
export function openConsentNotice() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

export function onConsentNoticeOpen(handler: () => void) {
  window.addEventListener(OPEN_EVENT, handler)
  return () => window.removeEventListener(OPEN_EVENT, handler)
}
