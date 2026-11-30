/** Helpers shared by the pricing, product and booking pages. */

export const PERIOD: Record<string, string> = { one_time: 'one-time', month: 'per month', year: 'per year' }

/** YouTube or Vimeo link → privacy-friendly embed address (null for other links). */
export function embedUrl(url: string): string | null {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    let id: string | null = null
    if (host === 'youtu.be') id = u.pathname.slice(1)
    else if (host === 'youtube.com') id = u.searchParams.get('v') ?? (/^\/(embed|shorts)\/([\w-]+)/.exec(u.pathname)?.[2] ?? null)
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&autoplay=1`
    if (host === 'vimeo.com') {
      const v = /^\/(\d+)/.exec(u.pathname)?.[1]
      if (v) return `https://player.vimeo.com/video/${v}?dnt=1&autoplay=1`
    }
  } catch {
    // not a valid link
  }
  return null
}

