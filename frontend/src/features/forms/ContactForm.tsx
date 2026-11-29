import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { CheckboxField, Honeypot, TextAreaField, TextField } from './fields'
import { FormAlert, SubmitButton, SuccessPanel } from './FormStatus'
import { useSubmission } from './useSubmission'

const phoneRegex = /^\+?[0-9()\-\s]{7,20}$/

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  phone: z.string().trim().refine((v) => v === '' || phoneRegex.test(v), 'Please enter a valid phone number.'),
  company: z.string().trim().max(191),
  subject: z.string().trim().max(191),
  message: z.string().trim().min(10, 'Please write at least 10 characters.').max(5000, 'Please keep your message under 5000 characters.'),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy so we can contact you.'),
  website: z.string(),
})

type Values = z.infer<typeof schema>

export function ContactForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', company: '', subject: '', message: '', consent: false, website: '' },
  })
  const { submit, isPending, success, formError } = useSubmission<Values>('/contact', setError)

  if (success) return <SuccessPanel message={success} />

  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative space-y-5" aria-label="Contact form">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Phone" type="tel" autoComplete="tel" placeholder="+94 7X XXX XXXX" error={errors.phone?.message} {...register('phone')} />
        <TextField label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
      </div>
      <TextField label="Subject" error={errors.subject?.message} {...register('subject')} />
      <TextAreaField label="How can we help?" required error={errors.message?.message} {...register('message')} />
      <Honeypot {...register('website')} />
      <CheckboxField
        error={errors.consent?.message}
        label={
          <>
            I agree that DIO Solutions may use these details to respond to my enquiry, as described in the{' '}
            <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">
              privacy policy
            </Link>
            .
          </>
        }
        {...register('consent')}
      />
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={isPending}>Send message</SubmitButton>
    </form>
  )
}
