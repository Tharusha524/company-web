import { Globe, Mail, MapPin, Phone, type LucideIcon } from 'lucide-react'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { GlowCard } from '@/components/motion/GlowCard'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ContactForm } from '@/features/forms/ContactForm'
import { settingText, useSettings } from '@/lib/queries'

function ContactCard({ icon: Icon, label, value, href }: { icon: LucideIcon; label: string; value: string; href?: string }) {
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
  const { data: settings } = useSettings()
  const phone = settingText(settings, 'contact.phone')
  const email = settingText(settings, 'contact.email')
  const address = settingText(settings, 'contact.address')
  const website = settingText(settings, 'contact.website')
  const hours = settingText(settings, 'contact.business_hours')

  return (
    <>
      <Seo title="Contact" description="Contact DIO Solutions about ERP, POS, payroll, gym management and BizOS software." />
      <PageHero
        crumbs={[{ label: 'Contact' }]}
        eyebrow={<HeroBadge>Contact</HeroBadge>}
        title="Let’s talk about your business"
        text="Send us a message and our team will get back to you. Prefer to talk? Call us directly."
      />

      <section className="relative py-24">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
          <div className="space-y-4">
            <Reveal>
              <h2 className="font-display text-2xl font-bold text-white">Contact details</h2>
              <p className="mt-2 text-white/60">We are happy to visit your business to understand your needs.</p>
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
              <h2 className="font-display text-2xl font-bold text-white">Send us a message</h2>
              <p className="mt-2 mb-8 text-white/60">Fields marked * are required.</p>
              <ContactForm />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
