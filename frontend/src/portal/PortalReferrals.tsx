import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, Gift, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { settingText, useProducts, useSettings } from '@/lib/queries'
import { longDate, portalButton, portalCard, portalField, portalLabel } from './ui'

interface Referrals {
  link: string
  items: { id: number; name: string; company: string | null; created_at: string; progress: 'waiting' | 'won' | 'lost' | 'rewarded'; reward_note: string | null }[]
}

const PROGRESS = {
  waiting: { label: 'We are talking to them', cls: 'bg-white/10 text-white/80' },
  won: { label: 'They became a customer', cls: 'bg-emerald-500/15 text-emerald-200' },
  lost: { label: 'Not now', cls: 'bg-white/10 text-white/60' },
  rewarded: { label: 'Reward given', cls: 'bg-teal-500/20 text-teal-200' },
}

/** A customer recommends other businesses: a personal link to share, a short form, and what happened with each friend. */
export function PortalReferralsPage() {
  const qc = useQueryClient()
  const { data: settings } = useSettings()
  const { data: products = [] } = useProducts()
  const reward = settingText(settings, 'referrals.reward')
  const key = ['portal', 'referrals']
  const { data } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Referrals }>('/portal/referrals').then((r) => r.data) })
  const [copied, setCopied] = useState(false)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ data: Referrals }>('/portal/referrals', body).then((r) => r.data),
    onSuccess: (d) => qc.setQueryData(key, d),
    onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.errors).length ? e.errors : { _: ['Could not send. Please try again.'] }),
  })
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data?.link ?? '')
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false) // the link is visible, so it can be copied by hand
    }
  }
  const err = (k: string) => errors[k] && <p className="mt-1 text-sm text-rose-300">{errors[k][0]}</p>

  return (
    <div className="space-y-8">
      <div><h1 className="font-display text-3xl font-bold">Recommend a friend</h1><p className="text-white/60">Do you know a business that needs better software? Share your link or tell us about them.</p></div>
      {reward && <p className="flex gap-4 rounded-3xl border border-teal-400/40 bg-teal-500/10 p-5"><Gift className="size-6 shrink-0 text-teal-300" aria-hidden="true" /> <span className="whitespace-pre-line">{reward}</span></p>}
      {data && (
        <section className={portalCard} aria-label="Your link">
          <h2 className="font-display text-lg font-bold">Your personal link</h2>
          <p className="mt-1 text-sm text-white/60">When a friend uses this link, we know it came from you.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <input readOnly value={data.link} aria-label="Your link" onFocus={(e) => e.target.select()} className={`${portalField} min-w-0 flex-1 basis-64`} />
            <button type="button" onClick={() => void copy()} className={portalButton}>{copied ? <><Check className="size-4" aria-hidden="true" /> Copied</> : <><Copy className="size-4" aria-hidden="true" /> Copy</>}</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`We use DIO Solutions software and recommend it: ${data.link}`)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/10"><MessageCircle className="size-4" aria-hidden="true" /> WhatsApp</a>
          </div>
        </section>
      )}
      <form
        className={`${portalCard} space-y-4`}
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const f = Object.fromEntries(new FormData(form))
          setErrors({})
          send.mutate({ ...f, friend_agreed: f.friend_agreed === 'on' }, { onSuccess: () => form.reset() })
        }}
      >
        <h2 className="font-display text-lg font-bold">Or ask us to contact them</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="rf-name" className={portalLabel}>Friend’s name</label><input id="rf-name" name="friend_name" required minLength={2} maxLength={150} className={portalField} />{err('friend_name')}</div>
          <div><label htmlFor="rf-phone" className={portalLabel}>Friend’s phone</label><input id="rf-phone" name="friend_phone" type="tel" required className={portalField} />{err('friend_phone')}</div>
          <div><label htmlFor="rf-company" className={portalLabel}>Friend’s company (optional)</label><input id="rf-company" name="friend_company" maxLength={191} className={portalField} /></div>
          <div><label htmlFor="rf-product" className={portalLabel}>Which system?</label><select id="rf-product" name="product" className={portalField}><option value="">Not sure</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></div>
        </div>
        <label className="flex items-start gap-3 text-sm text-white/80"><input type="checkbox" name="friend_agreed" required className="mt-0.5 size-5 accent-teal-500" /> My friend agreed that DIO Solutions may call them.</label>
        {err('friend_agreed')}{err('_')}
        <div className="flex flex-wrap items-center gap-4"><button type="submit" disabled={send.isPending} className={portalButton}>Send</button>{send.isSuccess && <p role="status" className="text-sm text-emerald-200">Thank you! We will contact them soon.</p>}</div>
      </form>
      {data && data.items.length > 0 && (
        <section aria-label="Your recommendations">
          <h2 className="mb-3 font-display text-lg font-bold">Your recommendations</h2>
          <ul className="space-y-3">
            {data.items.map((r) => (
              <li key={r.id} className={`${portalCard} flex flex-wrap items-center gap-3 p-4`}>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{r.name}{r.company ? `, ${r.company}` : ''}</span><span className="text-xs text-white/50">{longDate(r.created_at)}{r.reward_note ? ` · ${r.reward_note}` : ''}</span></span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${PROGRESS[r.progress].cls}`}>{PROGRESS[r.progress].label}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
