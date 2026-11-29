import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { CheckboxField, FileField, Honeypot, TextAreaField, TextField } from './fields'
import { FormAlert, SubmitButton, SuccessPanel } from './FormStatus'
import { useSubmission } from './useSubmission'

const phoneRegex = /^\+?[0-9()\-\s]{7,20}$/
const MAX_CV = 5 * 1024 * 1024
const CV_TYPES = ['pdf', 'doc', 'docx']

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  phone: z.string().trim().regex(phoneRegex, 'Please enter a valid phone number.'),
  portfolio_url: z.string().trim().refine((v) => v === '' || /^https?:\/\/\S+$/.test(v), 'Please enter a full link starting with https://').max(500),
  cover_letter: z.string().trim().max(5000, 'Please keep it under 5000 characters.'),
  cv: z
    .custom<FileList | undefined>()
    .refine((f) => !!f?.[0], 'Please attach your CV (PDF or Word, max 5 MB).')
    .refine((f) => !f?.[0] || f[0].size <= MAX_CV, 'Your CV must be 5 MB or smaller.')
    .refine((f) => !f?.[0] || CV_TYPES.includes(f[0].name.split('.').pop()?.toLowerCase() ?? ''), 'Your CV must be a PDF or Word document.'),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy so we can process your application.'),
  website: z.string(),
})

type Values = z.infer<typeof schema>

export function ApplicationForm({ jobSlug, jobTitle }: { jobSlug: string; jobTitle: string }) {
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', portfolio_url: '', cover_letter: '', consent: false, website: '' },
  })
  const { submit, isPending, success, formError } = useSubmission<Values>(`/careers/${jobSlug}/apply`, setError)
  const cv = useWatch({ control, name: 'cv' })

  if (success) return <SuccessPanel message={success} />

  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative space-y-5" aria-label={`Apply for ${jobTitle}`}>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Phone" type="tel" required autoComplete="tel" placeholder="+94 7X XXX XXXX" error={errors.phone?.message} {...register('phone')} />
        <TextField label="Portfolio or LinkedIn" type="url" placeholder="https://" error={errors.portfolio_url?.message} {...register('portfolio_url')} />
      </div>
      <FileField label="CV" required hint="PDF or Word — max 5 MB. Your CV is stored privately." accept=".pdf,.doc,.docx" fileName={cv?.[0]?.name} error={errors.cv?.message as string | undefined} {...register('cv')} />
      <TextAreaField label="Cover letter" error={errors.cover_letter?.message} {...register('cover_letter')} />
      <Honeypot {...register('website')} />
      <CheckboxField
        error={errors.consent?.message}
        label={
          <>
            I agree that DIO Solutions may store and review my application for recruitment, as described in the{' '}
            <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">
              privacy policy
            </Link>
            .
          </>
        }
        {...register('consent')}
      />
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={isPending}>Submit application</SubmitButton>
    </form>
  )
}
