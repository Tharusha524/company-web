import { ServiceCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { ProcessTimeline } from '@/features/home/HomeSections'
import { useServices } from '@/lib/queries'

export function ServicesPage() {
  const { data: services, isPending, isError, refetch } = useServices()

  return (
    <>
      <Seo title="Services" description="On-site requirement analysis, development and customization, staff training and after-sales support from DIO Solutions." />
      <PageHero
        crumbs={[{ label: 'Services' }]}
        eyebrow={<HeroBadge>Services</HeroBadge>}
        title="One team from first visit to long-term support"
        text="We visit your business, build the system around how you work, train your team and stay with you after go-live."
      />

      <section className="py-24">
        <div className="mx-auto max-w-(--container-content) px-6">
          <SectionIntro eyebrow="What we do" title="Services included with every DIO system" />
          <div className="mt-14">
            {isPending && <CardGridSkeleton count={4} />}
            {isError && <ErrorState onRetry={() => void refetch()} />}
            {services && services.length === 0 && <EmptyState title="Service details are coming soon" />}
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

      {services && services.length > 0 && <ProcessTimeline eyebrow="The process" title="How a project runs, step by step" services={services} />}

      <CtaBand title="Ready to start?" text="Tell us about your business and we will arrange a visit." button={{ label: 'Request a visit', url: '/request-a-quote' }} />
    </>
  )
}
