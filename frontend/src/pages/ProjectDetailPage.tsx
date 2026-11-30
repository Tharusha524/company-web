import { useParams } from 'react-router'
import { CoverImage } from '@/components/cards/EditorialCards'
import { ProductCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { TextBlock } from '@/components/ui/TextBlock'
import { ApiError } from '@/lib/api'
import { useProject } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'
import { useText } from '@/lib/siteTexts'

export function ProjectDetailPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data: project, isPending, error, refetch } = useProject(slug)

  if (isPending)
    return (
      <div className="-mt-20 h-[30rem] bg-navy-950 pt-20">
        <Skeleton className="mx-auto mt-40 h-12 max-w-md opacity-20" />
      </div>
    )
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !project) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const story = [
    ['The challenge', project.challenge],
    ['Objectives', project.objectives],
    ['Our solution', project.solution],
    ['Implementation', project.implementation],
    ['Results', project.results],
  ].filter((s): s is [string, string] => !!s[1])

  return (
    <>
      <SeoFromApi seo={project.seo} />
      <PageHero
        crumbs={[{ label: 'Projects', to: '/projects' }, { label: project.title }]}
        eyebrow={<HeroBadge>{project.category?.name ?? t('project.hero.badge')}</HeroBadge>}
        title={project.title}
        text={project.summary}
        aside={
          project.cover_image ? (
            <CoverImage
              image={project.cover_image}
              className="aspect-[4/3] w-full rounded-3xl shadow-2xl"
              sizes="40vw"
            />
          ) : undefined
        }
      />

      <section className="py-24">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-14">
            {story.map(([heading, body]) => (
              <Reveal key={heading}>
                <h2 className="font-display text-2xl font-bold text-white">{heading}</h2>
                <TextBlock text={body} className="mt-4" />
              </Reveal>
            ))}
          </div>
          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            {project.client && (
              <div className="rounded-3xl bg-white/[0.04] p-6">
                <p className="text-xs font-semibold tracking-widest text-white/60 uppercase">Client</p>
                <p className="mt-2 font-semibold text-white">{project.client}</p>
              </div>
            )}
            {project.technologies.length > 0 && (
              <div className="rounded-3xl bg-white/[0.04] p-6">
                <p className="text-xs font-semibold tracking-widest text-white/60 uppercase">Technology</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {project.technologies.map((t) => (
                    <li
                      key={t}
                      className="rounded-full bg-[#0f2236] px-3 py-1 text-sm font-medium text-white ring-1 ring-white/10"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>

      {project.gallery.length > 0 && (
        <section className="bg-navy-950 py-24">
          <div className="mx-auto grid max-w-(--container-content) gap-6 px-6 md:grid-cols-2">
            {project.gallery.map((img) => (
              <Reveal key={img.url}>
                <figure className="overflow-hidden rounded-3xl">
                  <CoverImage image={img} className="w-full" sizes="(min-width: 768px) 50vw, 100vw" />
                  {img.image_caption && (
                    <figcaption className="pt-3 text-sm text-white/60">{img.image_caption}</figcaption>
                  )}
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {project.products.length > 0 && (
        <section className="py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('project.products.eyebrow')} title={t('project.products.title')} />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {project.products.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBand title={t('project.cta.title')} />
    </>
  )
}
