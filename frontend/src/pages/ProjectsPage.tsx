import { useSearchParams } from 'react-router'
import { ProjectCard } from '@/components/cards/EditorialCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { Pagination } from '@/components/ui/Pagination'
import { useProjects } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function ProjectsPage() {
  const t = useText()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isPending, isError, refetch, isPlaceholderData } = useProjects({ page })

  return (
    <>
      <Seo title={t('projects.seo.title')} description={t('projects.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Projects' }]}
        eyebrow={<HeroBadge>{t('projects.hero.eyebrow')}</HeroBadge>}
        title={t('projects.hero.title')}
        text={t('projects.hero.text')}
      />

      <section className="py-24">
        <div
          className={`mx-auto max-w-(--container-content) px-6 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}
        >
          {isPending && <CardGridSkeleton />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && data.data.length === 0 && (
            <EmptyState title={t('projects.empty.title')} text={t('projects.empty.text')} />
          )}
          {data && data.data.length > 0 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.data.map((p, i) => (
                  <Reveal key={p.slug} delay={(i % 3) * 0.08}>
                    <ProjectCard project={p} />
                  </Reveal>
                ))}
              </div>
              <Pagination
                page={data.meta.current_page}
                lastPage={data.meta.last_page}
                onChange={(p) => setParams({ page: String(p) })}
              />
            </>
          )}
        </div>
      </section>
      <CtaBand />
    </>
  )
}
