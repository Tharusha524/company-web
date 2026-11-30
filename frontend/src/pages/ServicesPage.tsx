import { ServiceCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { ProcessTimeline } from '@/features/home/HomeSections'
import { useServices, useDemoHref } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function ServicesPage() {
  const t = useText()
  const demoHref = useDemoHref()
  const { data: services, isPending, isError, refetch } = useServices()

  return (
    <>
      <Seo title={t('services.seo.title')} description={t('services.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Services' }]}
        eyebrow={<HeroBadge>{t('services.hero.eyebrow')}</HeroBadge>}
        title={t('services.hero.title')}
        text={t('services.hero.text')}
      />

      <section className="py-24">
        <div className="mx-auto max-w-(--container-content) px-6">
          <SectionIntro eyebrow={t('services.list.eyebrow')} title={t('services.list.title')} />
          <div className="mt-14">
            {isPending && <CardGridSkeleton count={4} />}
            {isError && <ErrorState onRetry={() => void refetch()} />}
            {services && services.length === 0 && <EmptyState title={t('services.empty.title')} />}
            {services && services.length > 0 && (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                {services.map((s, i) => (
                  <Reveal key={s.slug} delay={i * 0.08}>
                    <ServiceCard service={s} index={i} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {services && services.length > 0 && (
        <ProcessTimeline
          eyebrow={t('services.process.eyebrow')}
          title={t('services.process.title')}
          services={services}
        />
      )}

      <CtaBand
        title={t('services.cta.title')}
        text={t('services.cta.text')}
        button={{ label: t('services.cta.button'), url: demoHref }}
      />
    </>
  )
}
