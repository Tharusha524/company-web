import { Globe, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router'
import { openConsentNotice } from '@/lib/consent'
import { settingText, useFeatures, useMenu, useProducts, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'
import { NewsletterSignup } from './NewsletterSignup'

const currentYear = new Date().getFullYear()

export function SiteFooter() {
  const t = useText()
  const { data: settings } = useSettings()
  const features = useFeatures()
  const { data: products } = useProducts()
  const { data: companyMenu } = useMenu('footer_company')
  const { data: legalMenu } = useMenu('legal')

  const name = settingText(settings, 'company.name') ?? 'DIO Solutions'
  const tagline = settingText(settings, 'company.tagline')
  const phone = settingText(settings, 'contact.phone')
  const email = settingText(settings, 'contact.email')
  const address = settingText(settings, 'contact.address')
  const website = settingText(settings, 'contact.website')

  // Optional pages: linked only while they have something to show.
  const extras = [
    { label: t('events.seo'), url: '/events', on: features.events },
    { label: t('tutorials.seo'), url: '/tutorials', on: features.tutorials },
    { label: t('calc.price.seo'), url: '/price-calculator', on: features.price_calculator },
    { label: t('calc.savings.seo'), url: '/savings-calculator', on: features.savings_calculator },
    { label: t('refer.seo'), url: '/refer-a-friend', on: settings?.['referrals.enabled'] === true },
  ].filter((x) => x.on)

  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white/70">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[50rem] -translate-x-1/2 rounded-full glow text-teal-600/10"
      />
      <div className="relative mx-auto grid max-w-(--container-content) gap-12 px-6 py-20 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div className="space-y-5">
          <Link to="/" className="inline-flex rounded-xl bg-white p-2.5" aria-label={`${name} — home`}>
            <img src="/brand/dio-logo.webp" alt="" width={88} height={60} className="h-10 w-auto" />
          </Link>
          {tagline && <p className="font-display text-lg font-semibold text-white">{tagline}</p>}
          <p className="max-w-xs text-sm leading-relaxed">{t('footer.about')}</p>
        </div>

        {products && products.length > 0 && (
          <nav aria-label="Products">
            <h2 className="text-sm font-semibold tracking-wider text-white uppercase">{t('footer.products')}</h2>
            <ul className="mt-5 space-y-3 text-sm">
              {products.map((p) => (
                <li key={p.slug}>
                  <Link to={`/products/${p.slug}`} className="transition hover:text-teal-400">
                    {p.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {((companyMenu && companyMenu.length > 0) || extras.length > 0) && (
          <nav aria-label="Company">
            <h2 className="text-sm font-semibold tracking-wider text-white uppercase">{t('footer.company')}</h2>
            <ul className="mt-5 space-y-3 text-sm">
              {[...(companyMenu ?? []), ...extras].map((item) =>
                item.url ? (
                  <li key={item.label}>
                    <Link to={item.url} className="transition hover:text-teal-400">
                      {item.label}
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          </nav>
        )}

        <div>
          <h2 className="text-sm font-semibold tracking-wider text-white uppercase">{t('footer.contact')}</h2>
          <ul className="mt-5 space-y-4 text-sm">
            {phone && (
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-teal-400" aria-hidden="true" />
                <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="transition hover:text-teal-400">
                  {phone}
                </a>
              </li>
            )}
            {email && (
              <li className="flex gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-teal-400" aria-hidden="true" />
                <a href={`mailto:${email}`} className="break-all transition hover:text-teal-400">
                  {email}
                </a>
              </li>
            )}
            {website && (
              <li className="flex gap-3">
                <Globe className="mt-0.5 size-4 shrink-0 text-teal-400" aria-hidden="true" />
                <span>{website.replace(/^https?:\/\//, '')}</span>
              </li>
            )}
            {address && (
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-teal-400" aria-hidden="true" />
                <address className="not-italic">{address}</address>
              </li>
            )}
          </ul>
        </div>
      </div>

      {settings?.['newsletter.enabled'] === true && (
        <div className="relative border-t border-white/10">
          <div className="mx-auto max-w-(--container-content) px-6 py-10">
            <NewsletterSignup />
          </div>
        </div>
      )}

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-(--container-content) flex-col gap-3 px-6 py-6 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {currentYear} {name}. All rights reserved.
          </p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {(legalMenu ?? []).map((item) =>
                item.url ? (
                  <li key={item.label}>
                    <Link to={item.url} className="transition hover:text-teal-400">
                      {item.label}
                    </Link>
                  </li>
                ) : null,
              )}
              <li>
                <Link to="/help" className="transition hover:text-teal-400">Help centre</Link>
              </li>
              <li>
                <Link to="/portal" className="transition hover:text-teal-400">Customer login</Link>
              </li>
              {settings?.['cookies.banner'] !== false && (
                <li>
                  <button type="button" onClick={openConsentNotice} className="transition hover:text-teal-400">
                    {t('cookies.settings')}
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
