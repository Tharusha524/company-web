import { Briefcase, CalendarClock, MapPin } from 'lucide-react'
import { useParams } from 'react-router'
import { employmentLabel, formatDate } from '@/lib/format'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { TextBlock } from '@/components/ui/TextBlock'
import { ApplicationForm } from '@/features/forms/ApplicationForm'
import { ApiError } from '@/lib/api'
import { useCareer } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'
import { useText } from '@/lib/siteTexts'

export function CareerDetailPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data: job, isPending, error, refetch } = useCareer(slug)

  if (isPending)
    return (
      <div className="-mt-20 h-[30rem] bg-navy-950 pt-20">
        <Skeleton className="mx-auto mt-40 h-12 max-w-md opacity-20" />
      </div>
    )
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !job) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const jobLd = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: [job.summary, job.description, job.requirements].filter(Boolean).join('\n\n'),
    datePosted: job.published_at ?? undefined,
    validThrough: job.closing_date ?? undefined,
    employmentType: job.employment_type.toUpperCase(),
    hiringOrganization: { '@type': 'Organization', name: 'DIO Solutions', sameAs: window.location.origin },
    jobLocation: job.location
      ? { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.location, addressCountry: 'LK' } }
      : undefined,
  }

  return (
    <>
      <SeoFromApi seo={job.seo} />
      <script type="application/ld+json">{JSON.stringify(jobLd)}</script>
      <PageHero
        crumbs={[{ label: 'Careers', to: '/careers' }, { label: job.title }]}
        eyebrow={<HeroBadge>{job.department ?? t('job.hero.badge')}</HeroBadge>}
        title={job.title}
        text={job.summary}
      >
        <ul className="flex w-full flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
          {job.location && (
            <li className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden="true" /> {job.location}
            </li>
          )}
          <li className="inline-flex items-center gap-1.5">
            <Briefcase className="size-4" aria-hidden="true" /> {employmentLabel(job.employment_type)}
          </li>
          {job.closing_date && (
            <li className="inline-flex items-center gap-1.5">
              <CalendarClock className="size-4" aria-hidden="true" /> Apply by {formatDate(job.closing_date)}
            </li>
          )}
        </ul>
        <ButtonLink to="#apply" arrow magnetic>
          Apply now
        </ButtonLink>
      </PageHero>

      <section className="py-24">
        <div className="mx-auto grid max-w-(--container-content) gap-14 px-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-12">
            {job.description && (
              <Reveal>
                <h2 className="font-display text-2xl font-bold text-white">{t('job.about.title')}</h2>
                <TextBlock text={job.description} className="mt-4" />
              </Reveal>
            )}
            {job.requirements && (
              <Reveal>
                <h2 className="font-display text-2xl font-bold text-white">{t('job.requirements.title')}</h2>
                <TextBlock text={job.requirements} className="mt-4" />
              </Reveal>
            )}
          </div>
          <div id="apply" className="scroll-mt-28">
            <div className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] sm:p-8 lg:sticky lg:top-28">
              <h2 className="font-display text-2xl font-bold text-white">{t('job.apply.title')}</h2>
              <p className="mt-2 mb-8 text-white/60">Fields marked * are required.</p>
              <ApplicationForm jobSlug={job.slug} jobTitle={job.title} />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
