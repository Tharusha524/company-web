/**
 * Which advertisement the visitor clicked (utm_source, utm_campaign… in the link). Remembered only
 * until the browser tab is closed, and sent with the first page view and with any form they send.
 */
const KEY = 'dio-campaign'

/** Reads the link the visit started with. */
export function campaignFromLink(search: string): string | null {
  const p = new URLSearchParams(search)
  const out = new URLSearchParams()
  if (p.get('utm_source')) {
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const v = p.get(k)
      if (v) out.set(k, v.slice(0, 100))
    }
  } else if (p.get('gclid')) {
    out.set('utm_source', 'google')
    out.set('utm_medium', 'paid')
  } else if (p.get('fbclid')) {
    out.set('utm_source', 'facebook')
    out.set('utm_medium', 'social')
  }
  return out.size > 0 ? out.toString() : null
}

/** Read once, when the website opens — later page changes lose the link details. */
export const landingCampaign = typeof window === 'undefined' ? null : campaignFromLink(window.location.search)
if (landingCampaign) {
  try {
    sessionStorage.setItem(KEY, landingCampaign)
  } catch {
    // Private mode: the form still gets it from landingCampaign below.
  }
}

export function currentCampaign(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? landingCampaign
  } catch {
    return landingCampaign
  }
}
