import { motion } from 'motion/react'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { Reveal } from '@/components/motion/Reveal'
import { Spotlight } from '@/components/motion/Spotlight'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { settingText, useDemoHref, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

/** Closing call-to-action with a rotating glow border. Used on every page. */
export function CtaBand({
  title: titleProp,
  text: textProp,
  button: buttonProp,
}: {
  title?: string
  text?: string
  button?: { label: string; url: string }
}) {
  const t = useText()
  const title = titleProp ?? t('cta.default.title')
  const text = textProp ?? t('cta.default.text')
  const demoHref = useDemoHref()
  const button = buttonProp ?? { label: t('cta.default.button'), url: demoHref }
  const { data: settings } = useSettings()
  const phone = settingText(settings, 'contact.phone')

  return (
    <section className="px-6 py-24">
      <Reveal className="mx-auto max-w-(--container-content)">
        <div className="relative overflow-hidden rounded-[2rem] bg-navy-950 p-px">
          <motion.div
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 aspect-square w-[150%] -translate-x-1/2 -translate-y-1/2 bg-[conic-gradient(from_0deg,transparent_0deg,#28A2A2_60deg,transparent_120deg,transparent_360deg)]"
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          />
          <div className="relative overflow-hidden rounded-[calc(2rem-1px)] bg-navy-950 px-8 py-16 text-white sm:px-16 sm:py-20">
            <Spotlight color="rgba(40,162,162,0.20)" size={500} />
            <OrbitArcs tone="dark" className="pointer-events-none absolute -top-64 -right-40 w-[40rem] max-w-none" />
            <div className="relative flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-5xl">{title}</h2>
                <p className="mt-4 text-lg text-white/70">
                  {text}
                  {phone && (
                    <>
                      {' '}
                      Call{' '}
                      <a
                        href={`tel:${phone.replace(/[^+\d]/g, '')}`}
                        className="font-semibold whitespace-nowrap text-teal-400 underline-offset-4 hover:underline"
                      >
                        {phone}
                      </a>
                      .
                    </>
                  )}
                </p>
              </div>
              <ButtonLink to={button.url} size="lg" arrow magnetic>
                {button.label}
              </ButtonLink>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
