import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CalendarX } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { api } from '@/lib/api'

interface BookingView {
  type: string
  name: string
  starts_at: string
  duration_minutes: number
  mode: 'online' | 'onsite' | 'phone'
  status: 'confirmed' | 'cancelled' | 'completed'
  product: string | null
  can_cancel: boolean
}

const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Colombo' })
const MODE = { online: 'Online meeting', onsite: 'Visit to your business', phone: 'Phone call' }

/** The customer's private booking link (from the confirmation email): view or cancel. */
export function BookingManagePage() {
  const { token = '' } = useParams()
  const qc = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const { data, isPending, isError } = useQuery({
    queryKey: ['booking', token],
    queryFn: () => api.get<{ data: BookingView }>(`/bookings/${token}`).then((r) => r.data),
    retry: false,
  })
  const cancel = useMutation({
    mutationFn: () => api.post<{ data: BookingView }>(`/bookings/${token}/cancel`).then((r) => r.data),
    onSuccess: (b) => qc.setQueryData(['booking', token], b),
  })

  return (
    <>
      <Seo title="Your booking" noindex />
      <PageHero crumbs={[{ label: 'Your booking' }]} title="Your booking" />
      <section className="py-16">
        <div className="mx-auto max-w-xl px-6">
          {isPending && <p className="text-white/60">Loading…</p>}
          {isError && (
            <p className="rounded-2xl border border-white/10 p-6 text-white/70">
              This booking link is not valid. Please check the link in your email, or <Link to="/contact" className="text-teal-300 underline">contact us</Link>.
            </p>
          )}
          {data && (
            <div className="rounded-3xl border border-white/10 bg-[#0f2236] p-8">
              <div className="flex items-center gap-3">
                {data.status === 'cancelled' ? <CalendarX className="size-8 text-rose-300" aria-hidden="true" /> : <CalendarCheck className="size-8 text-teal-300" aria-hidden="true" />}
                <p className="font-display text-xl font-bold text-white">
                  {data.status === 'cancelled' ? 'This booking is cancelled' : data.status === 'completed' ? 'This booking is completed' : `Your ${data.type === 'training' ? 'training session' : 'demo'} is booked`}
                </p>
              </div>
              <dl className="mt-6 space-y-3 text-white/80">
                <div><dt className="text-xs tracking-wider text-white/50 uppercase">When</dt><dd>{fmt.format(new Date(data.starts_at))} ({data.duration_minutes} minutes)</dd></div>
                <div><dt className="text-xs tracking-wider text-white/50 uppercase">How</dt><dd>{MODE[data.mode]}</dd></div>
                {data.product && <div><dt className="text-xs tracking-wider text-white/50 uppercase">Product</dt><dd>{data.product}</dd></div>}
              </dl>
              {data.can_cancel && !confirming && (
                <button type="button" onClick={() => setConfirming(true)} className="mt-8 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                  Cancel this booking
                </button>
              )}
              {confirming && data.can_cancel && (
                <div className="mt-8 rounded-2xl border border-rose-300/30 bg-rose-500/10 p-4">
                  <p className="text-white">Cancel this booking? The time will be given to someone else.</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()} className="rounded-full bg-rose-500 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-60">Yes, cancel</button>
                    <button type="button" onClick={() => setConfirming(false)} className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold text-white hover:bg-white/10">Keep it</button>
                  </div>
                </div>
              )}
              {data.status === 'cancelled' && (
                <Link to="/book-a-demo" className="mt-8 inline-flex rounded-full bg-teal-500 px-5 py-2.5 text-sm font-semibold text-navy-950 hover:bg-teal-400">Book a new time</Link>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
