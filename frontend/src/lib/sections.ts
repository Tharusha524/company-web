import type { Cta, Page, PageSection } from '@/types/content'

/** Safe readers for CMS page section data (structured JSON, never raw HTML). */

export function findSection(page: Page | undefined, type: string): PageSection['data'] | undefined {
  if (!page || !Array.isArray(page.sections)) return undefined
  const data = page.sections.find((s) => s?.type === type)?.data
  return data && typeof data === 'object' ? data : undefined
}

export function text(data: PageSection['data'] | undefined, key: string): string | null {
  const v = data?.[key]
  return typeof v === 'string' && v.trim() !== '' ? v : null
}

/** Only internal paths or http(s) links are accepted — never javascript: URLs. */
export function safeUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

export function cta(data: PageSection['data'] | undefined, key: string): Cta | null {
  const v = data?.[key]
  if (!v || typeof v !== 'object') return null
  const { label, url } = v as Record<string, unknown>
  const safe = safeUrl(url)
  return typeof label === 'string' && label && safe ? { label, url: safe } : null
}

export function list<T>(data: PageSection['data'] | undefined, key: string): T[] {
  const v = data?.[key]
  return Array.isArray(v) ? (v as T[]) : []
}
