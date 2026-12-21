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
interface SettingsMeta {
  sms_configured?: boolean
  payments_configured?: boolean
  ai_configured?: boolean
  ai_provider?: string | null
  whatsapp_configured?: boolean
  google_configured?: boolean
}

export function SettingsPage() {
  const qc = useQueryClient()
  const { data: response, isPending } = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api.get<{ data: Settings; meta?: SettingsMeta }>('/admin/settings') })
  const server = response?.data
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
      return api.put<{ data: Settings; meta?: SettingsMeta }>('/admin/settings', body)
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

  const toggle = (k: string, label: string, help: string) => (
    <label htmlFor={k} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 md:col-span-2">
      <input id={k} type="checkbox" checked={s[k] === true} onChange={(e) => set(k, e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-teal-600" />
      <span>
        <span className="block text-sm font-semibold text-navy-800">{label}</span>
        <span className="block text-sm text-muted">{help}</span>
      </span>
    </label>
  )

  const textarea = (k: string, label: string, help: string) => (
    <div className="md:col-span-2">
      <FieldLabel htmlFor={k} label={label} count={tr(k).length} max={1000} />
      <textarea id={k} rows={3} value={tr(k)} onChange={(e) => set(k, { ...((s[k] as object) ?? {}), en: e.target.value })} aria-invalid={!!err(k)} className={inputCls} />
      <Help text={help} />
      {err(k) && <p className="mt-1.5 text-sm text-danger">{err(k)}</p>}
    </div>
  )

  const phones = (k: string, label: string, help: string) => (
    <div className="md:col-span-2">
      <FieldLabel htmlFor={k} label={label} />
      <input id={k} value={((s[k] as string[] | null) ?? []).join(', ')} onChange={(e) => set(k, e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} placeholder="+94 77 123 4567" className={inputCls} />
      <Help text={help} />
      {err(k) && <p className="mt-1.5 text-sm text-danger">{err(k)}</p>}
    </div>
  )

  const smsReady = response?.meta?.sms_configured === true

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
        <Group title="WhatsApp button" subtitle="The green chat button in the corner of every website page.">
          {toggle('whatsapp.enabled', 'Show the WhatsApp button', 'Uses the WhatsApp number above, or the phone number when it is empty.')}
          {textarea('whatsapp.message', 'Starting message', 'Typed in for the visitor when WhatsApp opens. They can change it before sending.')}
        </Group>
        <Group title="SMS alerts" subtitle="A text message to staff phones for every new message, demo request or job application.">
          {!smsReady && (
            <div className="md:col-span-2">
              <Alert tone="info">SMS is not connected yet. Create an account at notify.lk, then add the keys (NOTIFYLK_USER_ID, NOTIFYLK_API_KEY, NOTIFYLK_SENDER_ID) and SMS_DRIVER=notifylk to the server’s .env file.</Alert>
            </div>
          )}
          {toggle('sms.enabled', 'Send SMS alerts', 'Email alerts are always sent as well.')}
          {phones('sms.recipients', 'Staff phone numbers', 'Separate numbers with commas. Up to 5.')}
        </Group>
        <Group title="Chat assistant" subtitle="The chat button on every website page.">
          {response?.meta?.ai_configured ? (
            <div className="md:col-span-2"><Alert tone="success">AI is connected ({response.meta.ai_provider}): the assistant answers with AI from your website content.</Alert></div>
          ) : (
            <div className="md:col-span-2"><Alert tone="info">AI is not connected, so the assistant answers from your FAQs for free. To switch on AI answers and AI writing help, add GEMINI_API_KEY (Google) or ANTHROPIC_API_KEY (Claude) to the server’s .env file.</Alert></div>
          )}
          {toggle('assistant.enabled', 'Show the chat assistant', 'Visitors can ask questions about your systems, prices and support.')}
          {toggle('menus.auto_agent', 'Add “Agent mode” to the top menu', 'A page with a 3D agent that visitors can talk to by voice. It uses the same AI and answers as the chat assistant.')}
          {textarea('assistant.greeting', 'First message', 'Shown when a visitor opens the chat.')}
        </Group>
        <Group title="WhatsApp AI bot" subtitle="Answers customers who message your WhatsApp Business number. Chats are in Admin → WhatsApp chats.">
          {response?.meta?.whatsapp_configured ? (
            <div className="md:col-span-2"><Alert tone="success">WhatsApp is connected.{response.meta.ai_configured ? '' : ' No AI key yet, so the bot answers from your FAQs and passes other questions to staff.'}</Alert></div>
          ) : (
            <div className="md:col-span-2"><Alert tone="info">WhatsApp is not connected yet. Set up the WhatsApp Business Platform with Meta, then add WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN to the server’s .env file (see the WhatsApp setup guide).</Alert></div>
          )}
          {toggle('whatsapp_bot.enabled', 'Let the AI bot answer WhatsApp messages', 'When off, every message waits for staff in Admin → WhatsApp chats.')}
          {textarea('whatsapp_bot.handover_message', 'Message when a person takes over', 'Sent when the bot passes a chat to staff. Example: Thank you! A member of our team will reply here soon (Mon–Fri, 9am–5pm).')}
        </Group>
        <Group title="Customer portal" subtitle="Payments and support for customers who sign in at dio.lk/portal.">
          {response?.meta?.payments_configured ? (
            <div className="md:col-span-2"><Alert tone="success">Online card payments (PayHere) are connected.</Alert></div>
          ) : (
            <div className="md:col-span-2"><Alert tone="info">Online card payments are not connected yet. Create a PayHere merchant account, then add PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET to the server’s .env file. Until then, customers see the bank details below.</Alert></div>
          )}
          {textarea('payments.bank_details', 'Bank transfer details (shown on invoices)', 'Bank, branch, account name and number. Customers see this in the portal.')}
          {emails('notifications.support_recipients', 'Support ticket emails go to', 'Separate addresses with commas. Empty = the enquiry addresses above.')}
        </Group>
        <Group title="Customer emails" subtitle="The automatic “we received it” email sent to visitors. Leave empty to use the built-in wording.">
          {textarea('emails.reply_message', 'Reply to messages and demo requests', 'Example: Thank you for contacting DIO Solutions. Our team will call you within one working day.')}
          {textarea('emails.reply_application', 'Reply to job applications', 'Example: Thank you for applying. We will contact shortlisted candidates within two weeks.')}
        </Group>
        <Group title="Recommend a friend" subtitle="The page dio.lk/refer-a-friend and the link in the customer portal.">
          {toggle('referrals.enabled', 'Let people recommend other businesses', 'New recommendations are in Admin → Recommendations.')}
          {textarea('referrals.reward', 'Your reward (shown on the page)', 'You decide. Example: “If your friend becomes our customer, you get one month of support free.” Empty = no reward is shown.')}
        </Group>
        <Group title="Newsletter and Google rating">
          {toggle('newsletter.enabled', 'Show the newsletter sign-up at the bottom of every page', 'Write newsletters in Admin → Newsletter.')}
          {!response?.meta?.google_configured && <div className="md:col-span-2"><Alert tone="info">The Google rating is not connected yet. Add GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID to the server’s .env file. Until then nothing is shown.</Alert></div>}
          {toggle('reviews.google_enabled', 'Show our Google star rating on the home page', 'The rating and reviews come straight from Google.')}
        </Group>
        <Group title="Automatic emails">
          {toggle('renewals.enabled', 'Remind customers before their plan ends', 'Email 30, 7 and 1 day before. Your support team gets the same list.')}
          {toggle('renewals.sms', 'Also remind them by SMS', smsReady ? 'Each SMS costs money at notify.lk.' : 'Works after SMS is connected (see SMS alerts above).')}
          {toggle('reports.monthly_enabled', 'Email a website report every month', 'On the 1st of each month: visitors, new customers, sales and support.')}
          {emails('reports.recipients', 'Monthly report goes to', 'Separate addresses with commas. Empty = the enquiry addresses above.')}
        </Group>
        <Group title="Demo booking" subtitle="When customers can book a demo on the website calendar (Sri Lanka time).">
          {toggle('booking.enabled', 'Let customers book a demo online', 'When off, “Book a demo” buttons open the quote form instead.')}
          <fieldset className="md:col-span-2">
            <legend className="mb-2 text-sm font-semibold text-navy-800">Working days</legend>
            <div className="flex flex-wrap gap-2">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => {
                const days = (s['booking.days'] as number[] | undefined) ?? []
                const on = days.includes(i + 1)
                return (
                  <label key={d} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-semibold ${on ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-line text-muted'}`}>
                    <input type="checkbox" className="sr-only" checked={on} onChange={(e) => set('booking.days', e.target.checked ? [...days, i + 1].sort() : days.filter((x) => x !== i + 1))} />
                    {d}
                  </label>
                )
              })}
            </div>
            {err('booking.days') && <p className="mt-1.5 text-sm text-danger">{err('booking.days')}</p>}
          </fieldset>
          {input('booking.start', 'First demo starts at', { type: 'time' })}
          {input('booking.end', 'Last demo ends by', { type: 'time' })}
          <div>
            <FieldLabel htmlFor="booking.slot_minutes" label="Demo length" />
            <select id="booking.slot_minutes" value={String(s['booking.slot_minutes'] ?? 60)} onChange={(e) => set('booking.slot_minutes', Number(e.target.value))} className={inputCls}>
              {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </div>
          {input('booking.min_notice_hours', 'Minimum notice (hours)', { type: 'number', help: 'e.g. 24 = customers cannot book for the next 24 hours.' })}
          {input('booking.max_days_ahead', 'Book up to (days ahead)', { type: 'number' })}
          <div className="md:col-span-2">
            <FieldLabel htmlFor="booking.blocked_dates" label="Closed dates (holidays)" />
            <input
              id="booking.blocked_dates"
              placeholder="2026-12-25, 2027-01-01"
              value={((s['booking.blocked_dates'] as string[] | null) ?? []).join(', ')}
              onChange={(e) => set('booking.blocked_dates', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))}
              className={inputCls}
            />
            <Help text="Dates as YYYY-MM-DD, separated by commas. No demos are offered on these days." />
            {err('booking.blocked_dates') && <p className="mt-1.5 text-sm text-danger">{err('booking.blocked_dates')}</p>}
          </div>
        </Group>
        <Group title="Website features">
          {toggle('analytics.enabled', 'Count visitors (Statistics page)', 'Anonymous and without cookies. Nothing that identifies a person is saved.')}
          {toggle('cookies.banner', 'Show the cookie notice', 'Asks visitors whether videos and chat from other companies may set cookies.')}
          {toggle('menus.auto_careers', 'Add “Careers” to the top menu automatically', 'Shown only while at least one job is open.')}
          {(['si', 'ta'] as const).map((code) => {
            const locales = (s['general.locales'] as string[] | undefined) ?? ['en']
            const label = code === 'si' ? 'Sinhala (සිංහල)' : 'Tamil (தமிழ்)'
            return (
              <label key={code} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 md:col-span-2">
                <input type="checkbox" checked={locales.includes(code)} onChange={(e) => set('general.locales', e.target.checked ? [...new Set(['en', ...locales, code])] : locales.filter((l) => l !== code))} className="mt-0.5 size-5 shrink-0 accent-teal-600" />
                <span>
                  <span className="block text-sm font-semibold text-navy-800">Offer the website in {label}</span>
                  <span className="block text-sm text-muted">Adds a language button. Translate first in Translations and Website texts — anything not translated shows in English.</span>
                </span>
              </label>
            )
          })}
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
