import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Gift, Handshake, MessageSquareHeart, PhoneCall } from 'lucide-react'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ConsentLabel } from '@/features/forms/ConsentLabel'
import { CheckboxField, Honeypot, SelectField, TextAreaField, TextField } from '@/features/forms/fields'
import { FormAlert, SubmitButton, SuccessPanel } from '@/features/forms/FormStatus'
import { useSubmission } from '@/features/forms/useSubmission'
import { api } from '@/lib/api'
import { settingText, useProducts, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

const PHONE = /^\+?[0-9()\-\s]{7,20}$/
const person = {
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy so we can contact you.'),
  product: z.string(),
  message: z.string().trim().max(2000),
  website: z.string(),
}
const useProductOptions = () => (useProducts().data ?? []).map((p) => ({ value: p.slug, label: p.name }))

function FormCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 sm:p-10">
      <h2 className="mb-8 font-display text-2xl font-bold text-white">{title}</h2>
      {children}
    </div>
  )
}

const referSchema = z.object({
  ...person,
  phone: z.string().trim().refine((v) => v === '' || PHONE.test(v), 'Please enter a valid phone number.'),
  friend_name: z.string().trim().min(2, 'Please enter your friend’s name.').max(150),
  friend_phone: z.string().trim().regex(/^\+?[0-9()\-\s]{9,20}$/, 'Please enter a valid phone number.'),
  friend_company: z.string().trim().max(191),
  friend_agreed: z.boolean().refine((v) => v, 'Please ask your friend first, then tick this box.'),
})
type ReferValues = z.infer<typeof referSchema>

function ReferForm() {
  const products = useProductOptions()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<ReferValues>({
    resolver: zodResolver(referSchema),
    defaultValues: { name: '', email: '', phone: '', friend_name: '', friend_phone: '', friend_company: '', product: '', message: '', friend_agreed: false, consent: false, website: '' },
  })
  const { submit, isPending, success, formError } = useSubmission<ReferValues>('/referrals', setError)
  if (success) return <SuccessPanel message={success} />
  const legend = 'mb-4 font-semibold text-teal-300'
  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative space-y-8" aria-label="Recommend a friend">
      <fieldset>
        <legend className={legend}>Your friend</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Friend’s name" required error={errors.friend_name?.message} {...register('friend_name')} />
          <TextField label="Friend’s phone" type="tel" required placeholder="+94 7X XXX XXXX" error={errors.friend_phone?.message} {...register('friend_phone')} />
          <TextField label="Friend’s company" error={errors.friend_company?.message} {...register('friend_company')} />
          <SelectField label="Which system could help them?" options={products} placeholder="Not sure" error={errors.product?.message} {...register('product')} />
        </div>
      </fieldset>
      <fieldset>
        <legend className={legend}>You</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Your name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
          <TextField label="Your email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
          <TextField label="Your phone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        </div>
      </fieldset>
      <TextAreaField label="Message" rows={3} error={errors.message?.message} {...register('message')} />
      <Honeypot {...register('website')} />
      <div className="space-y-3">
        <CheckboxField error={errors.friend_agreed?.message} label="My friend agreed that DIO Solutions may call them." {...register('friend_agreed')} />
        <CheckboxField error={errors.consent?.message} label={<ConsentLabel to="handle this recommendation" />} {...register('consent')} />
      </div>
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={isPending}>Recommend my friend</SubmitButton>
    </form>
  )
}

/** Anyone can recommend a business. The reward text comes from Admin → Settings. */
export function ReferPage() {
  const t = useText()
  const { data: settings } = useSettings()
  const reward = settingText(settings, 'referrals.reward')
  const closed = settings?.['referrals.enabled'] === false
  const steps = [
    { icon: MessageSquareHeart, text: t('refer.step1') },
    { icon: PhoneCall, text: t('refer.step2') },
    { icon: Handshake, text: t('refer.step3') },
  ]
  return (
    <>
      <Seo title={t('refer.seo')} description={t('refer.text')} noindex={closed} />
      <PageHero crumbs={[{ label: t('refer.seo') }]} eyebrow={<HeroBadge>{t('refer.eyebrow')}</HeroBadge>} title={t('refer.title')} text={t('refer.text')} />
      <section className="py-16">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
          <div className="space-y-8">
            <ol className="space-y-5">
              {steps.map((s) => (
                <li key={s.text} className="flex items-center gap-4 text-white/85">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-navy-800 text-teal-300"><s.icon className="size-5" aria-hidden="true" /></span> {s.text}
                </li>
              ))}
            </ol>
            {reward && (
              <p className="flex gap-4 rounded-3xl border border-teal-400/40 bg-teal-500/10 p-5 text-white">
                <Gift className="size-6 shrink-0 text-teal-300" aria-hidden="true" /> <span className="whitespace-pre-line">{reward}</span>
              </p>
            )}
            <p className="text-sm text-white/60">Already a customer? Your own link is in the <Link to="/portal/refer" className="text-teal-300 underline">customer portal</Link>.</p>
          </div>
          <Reveal>{closed ? <p className="text-white/70">This page is closed for now. Please <Link to="/contact" className="text-teal-300 underline">contact us</Link>.</p> : <FormCard title={t('refer.form')}><ReferForm /></FormCard>}</Reveal>
        </div>
      </section>
    </>
  )
}

const inviteSchema = z.object({ ...person, phone: z.string().trim().regex(PHONE, 'Please enter a valid phone number.'), company: z.string().trim().max(191) })
type InviteValues = z.infer<typeof inviteSchema>

function InviteForm({ code }: { code: string }) {
  const products = useProductOptions()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<InviteValues>({ resolver: zodResolver(inviteSchema), defaultValues: { name: '', email: '', phone: '', company: '', product: '', message: '', consent: false, website: '' } })
  const { submit, isPending, success, formError } = useSubmission<InviteValues>(`/invites/${code}`, setError)
  if (success) return <SuccessPanel message={success} />
  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative space-y-5" aria-label="Contact me">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField label="Phone" type="tel" required autoComplete="tel" placeholder="+94 7X XXX XXXX" error={errors.phone?.message} {...register('phone')} />
        <TextField label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
      </div>
      <SelectField label="Which product are you interested in?" options={products} placeholder="Not sure" error={errors.product?.message} {...register('product')} />
      <TextAreaField label="Message" rows={3} error={errors.message?.message} {...register('message')} />
      <Honeypot {...register('website')} />
      <CheckboxField error={errors.consent?.message} label={<ConsentLabel to="contact me" />} {...register('consent')} />
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={isPending}>Please contact me</SubmitButton>
    </form>
  )
}

/** A customer's personal link, opened by their friend. */
export function InvitePage() {
  const t = useText()
  const { code = '' } = useParams()
  const { data, isPending, isError } = useQuery({ queryKey: ['invite', code], queryFn: () => api.get<{ data: { company: string } }>(`/invites/${code}`).then((r) => r.data), retry: false })
  return (
    <>
      <Seo title="Your invitation" noindex />
      <PageHero eyebrow={<HeroBadge>{t('refer.eyebrow')}</HeroBadge>} title={data ? t('invite.title', { company: data.company }) : 'Your invitation'} text={isError ? null : t('invite.text')} />
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-6">
          {isPending && <div className="h-80 animate-pulse rounded-[2rem] bg-white/5" />}
          {isError && <p className="rounded-2xl border border-white/10 p-6 text-white/70">This invitation link is not valid any more. Please <Link to="/contact" className="text-teal-300 underline">contact us</Link>.</p>}
          {data && <FormCard title={t('invite.form')}><InviteForm code={code} /></FormCard>}
        </div>
      </section>
    </>
  )
}
