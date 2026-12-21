import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { landingCampaign } from './campaign'
import { useSettings } from './queries'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

/**
 * Sends one anonymous page view per page change (no cookies, nothing personal).
 * Skipped when switched off in the admin or when the browser asks not to be tracked.
 */
export function usePageTracking() {
  const { pathname } = useLocation()
  const { data: settings } = useSettings()
  // Send straight away (the server ignores it when statistics are switched off), so a quick
  // first page is not lost while settings are still loading.
  const enabled = settings?.['analytics.enabled'] !== false
  const first = useRef(true)
  const last = useRef({ path: '', at: 0 })

  useEffect(() => {
    if (!enabled || navigator.doNotTrack === '1' || import.meta.env.MODE === 'test') return
    // Never count the same page twice within two seconds (React dev mode runs effects twice).
    if (last.current.path === pathname && Date.now() - last.current.at < 2000) return
    last.current = { path: pathname, at: Date.now() }
    // Only the first page of a visit has an outside referrer worth counting.
    // The same goes for the advertisement they clicked.
    const body = JSON.stringify({ path: pathname, ...(first.current ? { referrer: document.referrer, ...(landingCampaign ? { campaign: landingCampaign } : {}) } : {}) })
    first.current = false
    try {
      if (!navigator.sendBeacon?.(`${API_BASE}/track`, body)) {
        void fetch(`${API_BASE}/track`, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => undefined)
      }
    } catch {
      // Statistics must never break the website.
    }
  }, [pathname, enabled])
}
