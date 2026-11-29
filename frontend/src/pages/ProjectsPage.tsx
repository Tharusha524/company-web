import { useSearchParams } from 'react-router'
import { ProjectCard } from '@/components/cards/EditorialCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { Pagination } from '@/components/ui/Pagination'
import { useProjects } from '@/lib/queries'

export function ProjectsPage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isPending, isError, refetch, isPlaceholderData } = useProjects({ page })

  return (
    <>
      <Seo title="Projects" description="Case studies of DIO Solutions systems in real businesses." />
      <PageHero crumbs={[{ label: 'Projects' }]} eyebrow={<HeroBadge>Case studies</HeroBadge>} title="Our work in real businesses" text="See how our systems help businesses run their daily operations." />

      <section className="py-24">
        <div className={`mx-auto max-w-(--container-content) px-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {isPending && <CardGridSkeleton />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && data.data.length === 0 && <EmptyState title="Case studies are coming soon" text="Ask us for references from businesses like yours." />}
          {data && data.data.length > 0 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.data.map((p, i) => (
                  <Reveal key={p.slug} delay={(i % 3) * 0.08}>
                    <ProjectCard project={p} />
                  </Reveal>
                ))}
              </div>
              <Pagination page={data.meta.current_page} lastPage={data.meta.last_page} onChange={(p) => setParams({ page: String(p) })} />
            </>
          )}
        </div>
      </section>
      <CtaBand />
    </>
  )
}
