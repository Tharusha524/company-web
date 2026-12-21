import { useQuery } from '@tanstack/react-query'
import { Quote, Star } from 'lucide-react'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { api } from '@/lib/api'
import { useFeatures, withLang } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'
import type { Media } from '@/types/content'

interface Testimonial {
  quote: string
  author_name: string
  author_title: string | null
  company_name: string | null
  photo: Media | null
}
interface Client {
  name: string
  website_url: string | null
  logo: Media | null
}
interface Google {
  rating: number
  count: number
  url: string | null
  reviews: { author: string; author_url: string | null; rating: number; text: string; when: string }[]
}

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden="true" className={`size-4 ${n <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-white/25'}`} />)}
    </span>
  )
}

/** Real customer words, client logos and the Google rating. Shows nothing until there is something real to show. */
export function ReviewsSection() {
  const t = useText()
  const features = useFeatures()
  const long = { staleTime: 10 * 60_000 }
  const { data: quotes = [] } = useQuery({ queryKey: ['testimonials'], queryFn: () => api.get<{ data: Testimonial[] }>(withLang('/testimonials')).then((r) => r.data), ...long })
  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: () => api.get<{ data: Client[] }>('/clients').then((r) => r.data), ...long })
  const { data: google } = useQuery({ queryKey: ['google-reviews'], queryFn: () => api.get<{ data: Google | null }>('/google-reviews').then((r) => r.data), enabled: features.google_reviews === true, ...long })

  const cards = [
    ...quotes.slice(0, 6).map((q) => ({ key: `t-${q.author_name}-${q.quote.slice(0, 12)}`, text: q.quote, name: q.author_name, sub: [q.author_title, q.company_name].filter(Boolean).join(', '), photo: q.photo, rating: null as number | null, href: null as string | null })),
    ...(google?.reviews ?? []).map((r, i) => ({ key: `g-${i}`, text: r.text, name: r.author, sub: `Google review, ${r.when}`, photo: null, rating: r.rating, href: r.author_url })),
  ]
  const logos = clients.filter((c) => c.logo)
  if (cards.length === 0 && logos.length === 0 && !google) return null

  return (
    <section className="relative overflow-hidden py-28">
      <div className="mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={t('reviews.eyebrow')} title={t('reviews.title')} center />
        {google && (
          <Reveal className="mt-8 flex justify-center">
            <a href={google.url ?? undefined} target="_blank" rel="noopener" className="inline-flex flex-wrap items-center justify-center gap-3 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-white transition hover:border-teal-400/50">
              <strong className="font-display text-2xl">{google.rating.toFixed(1)}</strong> <Stars rating={google.rating} /> <span className="text-sm text-white/70">{google.count} Google {google.count === 1 ? 'review' : 'reviews'}</span>
            </a>
          </Reveal>
        )}
        {cards.length > 0 && (
          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {cards.map((c, i) => (
              <Reveal key={c.key} delay={(i % 3) * 0.06}>
                <figure className="flex h-full flex-col rounded-3xl border border-white/10 bg-[#0f2236] p-7">
                  {c.rating ? <Stars rating={c.rating} /> : <Quote className="size-6 text-teal-400" aria-hidden="true" />}
                  <blockquote className="mt-4 line-clamp-8 flex-1 whitespace-pre-line text-white/80">{c.text}</blockquote>
                  <figcaption className="mt-6 flex items-center gap-3">
                    {c.photo && <img src={c.photo.url} alt="" loading="lazy" className="size-11 rounded-full object-cover" />}
                    <span>
                      {c.href ? <a href={c.href} target="_blank" rel="noopener nofollow" className="block font-semibold text-white hover:underline">{c.name}</a> : <span className="block font-semibold text-white">{c.name}</span>}
                      {c.sub && <span className="block text-sm text-white/55">{c.sub}</span>}
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        )}
        {logos.length > 0 && (
          <div className="mt-16">
            <p className="text-center text-sm font-semibold tracking-wider text-white/50 uppercase">{t('reviews.clients')}</p>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-4">
              {logos.map((c) => (
                <li key={c.name} className="grid h-20 w-40 place-items-center rounded-2xl bg-white p-4">
                  {c.website_url ? <a href={c.website_url} target="_blank" rel="noopener"><img src={c.logo!.url} alt={c.name} loading="lazy" className="max-h-12 w-auto object-contain" /></a> : <img src={c.logo!.url} alt={c.name} loading="lazy" className="max-h-12 w-auto object-contain" />}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
