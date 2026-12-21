import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { useProducts } from '@/lib/queries'
import { CheckboxField, FileField, Honeypot, SelectField, TextAreaField, TextField } from './fields'
import { FormAlert, SubmitButton, SuccessPanel } from './FormStatus'
import { useSubmission } from './useSubmission'

const phoneRegex = /^\+?[0-9()\-\s]{7,20}$/
const MAX_FILE = 10 * 1024 * 1024
const ALLOWED = ['pdf', 'doc', 'docx', 'xlsx', 'jpg', 'jpeg', 'png']

const budgets = [
  { value: 'under_250k', label: 'Under LKR 250,000' },
  { value: '250k_1m', label: 'LKR 250,000 – 1 million' },
  { value: '1m_3m', label: 'LKR 1 – 3 million' },
  { value: 'over_3m', label: 'Over LKR 3 million' },
  { value: 'not_sure', label: 'Not sure yet' },
]
const timelines = [
  { value: 'asap', label: 'As soon as possible' },
  { value: '1_3_months', label: 'In 1–3 months' },
  { value: '3_6_months', label: 'In 3–6 months' },
  { value: 'flexible', label: 'Flexible' },
]

const schema = z.object({
  product: z.string(),
  name: z.string().trim().min(2, 'Please enter your name.').max(150),
  email: z.string().trim().email('Please enter a valid email address.').max(191),
  phone: z.string().trim().refine((v) => v === '' || phoneRegex.test(v), 'Please enter a valid phone number.'),
  company: z.string().trim().max(191),
  description: z.string().trim().min(20, 'Please describe your needs in at least 20 characters.').max(5000),
  budget_range: z.string(),
  timeline: z.string(),
  attachment: z
    .custom<FileList | undefined>()
    .refine((f) => !f?.[0] || f[0].size <= MAX_FILE, 'The file must be 10 MB or smaller.')
    .refine((f) => !f?.[0] || ALLOWED.includes(f[0].name.split('.').pop()?.toLowerCase() ?? ''), 'Allowed files: PDF, Word, Excel, JPG or PNG.'),
  consent: z.boolean().refine((v) => v, 'Please agree to the privacy policy so we can contact you.'),
  website: z.string(),
})

type Values = z.infer<typeof schema>

export function QuoteForm({ initialProduct = '', initialDescription = '' }: { initialProduct?: string; initialDescription?: string }) {
  const { data: products = [] } = useProducts()
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { product: initialProduct, name: '', email: '', phone: '', company: '', description: initialDescription, budget_range: '', timeline: '', consent: false, website: '' },
  })
  const { submit, isPending, success, formError } = useSubmission<Values>('/quote-requests', setError)
  const file = useWatch({ control, name: 'attachment' })

  if (success) return <SuccessPanel message={success} />

  return (
    <form noValidate onSubmit={handleSubmit((v) => submit(v).catch(() => undefined))} className="relative space-y-5" aria-label="Request a quote form">
      <SelectField
        label="Which product are you interested in?"
        options={products.map((p) => ({ value: p.slug, label: p.name }))}
        placeholder="Not sure / several products"
        error={errors.product?.message}
        {...register('product')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Full name" required autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Phone" type="tel" autoComplete="tel" placeholder="+94 7X XXX XXXX" error={errors.phone?.message} {...register('phone')} />
        <TextField label="Company" autoComplete="organization" error={errors.company?.message} {...register('company')} />
      </div>
      <TextAreaField
        label="Tell us about your business and needs"
        required
        hint="For example: number of branches, counters or staff, and what you want to improve."
        error={errors.description?.message}
        {...register('description')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField label="Budget" options={budgets} placeholder="Choose a range" error={errors.budget_range?.message} {...register('budget_range')} />
        <SelectField label="Timeline" options={timelines} placeholder="Choose a timeline" error={errors.timeline?.message} {...register('timeline')} />
      </div>
      <FileField
        label="Attachment"
        hint="PDF, Word, Excel, JPG or PNG — max 10 MB."
        accept=".pdf,.doc,.docx,.xlsx,.jpg,.jpeg,.png"
        fileName={file?.[0]?.name}
        error={errors.attachment?.message as string | undefined}
        {...register('attachment')}
      />
      <Honeypot {...register('website')} />
      <CheckboxField
        error={errors.consent?.message}
        label={
          <>
            I agree that DIO Solutions may use these details to prepare my quote, as described in the{' '}
            <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">
              privacy policy
            </Link>
            .
          </>
        }
        {...register('consent')}
      />
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={isPending}>Request my quote</SubmitButton>
    </form>
  )
}
