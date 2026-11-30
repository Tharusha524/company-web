import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Cookie } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { onConsentNoticeOpen, setConsent, useConsent } from '@/lib/consent'
import { useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

/** Asks once whether content from other companies (videos, chat) may set cookies. */
export function CookieBanner() {
  const t = useText()
  const consent = useConsent()
  const { data: settings } = useSettings()
  const reduced = useReducedMotion()
  const [reopened, setReopened] = useState(false)

  useEffect(() => onConsentNoticeOpen(() => setReopened(true)), [])

  const show = !!settings && settings['cookies.banner'] !== false && (consent === null || reopened)
  const choose = (value: 'all' | 'necessary') => {
    setConsent(value)
    setReopened(false)
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="region"
          aria-label={t('cookies.title')}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-24 z-[60] mx-auto max-w-xl rounded-2xl border border-white/10 bg-navy-900/95 p-5 text-white shadow-2xl backdrop-blur-xl sm:bottom-6 sm:left-6 sm:right-auto sm:mx-0"
        >
          <div className="flex gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-500/15 text-teal-300">
              <Cookie className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display font-semibold">{t('cookies.title')}</p>
              <p className="mt-1 text-sm leading-relaxed text-white/70">
                {t('cookies.text')}{' '}
                <Link to="/cookie-policy" className="font-medium text-teal-300 underline-offset-4 hover:underline">
                  {t('cookies.policy')}
                </Link>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => choose('all')}
                  className="rounded-full bg-teal-500 px-5 py-2 text-sm font-semibold text-navy-950 transition hover:bg-teal-400"
                >
                  {t('cookies.accept')}
                </button>
                <button
                  type="button"
                  onClick={() => choose('necessary')}
                  className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  {t('cookies.necessary')}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
