import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, Clock, MapPin, Monitor, Phone } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '@/lib/api'
import { useProducts } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'
import { CheckboxField, Honeypot, SelectField, TextAreaField, TextField } from './fields'
import { FormAlert, SubmitButton } from './FormStatus'
import { useSubmission } from './useSubmission'

interface SlotDay {
  date: string
  slots: string[]
}

const phoneRegex = /^\+?[0-9()\-\s]{7,20}$/

const schema = z.object({
  date: z.string().min(1, 'Please choose a day.'),
  time: z.string().min(1, 'Please choose a time.'),
  mode: z.enum(['online', 'onsite', 'phone']),
  product: z.string(),
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  phone: z.string().trim().refine((v) => phoneRegex.test(v), 'Please enter a phone number we can call.'),
  company: z.string().trim().max(191),
  notes: z.string().trim().max(2000),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy so we can contact you.'),
  website: z.string(),
})
type Values = z.infer<typeof schema>

const MODES = [
  { value: 'online', label: 'Online', icon: Monitor },
  { value: 'onsite', label: 'At my business', icon: MapPin },
  { value: 'phone', label: 'Phone call', icon: Phone },
] as const

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const longFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
// Booked times are Sri Lanka time, whatever the visitor's own time zone is.
const bookedFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Colombo' })
const parseDay = (iso: string) => new Date(`${iso}T00:00:00`)
const to12h = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="mb-4 flex items-center gap-3 font-display text-lg font-semibold text-white">
        <span className="grid size-7 place-items-center rounded-full bg-teal-600 text-sm font-bold">{n}</span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

/** Three steps on one page: day → time → details. Free times come live from the server. */
export function BookingForm({ initialProduct = '' }: { initialProduct?: string }) {
  const t = useText()
  const reduced = useReducedMotion()
  const { data: products = [] } = useProducts()
  const { data: calendar, isPending: loadingSlots } = useQuery({
    queryKey: ['booking-slots'],
    queryFn: () => api.get<{ data: { enabled: boolean; slot_minutes: number; days: SlotDay[] } }>('/booking/slots').then((r) => r.data),
    refetchInterval: 60_000,
  })

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { date: '', time: '', mode: 'online', product: initialProduct, name: '', email: '', phone: '', company: '', notes: '', consent: false, website: '' },
  })
  const { submit, isPending, result, formError } = useSubmission<Values>('/bookings', setError)
  const [date, time, mode] = useWatch({ control, name: ['date', 'time', 'mode'] })
  const day = calendar?.days.find((d) => d.date === date)

  if (result) {
    const booked = result as { starts_at: string; token: string }
    return (
      <div role="status" className="rounded-3xl border border-teal-400/30 bg-teal-500/10 p-8 text-center">
        <CalendarCheck className="mx-auto size-12 text-teal-300" aria-hidden="true" />
        <h2 className="mt-4 font-display text-2xl font-bold text-white">{t('booking.done.title')}</h2>
        <p className="mt-2 text-lg text-white">
          {bookedFmt.format(new Date(booked.starts_at))}
        </p>
        <p className="mt-3 text-white/70">{t('booking.done.text')}</p>
        <Link to={`/booking/${booked.token}`} className="mt-6 inline-flex rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
          View or cancel the booking
        </Link>
      </div>
    )
  }

  if (loadingSlots) return <p className="text-white/60">Loading free times…</p>

  if (!calendar?.enabled || calendar.days.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 p-6 text-white/70">
        <p>{t('booking.none')}</p>
        <Link to="/request-a-quote" className="mt-4 inline-flex font-semibold text-teal-300 hover:underline">
          Request a quote →
        </Link>
      </div>
    )
  }

  const chip = (active: boolean) =>
    `rounded-2xl border px-4 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-300 ${
      active ? 'border-teal-400 bg-teal-500 text-navy-950 shadow-[0_8px_24px_-8px_rgba(79,192,191,0.7)]' : 'border-white/10 bg-white/[0.04] text-white hover:border-teal-400/50 hover:bg-white/[0.08]'
    }`

  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="space-y-10" aria-label="Book a demo">
      <Step n={1} title={t('booking.step.day')}>
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2" role="radiogroup" aria-label={t('booking.step.day')}>
          {calendar.days.map((d) => {
            const active = d.date === date
            const [weekday, ...rest] = dayFmt.format(parseDay(d.date)).split(' ')
            return (
              <button
                key={d.date}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setValue('date', d.date, { shouldValidate: true })
                  setValue('time', '')
                }}
                className={`${chip(active)} min-w-20 shrink-0 snap-start text-center`}
              >
                <span className="block text-xs font-medium opacity-70">{weekday}</span>
                <span className="block">{rest.join(' ')}</span>
              </button>
            )
          })}
        </div>
        {errors.date && <p className="text-sm text-rose-300">{errors.date.message}</p>}
      </Step>

      <AnimatePresence initial={false}>
        {day && (
          <motion.div key="times" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Step n={2} title={t('booking.step.time')}>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t('booking.step.time')}>
                {day.slots.map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={s === time} onClick={() => setValue('time', s, { shouldValidate: true })} className={`${chip(s === time)} inline-flex items-center justify-center gap-1.5`}>
                    <Clock className="size-3.5 opacity-70" aria-hidden="true" />
                    {to12h(s)}
                  </button>
                ))}
              </div>
              <p className="text-xs text-white/50">Each demo takes about {calendar.slot_minutes} minutes. Times are Sri Lanka time.</p>
              {errors.time && <p className="text-sm text-rose-300">{errors.time.message}</p>}
            </Step>
          </motion.div>
        )}
      </AnimatePresence>

      {day && time && (
        <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Step n={3} title={t('booking.step.details')}>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="How should we show you the system?">
              {MODES.map((m) => (
                <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} onClick={() => setValue('mode', m.value)} className={`${chip(mode === m.value)} inline-flex items-center justify-center gap-2`}>
                  <m.icon className="size-4" aria-hidden="true" />
                  {m.label}
                </button>
              ))}
            </div>
            <SelectField label="Which product would you like to see?" options={products.map((p) => ({ value: p.slug, label: p.name }))} placeholder="Not sure / several products" {...register('product')} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
              <TextField label="Phone" type="tel" required autoComplete="tel" placeholder="+94 7X XXX XXXX" error={errors.phone?.message} {...register('phone')} />
              <TextField label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
              <TextField label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
            </div>
            <TextAreaField label={mode === 'onsite' ? 'Your business address and anything we should know' : 'Anything we should know? (optional)'} rows={3} error={errors.notes?.message} {...register('notes')} />
            <Honeypot {...register('website')} />
            <CheckboxField
              error={errors.consent?.message}
              label={
                <>
                  I agree that DIO Solutions may use these details to arrange my demo, as described in the{' '}
                  <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">privacy policy</Link>.
                </>
              }
              {...register('consent')}
            />
            {formError && <FormAlert message={formError} />}
            <div className="rounded-2xl border border-teal-400/20 bg-teal-500/5 p-4 text-sm text-white/80">
              <CalendarCheck className="mr-2 inline size-4 text-teal-300" aria-hidden="true" />
              {longFmt.format(parseDay(day.date))} at {to12h(time)}
            </div>
            <SubmitButton pending={isPending}>Confirm my demo</SubmitButton>
          </Step>
        </motion.div>
      )}
    </form>
  )
}
