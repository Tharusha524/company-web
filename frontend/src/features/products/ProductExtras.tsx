import { zodResolver } from '@hookform/resolvers/zod'
import { Download, Play, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { CheckboxField, Honeypot, TextField } from '@/features/forms/fields'
import { FormAlert, SubmitButton } from '@/features/forms/FormStatus'
import { useSubmission } from '@/features/forms/useSubmission'
import { setConsent, useConsent } from '@/lib/consent'
import { useText } from '@/lib/siteTexts'
import { embedUrl } from '@/lib/sales'
import { PlanCard, type PricePlan } from '@/pages/PricingPage'

/**
 * Product video. Nothing loads from YouTube/Vimeo until the visitor presses play
 * (and, if they chose "only necessary" cookies, agrees for this video).
 */
export function ProductVideo({ url, name, poster }: { url: string; name: string; poster?: string | null }) {
  const t = useText()
  const consent = useConsent()
  const [playing, setPlaying] = useState(false)
  const src = embedUrl(url)
  if (!src) return null

  const play = () => {
    if (consent !== 'all') setConsent('all')
    setPlaying(true)
  }

  return (
    <section className="relative py-24">
      <div className="mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={t('product.video.eyebrow')} title={t('product.video.title', { name })} center />
        <div className="relative mx-auto mt-12 aspect-video max-w-4xl overflow-hidden rounded-[1.75rem] border border-white/10 bg-navy-900 shadow-[0_40px_100px_-40px_rgba(79,192,191,0.45)]">
          {playing ? (
            <iframe src={src} title={`${name} video`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="absolute inset-0 size-full" />
          ) : (
            <button type="button" onClick={play} className="group absolute inset-0 grid place-items-center text-white" aria-label={`${t('product.video.play')}: ${name}`}>
              {poster && <img src={poster} alt="" className="absolute inset-0 size-full object-cover opacity-40 transition group-hover:opacity-50" />}
              <span className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/40 to-transparent" />
              <span className="relative flex flex-col items-center gap-4 px-6 text-center">
                <span className="grid size-20 place-items-center rounded-full bg-teal-500 text-navy-950 shadow-[0_0_0_12px_rgba(79,192,191,0.15)] transition group-hover:scale-110">
                  <Play className="ml-1 size-8" fill="currentColor" aria-hidden="true" />
                </span>
                <span className="font-semibold">{t('product.video.play')}</span>
                {consent !== 'all' && <span className="max-w-sm text-xs text-white/60">{t('product.video.consent')}</span>}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

/** Packages for this product, with a link to compare all prices. */
export function ProductPrices({ plans, name, slug }: { plans: Omit<PricePlan, 'id' | 'description' | 'features'>[]; name: string; slug: string }) {
  const t = useText()
  if (plans.length === 0) return null
  return (
    <section className="relative py-24">
      <div className="mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={t('product.prices.eyebrow')} title={t('product.prices.title', { name })} center />
        <div className={`mt-12 grid gap-6 ${plans.length >= 3 ? 'lg:grid-cols-3' : plans.length === 2 ? 'md:grid-cols-2' : 'mx-auto max-w-md'}`}>
          {plans.map((p, i) => (
            <PlanCard key={p.name} plan={{ ...p, id: i, description: null, features: [] }} productSlug={slug} index={i} />
          ))}
        </div>
        <p className="mt-8 text-center">
          <Link to={`/pricing?product=${slug}`} className="text-sm font-semibold text-teal-300 hover:underline">{t('product.prices.link')} →</Link>
        </p>
      </div>
    </section>
  )
}

const brochureSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  phone: z.string().trim().refine((v) => v === '' || /^\+?[0-9()\-\s]{7,20}$/.test(v), 'Please enter a valid phone number.'),
  company: z.string().trim().max(191),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy.'),
  website: z.string(),
})
type BrochureValues = z.infer<typeof brochureSchema>

/** "Download brochure" button: a short form, then the PDF downloads straight away. */
export function BrochureButton({ slug, name }: { slug: string; name: string }) {
  const t = useText()
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const { register, handleSubmit, setError, formState: { errors } } = useForm<BrochureValues>({
    resolver: zodResolver(brochureSchema),
    defaultValues: { name: '', email: '', phone: '', company: '', consent: false, website: '' },
  })
  const { submit, isPending, result, formError } = useSubmission<BrochureValues>(`/products/${slug}/brochure`, setError)
  const file = result as { url: string; name: string } | undefined

  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])

  // Start the download as soon as the details are saved.
  useEffect(() => {
    if (!file) return
    const a = Object.assign(document.createElement('a'), { href: file.url, download: file.name, target: '_blank', rel: 'noopener' })
    document.body.append(a)
    a.click()
    a.remove()
  }, [file])

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:border-teal-400/40 hover:text-teal-300">
        <Download className="size-4" aria-hidden="true" /> {t('product.brochure.button')}
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby="brochure-title"
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-[1.75rem] border border-white/10 bg-[#0f2236] p-0 text-white backdrop:bg-navy-950/80 backdrop:backdrop-blur-sm"
      >
        <AnimatePresence>
          {open && (
            <motion.div initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="p-7 sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <h2 id="brochure-title" className="font-display text-xl font-bold">{t('product.brochure.title', { name })}</h2>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/10"><X className="size-5" /></button>
              </div>
              {file ? (
                <div role="status" className="mt-6 space-y-4">
                  <p className="text-white/80">Thank you! Your download has started.</p>
                  <a href={file.url} download={file.name} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-teal-500 px-5 py-2.5 text-sm font-semibold text-navy-950 hover:bg-teal-400">
                    <Download className="size-4" aria-hidden="true" /> Download again
                  </a>
                </div>
              ) : (
                <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="mt-4 space-y-4">
                  <p className="text-sm text-white/60">{t('product.brochure.text')}</p>
                  <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
                  <TextField label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Phone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
                    <TextField label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
                  </div>
                  <Honeypot {...register('website')} />
                  <CheckboxField
                    error={errors.consent?.message}
                    label={<>DIO Solutions may contact me about this product, as described in the <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">privacy policy</Link>.</>}
                    {...register('consent')}
                  />
                  {formError && <FormAlert message={formError} />}
                  <SubmitButton pending={isPending}>Download the brochure</SubmitButton>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>
    </>
  )
}
