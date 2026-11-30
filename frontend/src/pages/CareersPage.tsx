import { Mail } from 'lucide-react'
import { JobCard } from '@/components/cards/EditorialCards'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { settingText, useCareers, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function CareersPage() {
  const t = useText()
  const { data: jobs, isPending, isError, refetch } = useCareers()
  const { data: settings } = useSettings()
  const email = settingText(settings, 'contact.email')

  return (
    <>
      <Seo title={t('careers.seo.title')} description={t('careers.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Careers' }]}
        eyebrow={<HeroBadge>{t('careers.hero.eyebrow')}</HeroBadge>}
        title={t('careers.hero.title')}
        text={t('careers.hero.text')}
      />

      <section className="py-24">
        <div className="mx-auto max-w-(--container-content) px-6">
          <SectionIntro eyebrow={t('careers.list.eyebrow')} title={t('careers.list.title')} />
          <div className="mt-12 space-y-4">
            {isPending && [1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
            {isError && <ErrorState onRetry={() => void refetch()} />}
            {jobs && jobs.length === 0 && (
              <div className="rounded-3xl border border-dashed border-white/10 p-10 text-center">
                <p className="font-display text-xl font-bold text-white">There are no open positions right now</p>
                <p className="mx-auto mt-2 max-w-md text-white/60">
                  New roles are posted here first. Please check back soon.
                </p>
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="mt-6 inline-flex items-center gap-2 font-semibold text-teal-300 hover:underline"
                  >
                    <Mail className="size-4" aria-hidden="true" /> {email}
                  </a>
                )}
              </div>
            )}
            {jobs?.map((job, i) => (
              <Reveal key={job.slug} delay={i * 0.06}>
                <JobCard job={job} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
