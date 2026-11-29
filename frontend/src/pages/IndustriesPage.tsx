import { IndustryCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { useIndustries } from '@/lib/queries'

export function IndustriesPage() {
  const { data: industries, isPending, isError, refetch } = useIndustries()

  return (
    <>
      <Seo title="Industries" description="DIO Solutions software for supermarkets, retail shops, gyms and growing companies." />
      <PageHero
        crumbs={[{ label: 'Industries' }]}
        eyebrow={<HeroBadge>Industries</HeroBadge>}
        title="Made for counters, floors and offices"
        text="Every industry runs differently. Our systems are configured around the way your business really works."
      />
      <section className="py-24">
        <div className="mx-auto max-w-(--container-content) px-6">
          {isPending && <CardGridSkeleton count={4} />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {industries && industries.length === 0 && <EmptyState title="Industry pages are coming soon" />}
          {industries && industries.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">
              {industries.map((ind, i) => (
                <Reveal key={ind.slug} delay={(i % 2) * 0.08}>
                  <IndustryCard industry={ind} products={ind.product_names} />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
      <CtaBand />
    </>
  )
}
