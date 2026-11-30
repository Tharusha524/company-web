import { IndustryCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { useIndustries } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function IndustriesPage() {
  const t = useText()
  const { data: industries, isPending, isError, refetch } = useIndustries()

  return (
    <>
      <Seo title={t('industries.seo.title')} description={t('industries.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Industries' }]}
        eyebrow={<HeroBadge>{t('industries.hero.eyebrow')}</HeroBadge>}
        title={t('industries.hero.title')}
        text={t('industries.hero.text')}
      />
      <section className="py-24">
        <div className="mx-auto max-w-(--container-content) px-6">
          {isPending && <CardGridSkeleton count={4} />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {industries && industries.length === 0 && <EmptyState title={t('industries.empty.title')} />}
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
