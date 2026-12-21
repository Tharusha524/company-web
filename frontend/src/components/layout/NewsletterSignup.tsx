import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { Honeypot } from '@/features/forms/fields'
import { useSubmission } from '@/features/forms/useSubmission'
import { useText } from '@/lib/siteTexts'

const schema = z.object({ email: z.string().trim().email('Please enter a valid email address.').max(191), consent: z.boolean(), website: z.string() })
type Values = z.infer<typeof schema>

function Form() {
  const t = useText()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', consent: true, website: '' } })
  const { submit, isPending, success, formError } = useSubmission<Values>('/newsletter', setError)
  if (success) return <p role="status" className="font-medium text-teal-300">{t('newsletter.sent')}</p>
  const problem = errors.email?.message ?? formError
  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative" aria-label="Newsletter">
      <div className="flex gap-2">
        <input type="email" autoComplete="email" aria-label="Your email" placeholder="you@company.lk" aria-invalid={!!problem} {...register('email')} className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm text-white placeholder:text-white/40 focus:border-teal-400 focus:outline-none" />
        <button type="submit" disabled={isPending} className="shrink-0 rounded-full bg-teal-500 px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-teal-400 disabled:opacity-60">{t('newsletter.button')}</button>
      </div>
      <Honeypot {...register('website')} />
      {problem && <p role="alert" className="mt-2 text-sm text-rose-300">{problem}</p>}
      <p className="mt-2 text-xs text-white/50">
        {t('newsletter.note')} <Link to="/privacy-policy" className="underline hover:text-teal-400">Privacy policy</Link>
      </p>
    </form>
  )
}

/** Footer sign-up. The real form (and its security token) loads only when someone uses it, so pages stay fast. */
export function NewsletterSignup() {
  const t = useText()
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
      <div className="max-w-md">
        <h2 className="font-display text-xl font-bold text-white">{t('newsletter.title')}</h2>
        <p className="mt-1 text-sm">{t('newsletter.text')}</p>
      </div>
      <div className="w-full max-w-md">
        {open ? <Form /> : <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-teal-400/50 px-6 py-3 text-sm font-semibold text-teal-300 transition hover:bg-teal-500/10">{t('newsletter.open')}</button>}
      </div>
    </div>
  )
}
