import { Globe, Mail, MapPin, Phone, type LucideIcon } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Aurora } from '@/components/brand/Aurora'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { GlowCard } from '@/components/motion/GlowCard'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ContactForm } from '@/features/forms/ContactForm'
import { settingText, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

// WebGL globe is loaded only when the Contact page is opened.
const ContactGlobe = lazy(() => import('@/components/brand/ContactGlobe'))

function ContactCard({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: LucideIcon
  label: string
  value: string
  href?: string
}) {
  const content = (
    <GlowCard className="group flex items-start gap-4 rounded-2xl border border-white/10 bg-[#0f2236] p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)]">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-500/15 text-teal-300 transition group-hover:bg-teal-600 group-hover:text-white">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-xs font-semibold tracking-wider text-white/60 uppercase">{label}</span>
        <span className="mt-1 block font-semibold break-words text-white">{value}</span>
      </span>
    </GlowCard>
  )
  return href ? (
    <a href={href} className="block rounded-2xl">
      {content}
    </a>
  ) : (
    content
  )
}

export function ContactPage() {
  const t = useText()
  const { data: settings } = useSettings()
  const phone = settingText(settings, 'contact.phone')
  const email = settingText(settings, 'contact.email')
  const address = settingText(settings, 'contact.address')
  const website = settingText(settings, 'contact.website')
  const hours = settingText(settings, 'contact.business_hours')

  return (
    <>
      <Seo title={t('contact.seo.title')} description={t('contact.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Contact' }]}
        eyebrow={<HeroBadge>{t('contact.hero.eyebrow')}</HeroBadge>}
        title={t('contact.hero.title')}
        text={t('contact.hero.text')}
      />

      <section className="relative py-24">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
          <div className="space-y-4">
            <Reveal>
              <h2 className="font-display text-2xl font-bold text-white">{t('contact.details.title')}</h2>
              <p className="mt-2 text-white/60">{t('contact.details.text')}</p>
            </Reveal>
            {phone && (
              <Reveal delay={0.05}>
                <ContactCard icon={Phone} label="Phone" value={phone} href={`tel:${phone.replace(/[^+\d]/g, '')}`} />
              </Reveal>
            )}
            {email && (
              <Reveal delay={0.1}>
                <ContactCard icon={Mail} label="Email" value={email} href={`mailto:${email}`} />
              </Reveal>
            )}
            {address && (
              <Reveal delay={0.15}>
                <ContactCard icon={MapPin} label="Address" value={address} />
              </Reveal>
            )}
            {website && (
              <Reveal delay={0.2}>
                <ContactCard icon={Globe} label="Website" value={website.replace(/^https?:\/\//, '')} />
              </Reveal>
            )}
            {hours && <p className="pt-2 text-sm text-white/60">Business hours: {hours}</p>}
          </div>

          <Reveal delay={0.1}>
            <div className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] sm:p-10">
              <h2 className="font-display text-2xl font-bold text-white">{t('contact.form.title')}</h2>
              <p className="mt-2 mb-8 text-white/60">{t('contact.form.text')}</p>
              <ContactForm />
            </div>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden py-24">
        <Aurora variant="navy" />
        <div className="relative mx-auto grid max-w-(--container-content) items-center gap-12 px-6 lg:grid-cols-2">
          <Reveal>
            <p className="text-sm font-semibold tracking-widest text-teal-400 uppercase">
              {t('contact.globe.eyebrow')}
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">{t('contact.globe.title')}</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/65">{t('contact.globe.text')}</p>
            {address && (
              <p className="mt-8 inline-flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-white/80">
                <MapPin className="mt-0.5 size-5 shrink-0 text-teal-400" aria-hidden="true" />
                {address}
              </p>
            )}
          </Reveal>
          <div className="relative mx-auto w-full max-w-md lg:max-w-xl">
            <div aria-hidden="true" className="absolute inset-[12%] rounded-full bg-teal-500/20 blur-[80px]" />
            <Suspense fallback={<div className="aspect-square w-full" />}>
              <ContactGlobe />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  )
}
