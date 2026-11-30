import { LOCALES } from './locale'
import { useSettings } from './queries'

/** Languages switched on in Admin → Settings (English always). */
export function useEnabledLocales() {
  const { data: settings } = useSettings()
  const raw = settings?.['general.locales']
  const enabled = Array.isArray(raw) ? raw : ['en']
  return LOCALES.filter((l) => l.code === 'en' || enabled.includes(l.code))
}

