import type { Media } from '@/types/content'

/** Portrait screenshots (phone apps) get a phone frame instead of a browser window. */
export const isPortrait = (m: Media) => (m.height ?? 0) > (m.width ?? 1)
