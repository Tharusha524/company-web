import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { api, ApiError } from '@/lib/api'
import { FieldLabel, Help } from '../content/fields'
import { Alert, Button, Card, CardHeader, PageTitle } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

type Settings = Record<string, unknown>

function Group({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} />
      <div className="grid gap-5 p-5 md:grid-cols-2">{children}</div>
    </Card>
  )
}

/** Company details, contact, SEO defaults, notification emails and privacy retention. */
export function SettingsPage() {
  const qc = useQueryClient()
  const { data: server, isPending } = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api.get<{ data: Settings }>('/admin/settings').then((r) => r.data) })
  const [edits, setEdits] = useState<Settings>({})
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState<string | null>(null)

  const s = { ...(server ?? {}), ...edits }
  const val = (k: string) => (s[k] as string | null) ?? ''
  const tr = (k: string) => ((s[k] as { en?: string } | null)?.en ?? '')
  const set = (k: string, v: unknown) => setEdits((e) => ({ ...e, [k]: v }))
  const err = (k: string) => Object.entries(errors).find(([path]) => path === k || path.startsWith(`${k}.`))?.[1]?.[0]

  const save = useMutation({
    mutationFn: () => {
      // Keys contain dots ("contact.phone") → send nested objects the server validates as paths.
      const body: Record<string, Record<string, unknown>> = {}
      for (const [k, v] of Object.entries(s)) {
        const [group, name] = k.split('.') as [string, string]
        body[group] = { ...(body[group] ?? {}), [name]: v === '' ? null : v }
      }
      return api.put<{ data: Settings }>('/admin/settings', body).then((r) => r.data)
    },
    onSuccess: (data) => {
      qc.setQueryData(['admin', 'settings'], data)
      setEdits({})
      setErrors({})
      setMessage('Settings saved — the website is updated.')
      void qc.invalidateQueries({ queryKey: ['settings'] })
    },
    onError: (e) => {
      setMessage(null)
      setErrors(e instanceof ApiError ? e.errors : { _: ['Could not save.'] })
    },
  })

  if (isPending) return <p className="text-muted">Loading…</p>

  const input = (k: string, label: string, props: { type?: string; help?: string; translatable?: boolean; max?: number } = {}) => (
    <div>
      <FieldLabel htmlFor={k} label={label} count={props.max ? (props.translatable ? tr(k) : val(k)).length : undefined} max={props.max} />
      <input
        id={k}
        type={props.type ?? 'text'}
        value={props.translatable ? tr(k) : val(k)}
        onChange={(e) => set(k, props.translatable ? { ...((s[k] as object) ?? {}), en: e.target.value } : props.type === 'number' ? Number(e.target.value) : e.target.value)}
        aria-invalid={!!err(k)}
        className={inputCls}
      />
      <Help text={props.help} />
      {err(k) && <p className="mt-1.5 text-sm text-danger">{err(k)}</p>}
    </div>
  )

  const emails = (k: string, label: string, help: string) => (
    <div className="md:col-span-2">
      <FieldLabel htmlFor={k} label={label} />
      <input id={k} value={((s[k] as string[] | null) ?? []).join(', ')} onChange={(e) => set(k, e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} className={inputCls} />
      <Help text={help} />
      {err(k) && <p className="mt-1.5 text-sm text-danger">{err(k)}</p>}
    </div>
  )

  const social = ((s['social.links'] as { label: string; url: string }[] | null) ?? [])

  return (
    <>
      <PageTitle title="Settings" subtitle="Company details shown across the website." actions={<Button loading={save.isPending} disabled={Object.keys(edits).length === 0} onClick={() => save.mutate()}>Save settings</Button>} />
      <div className="mb-4 space-y-2" aria-live="polite">
        {message && <Alert tone="success">{message}</Alert>}
        {Object.keys(errors).length > 0 && <Alert>Please fix the highlighted fields.</Alert>}
      </div>
      <div className="space-y-6">
        <Group title="Company">
          {input('company.name', 'Company name')}
          {input('company.legal_name', 'Legal name', { help: 'As registered.' })}
          {input('company.tagline', 'Tagline', { translatable: true, max: 120 })}
          {input('company.managing_director', 'Managing director')}
        </Group>
        <Group title="Contact" subtitle="Shown in the footer, contact page and emails.">
          {input('contact.phone', 'Phone')}
          {input('contact.whatsapp', 'WhatsApp')}
          {input('contact.email', 'Email', { type: 'email' })}
          {input('contact.website', 'Website', { type: 'url' })}
          {input('contact.address', 'Address', { translatable: true, max: 300 })}
          {input('contact.business_hours', 'Business hours', { help: 'e.g. Mon–Fri 8.30 am – 5.30 pm' })}
        </Group>
        <Card>
          <CardHeader title="Social media" subtitle="Links must start with https://" />
          <div className="space-y-2 p-5">
            {social.map((l, i) => (
              <div key={i} className="flex gap-2">
                <input aria-label="Network name" placeholder="Facebook" value={l.label} onChange={(e) => set('social.links', social.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className={`${inputCls} w-40 flex-none`} />
                <input aria-label="Link" placeholder="https://" value={l.url} onChange={(e) => set('social.links', social.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} className={inputCls} />
                <button type="button" aria-label="Remove" onClick={() => set('social.links', social.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
              </div>
            ))}
            {err('social.links') && <p className="text-sm text-danger">{err('social.links')}</p>}
            <button type="button" onClick={() => set('social.links', [...social, { label: '', url: 'https://' }])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> Add link</button>
          </div>
        </Card>
        <Group title="Search engines">
          {input('seo.default_title', 'Default title', { translatable: true, max: 70 })}
          {input('seo.default_description', 'Default description', { translatable: true, max: 170 })}
          {input('seo.google_verification', 'Google Search Console code')}
          {input('seo.bing_verification', 'Bing verification code')}
        </Group>
        <Group title="Email notifications" subtitle="Who receives website submissions.">
          {emails('notifications.enquiry_recipients', 'Enquiries and quote requests', 'Separate addresses with commas. Up to 5.')}
          {emails('notifications.application_recipients', 'Job applications', 'Usually HR only.')}
        </Group>
        <Group title="Privacy" subtitle="Old submissions are deleted automatically after these periods.">
          {input('privacy.retention_months_enquiries', 'Keep enquiries (months)', { type: 'number' })}
          {input('privacy.retention_months_applications', 'Keep job applications (months)', { type: 'number' })}
          {input('privacy.policy_version', 'Privacy policy version', { help: 'Increase when the policy changes; it is saved with each consent.' })}
          {input('general.timezone', 'Timezone')}
        </Group>
      </div>
    </>
  )
}
