import { CtaBand } from '@/components/layout/CtaBand'
import { Seo, SeoFromApi } from '@/components/seo/Seo'
import { HomeHero } from '@/features/home/HomeHero'
import { IndustriesGrid, ReasonsGrid, type Reason } from '@/features/home/HomeSections'
import { ProcessStory } from '@/features/home/ProcessStory'
import { ReviewsSection } from '@/features/home/ReviewsSection'
import { ProductCylinder } from '@/features/home/ProductCylinder'
import { settingText, useIndustries, usePage, useProducts, useServices, useSettings } from '@/lib/queries'
import { cta, findSection, list, text } from '@/lib/sections'

/** Organization structured data for search engines (from CMS settings only). */
function OrganizationJsonLd({ name, phone, email, address, website }: Record<string, string | null>) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url: website ?? window.location.origin,
    logo: new URL('/icon-512.png', window.location.origin).href,
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(address ? { address: { '@type': 'PostalAddress', streetAddress: address, addressCountry: 'LK' } } : {}),
  }
  return <script type="application/ld+json">{JSON.stringify(data)}</script>
}

export function HomePage() {
  const { data: page, isPending: pagePending } = usePage('home')
  const { data: settings } = useSettings()
  const { data: products = [] } = useProducts()
  const { data: services = [] } = useServices()
  const { data: industries = [] } = useIndustries()

  const tagline = settingText(settings, 'company.tagline') ?? 'Digitalize Your Industry Operations'
  const hero = findSection(page, 'hero')
  const words = tagline.split(' ')

  const heroContent = {
    eyebrow: text(hero, 'eyebrow'),
    // Without CMS hero text, the approved tagline is split into a normal and a highlighted part.
    headlineStart: text(hero, 'headline_start') ?? words.slice(0, Math.max(1, words.length - 2)).join(' '),
    headlineHighlight: text(hero, 'headline_highlight') ?? words.slice(-2).join(' '),
    text: text(hero, 'text'),
    primary: cta(hero, 'primary_cta') ?? { label: 'Explore products', url: '/products' },
    secondary: cta(hero, 'secondary_cta') ?? { label: 'Talk to our team', url: '/contact' },
  }

  const productsSection = findSection(page, 'products')
  const industriesSection = findSection(page, 'industries')
  const processSection = findSection(page, 'process')
  const reasonsSection = findSection(page, 'reasons')
  const ctaSection = findSection(page, 'cta')
  const ctaButton = cta(ctaSection, 'button')

  const ticker = [...industries.map((i) => i.name), ...products.map((p) => p.name), ...services.map((s) => s.title)]
  const productsByIndustry = Object.fromEntries(industries.map((i) => [i.slug, i.product_names ?? []]))

  return (
    <>
      {page ? <SeoFromApi seo={page.seo} /> : <Seo title={`DIO Solutions — ${tagline}`} />}
      <OrganizationJsonLd
        name={settingText(settings, 'company.name') ?? 'DIO Solutions'}
        phone={settingText(settings, 'contact.phone')}
        email={settingText(settings, 'contact.email')}
        address={settingText(settings, 'contact.address')}
        website={settingText(settings, 'contact.website')}
      />

      {/* Wait for the CMS hero text (fast, cached) so the headline animates once, without a text swap. */}
      {pagePending ? (
        <div aria-hidden="true" className="-mt-20 min-h-[100svh] bg-navy-950 pt-20" />
      ) : (
        <HomeHero content={heroContent} products={products} tickerItems={ticker} />
      )}

      <ProductCylinder
        eyebrow={text(productsSection, 'eyebrow') ?? 'Product suite'}
        title={text(productsSection, 'title') ?? 'Our products'}
        products={products}
      />

      <IndustriesGrid
        eyebrow={text(industriesSection, 'eyebrow') ?? 'Industries'}
        title={text(industriesSection, 'title') ?? 'Industries we serve'}
        industries={industries}
        productsByIndustry={productsByIndustry}
      />

      <ProcessStory
        eyebrow={text(processSection, 'eyebrow') ?? 'How we work'}
        title={text(processSection, 'title') ?? 'How we work with you'}
        services={services}
      />

      {reasonsSection && (
        <ReasonsGrid
          eyebrow={text(reasonsSection, 'eyebrow') ?? undefined}
          title={text(reasonsSection, 'title') ?? 'Why DIO'}
          items={list<Reason>(reasonsSection, 'items')}
        />
      )}

      <ReviewsSection />

      <CtaBand
        title={text(ctaSection, 'title') ?? undefined}
        text={text(ctaSection, 'text') ?? undefined}
        button={ctaButton ?? undefined}
      />
    </>
  )
}
