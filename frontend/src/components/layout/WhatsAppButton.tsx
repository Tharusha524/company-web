import { useReducedMotion } from 'motion/react'
import { useLocation } from 'react-router'
import { settingText, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

/** WhatsApp's own logo shape (simple path, drawn in white on the brand green). */
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 5.83 2.42 8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48a.92.92 0 0 0-.66.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" />
    </svg>
  )
}

/** Floating "Chat on WhatsApp" button on every public page (switch it off in Admin → Settings). */
export function WhatsAppButton() {
  const t = useText()
  const { data: settings } = useSettings()
  const reduced = useReducedMotion()
  // On phones the agent page needs the corner for its own buttons.
  const onAgent = useLocation().pathname === '/agent'

  const number = (settingText(settings, 'contact.whatsapp') ?? settingText(settings, 'contact.phone'))?.replace(
    /\D/g,
    '',
  )
  if (!settings || settings['whatsapp.enabled'] === false || !number) return null

  const intl = number.startsWith('0') && number.length === 10 ? `94${number.slice(1)}` : number
  const message = settingText(settings, 'whatsapp.message')
  const href = `https://wa.me/${intl}${message ? `?text=${encodeURIComponent(message)}` : ''}`
  const label = t('whatsapp.label')

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={`group fixed right-4 bottom-4 z-[55] ${onAgent ? 'hidden lg:flex' : 'flex'} items-center gap-2 rounded-full bg-[#1fa855] p-3.5 text-white shadow-[0_10px_30px_-6px_rgba(31,168,85,0.6)] ring-1 ring-white/20 transition hover:bg-[#1b974c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:right-6 sm:bottom-6`}
    >
      {!reduced && (
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#1fa855]/40 [animation-duration:2.5s]"
        />
      )}
      <WhatsAppIcon className="size-7" />
      <span className="hidden max-w-0 overflow-hidden text-sm font-semibold whitespace-nowrap transition-all duration-300 group-hover:max-w-48 group-hover:pr-1 sm:inline">
        {label}
      </span>
    </a>
  )
}
