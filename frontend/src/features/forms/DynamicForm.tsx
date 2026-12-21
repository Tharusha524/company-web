import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { currentCampaign } from '@/lib/campaign'
import { withLang } from '@/lib/queries'
import { CheckboxField, Honeypot, SelectField, TextAreaField, TextField } from './fields'
import { FormAlert, SubmitButton, SuccessPanel } from './FormStatus'
import { useFormToken } from './useSubmission'

interface FieldDef {
  key: string
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'number' | 'date'
  label: string
  required: boolean
  placeholder?: string
  help?: string
  options?: string[]
}
export interface FormDef {
  slug: string
  title: string
  intro: string | null
  submit_label: string
  fields: FieldDef[]
}

/** A form built in Admin → Forms, shown on the website (e.g. the partner application). */
export function DynamicForm({ slug, showTitle = true }: { slug: string; showTitle?: boolean }) {
  const qc = useQueryClient()
  const token = useFormToken()
  const { data: form, isPending, isError } = useQuery({
    queryKey: ['form', slug],
    queryFn: () => api.get<{ data: FormDef }>(withLang(`/forms/${slug}`)).then((r) => r.data),
    retry: false,
  })
  const [values, setValues] = useState<Record<string, string | boolean>>({})
  const [consent, setConsent] = useState(false)
  const [honey, setHoney] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const send = useMutation({
    mutationFn: async () => {
      const t = token.data ?? (await token.refetch()).data
      return api.post<{ message: string }>(`/forms/${slug}/submit`, { fields: values, consent, form_token: t, website: honey, campaign: currentCampaign() })
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['form-token'] }),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 422) {
        const next: Record<string, string> = {}
        for (const [path, msgs] of Object.entries(e.errors)) next[path.replace(/^fields\./, '')] = msgs[0] ?? ''
        setErrors(next)
        setFormError(next.form_token ?? 'Please check the highlighted fields.')
      } else if (e instanceof ApiError && e.status === 429) {
        setFormError('Too many submissions. Please wait a few minutes and try again.')
      } else {
        setFormError('We could not send the form. Please check your connection and try again.')
      }
    },
  })

  if (isPending) return <div className="h-64 animate-pulse rounded-3xl bg-white/5" />
  if (isError || !form) return null
  if (send.data) return <SuccessPanel message={send.data.message} />

  const set = (k: string, v: string | boolean) => {
    setValues((x) => ({ ...x, [k]: v }))
    setErrors((x) => ({ ...x, [k]: '' }))
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setErrors({})
    send.mutate()
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-5" aria-label={form.title}>
      {showTitle && <h2 className="font-display text-2xl font-bold text-white">{form.title}</h2>}
      {form.intro && <p className="text-white/60">{form.intro}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        {form.fields.map((f) => {
          const common = { label: f.label, required: f.required, error: errors[f.key], hint: f.help }
          const wide = f.type === 'textarea' || f.type === 'checkbox'
          let input
          if (f.type === 'textarea') {
            input = <TextAreaField {...common} rows={4} placeholder={f.placeholder} value={String(values[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} />
          } else if (f.type === 'select') {
            input = <SelectField {...common} options={(f.options ?? []).map((o) => ({ value: o, label: o }))} placeholder={f.placeholder ?? 'Choose…'} value={String(values[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} />
          } else if (f.type === 'checkbox') {
            input = <CheckboxField label={f.label} error={errors[f.key]} checked={values[f.key] === true} onChange={(e) => set(f.key, e.target.checked)} />
          } else {
            const type = { email: 'email', phone: 'tel', number: 'number', date: 'date' }[f.type as string] ?? 'text'
            const auto = { email: 'email', phone: 'tel' }[f.type as string] ?? (f.key === 'name' ? 'name' : f.key === 'company' ? 'organization' : undefined)
            input = <TextField {...common} type={type} autoComplete={auto} placeholder={f.placeholder} value={String(values[f.key] ?? '')} onChange={(e) => set(f.key, e.target.value)} />
          }
          return <div key={f.key} className={wide ? 'sm:col-span-2' : ''}>{input}</div>
        })}
      </div>
      <Honeypot value={honey} onChange={(e) => setHoney(e.target.value)} />
      <CheckboxField
        error={errors.consent}
        checked={consent}
        onChange={(e) => setConsent(e.target.checked)}
        label={<>DIO Solutions may use these details to contact me, as described in the <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">privacy policy</Link>.</>}
      />
      {formError && <FormAlert message={formError} />}
      <SubmitButton pending={send.isPending}>{form.submit_label}</SubmitButton>
    </form>
  )
}
