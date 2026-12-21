import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CalendarDays, Clock, Languages, PlayCircle, UserRound, Users } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ErrorState } from '@/components/states/States'
import { RichText } from '@/components/ui/RichText'
import { ConsentLabel } from '@/features/forms/ConsentLabel'
import { CheckboxField, Honeypot, TextField } from '@/features/forms/fields'
import { FormAlert, SubmitButton, SuccessPanel } from '@/features/forms/FormStatus'
import { useSubmission } from '@/features/forms/useSubmission'
import { ProductVideo } from '@/features/products/ProductExtras'
import { api, ApiError } from '@/lib/api'
import { embedUrl } from '@/lib/sales'
import { useText } from '@/lib/siteTexts'
import { NotFoundPage } from './NotFoundPage'

interface EventView {
  title: string
  slug: string
  summary: string | null
  speaker: string | null
  language: 'en' | 'si' | 'ta'
  starts_at: string
  duration_minutes: number
  seats_left: number | null
  state: 'open' | 'full' | 'past' | 'cancelled'
  recording_url: string | null
  description?: string | null
}

const LANG = { en: 'English', si: 'සිංහල (Sinhala)', ta: 'தமிழ் (Tamil)' }
const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'Asia/Colombo' })
const fullDate = part({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const clock = part({ hour: 'numeric', minute: '2-digit', hour12: true })
const dayNo = part({ day: 'numeric' })
const month = part({ month: 'short' })

function EventCard({ e }: { e: EventView }) {
  const d = new Date(e.starts_at)
  return (
    <Link to={`/events/${e.slug}`} className="group flex h-full gap-5 rounded-3xl border border-white/10 bg-[#0f2236] p-6 transition hover:-translate-y-1 hover:border-teal-400/40">
      <span className="grid h-fit w-16 shrink-0 place-items-center rounded-2xl bg-teal-500/15 py-3 text-teal-300">
        <span className="font-display text-2xl leading-none font-bold">{dayNo.format(d)}</span>
        <span className="mt-1 text-xs font-semibold uppercase">{month.format(d)}</span>
      </span>
      <span className="min-w-0">
        <span className="block font-display text-lg font-bold text-white">{e.title}</span>
        {e.summary && <span className="mt-1.5 block text-sm text-white/60">{e.summary}</span>}
        <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">
          <span>{clock.format(d)}</span>
          <span>{e.duration_minutes} minutes</span>
          <span>{LANG[e.language]}</span>
        </span>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-300">
          {e.state === 'past' ? <><PlayCircle className="size-4" aria-hidden="true" /> Watch the recording</> : e.state === 'full' ? 'Full' : <>Register free <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden="true" /></>}
        </span>
      </span>
    </Link>
  )
}

/** Free online workshops: next dates and recordings. */
export function EventsPage() {
  const t = useText()
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['events'], queryFn: () => api.get<{ data: { upcoming: EventView[]; past: EventView[] } }>('/events').then((r) => r.data) })
  return (
    <>
      <Seo title={t('events.seo')} description={t('events.text')} />
      <PageHero crumbs={[{ label: t('events.seo') }]} eyebrow={<HeroBadge>{t('events.eyebrow')}</HeroBadge>} title={t('events.title')} text={t('events.text')} />
      <section className="py-16">
        <div className="mx-auto max-w-(--container-content) space-y-14 px-6">
          {isPending && <div className="grid gap-5 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/5" />)}</div>}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && data.upcoming.length === 0 && (
            <p className="mx-auto max-w-lg rounded-3xl border border-white/10 p-8 text-center text-white/70">
              <CalendarDays className="mx-auto mb-3 size-8 text-teal-300" aria-hidden="true" />
              {t('events.empty')} <Link to="/book-a-demo" className="text-teal-300 underline">Book a free demo</Link>
            </p>
          )}
          {data && data.upcoming.length > 0 && <div className="grid gap-5 md:grid-cols-2">{data.upcoming.map((e, i) => <Reveal key={e.slug} delay={(i % 2) * 0.06}><EventCard e={e} /></Reveal>)}</div>}
          {data && data.past.length > 0 && (
            <div>
              <h2 className="mb-6 font-display text-2xl font-bold text-white">{t('events.past')}</h2>
              <div className="grid gap-5 md:grid-cols-2">{data.past.map((e) => <EventCard key={e.slug} e={e} />)}</div>
            </div>
          )}
        </div>
      </section>
    </>
  )
}

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  phone: z.string().trim().refine((v) => v === '' || /^\+?[0-9()\-\s]{7,20}$/.test(v), 'Please enter a valid phone number.'),
  company: z.string().trim().max(191),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy so we can contact you.'),
  website: z.string(),
})
type Values = z.infer<typeof schema>

function RegisterForm({ slug }: { slug: string }) {
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', phone: '', company: '', consent: false, website: '' } })
  const { submit, isPending, success, formError } = useSubmission<Values>(`/events/${slug}/register`, setError)
  if (success) return <SuccessPanel message="You are registered. We sent you an email with the link to join." />
  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative space-y-5" aria-label="Register for this workshop">
      <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
      <TextField label="Email" type="email" required autoComplete="email" hint="We send the link to join to this address." error={errors.email?.message} {...register('email')} />
      <TextField label="Phone" type="tel" autoComplete="tel" placeholder="+94 7X XXX XXXX" error={errors.phone?.message} {...register('phone')} />
      <TextField label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
      <Honeypot {...register('website')} />
      <CheckboxField error={errors.consent?.message} label={<ConsentLabel to="register me and tell me about the workshop" />} {...register('consent')} />
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={isPending}>Register free</SubmitButton>
    </form>
  )
}

export function EventPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data: e, error, refetch } = useQuery({ queryKey: ['event', slug], queryFn: () => api.get<{ data: EventView }>(`/events/${slug}`).then((r) => r.data), retry: false })
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error) return <div className="px-6 py-32"><ErrorState onRetry={() => void refetch()} /></div>
  if (!e) return <div className="min-h-[60vh]" />
  const d = new Date(e.starts_at)
  const facts = [
    { icon: CalendarDays, text: fullDate.format(d) },
    { icon: Clock, text: `${clock.format(d)} (Sri Lanka time), ${e.duration_minutes} minutes` },
    { icon: Languages, text: LANG[e.language] },
    ...(e.speaker ? [{ icon: UserRound, text: e.speaker }] : []),
    ...(e.state === 'open' && e.seats_left !== null ? [{ icon: Users, text: e.seats_left === 1 ? '1 seat left' : `${e.seats_left} seats left` }] : []),
  ]
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.starts_at, endDate: new Date(d.getTime() + e.duration_minutes * 60_000).toISOString(),
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', eventStatus: `https://schema.org/Event${e.state === 'cancelled' ? 'Cancelled' : 'Scheduled'}`,
    location: { '@type': 'VirtualLocation', url: window.location.href }, organizer: { '@type': 'Organization', name: 'DIO Solutions', url: window.location.origin }, ...(e.summary ? { description: e.summary } : {}),
  }
  return (
    <>
      <Seo title={e.title} description={e.summary ?? undefined} noindex={e.state === 'cancelled'} />
      {e.state !== 'past' && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
      <PageHero crumbs={[{ label: t('events.seo'), to: '/events' }, { label: e.title }]} eyebrow={<HeroBadge>{t('events.eyebrow')}</HeroBadge>} title={e.title} text={e.summary} />
      {e.recording_url && embedUrl(e.recording_url) && <ProductVideo url={e.recording_url} name={e.title} />}
      <section className="py-16">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <ul className="mb-10 space-y-3 text-white/85">
              {facts.map((f) => <li key={f.text} className="flex items-center gap-3"><f.icon className="size-5 shrink-0 text-teal-300" aria-hidden="true" /> {f.text}</li>)}
            </ul>
            {e.description && <RichText html={e.description} />}
          </div>
          <div className="h-fit rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 sm:p-8">
            {e.state === 'open' && <><h2 className="mb-6 font-display text-2xl font-bold text-white">{t('events.form')}</h2><RegisterForm slug={e.slug} /></>}
            {e.state !== 'open' && (
              <div className="space-y-5 text-center text-white/75">
                <p className="font-display text-xl font-bold text-white">{{ full: 'This workshop is full', past: 'This workshop has finished', cancelled: 'This workshop is cancelled' }[e.state]}</p>
                {e.recording_url && !embedUrl(e.recording_url) && <a href={e.recording_url} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full bg-teal-500 px-5 py-2.5 font-semibold text-navy-950 hover:bg-teal-400"><PlayCircle className="size-4" aria-hidden="true" /> Watch the recording</a>}
                <p><Link to="/events" className="text-teal-300 underline">See other workshops</Link></p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
