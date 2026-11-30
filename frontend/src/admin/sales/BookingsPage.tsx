import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, MapPin, Monitor, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Button, Card, ConfirmDialog, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'

interface Booking {
  id: number
  type: 'demo' | 'training'
  name: string
  email: string
  phone: string | null
  company: string | null
  product: string | null
  starts_at: string
  duration_minutes: number
  mode: 'online' | 'onsite' | 'phone'
  notes: string | null
  status: 'confirmed' | 'cancelled' | 'completed'
  lead_id: number | null
}

const MODE = { online: { label: 'Online', icon: Monitor }, onsite: { label: 'On-site visit', icon: MapPin }, phone: { label: 'Phone call', icon: Phone } }
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Colombo' })
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Colombo' })
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' })

/** Demo and training appointments booked from the website calendar, grouped by day. */
export function BookingsPage({ user }: { user: AdminUser }) {
  const qc = useQueryClient()
  const [when, setWhen] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming')
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const canEdit = can(user, 'enquiries.manage')
  const { data = [], isPending } = useQuery({
    queryKey: ['admin', 'bookings', when],
    queryFn: () => api.get<{ data: Booking[] }>(`/admin/bookings?when=${when}`).then((r) => r.data),
  })
  const update = useMutation({
    mutationFn: ({ id, status }: { id: number; status: Booking['status'] }) => api.patch(`/admin/bookings/${id}`, { status }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] }),
  })

  const groups = new Map<string, Booking[]>()
  for (const b of data) {
    const k = dayKey.format(new Date(b.starts_at))
    groups.set(k, [...(groups.get(k) ?? []), b])
  }

  return (
    <>
      <PageTitle
        title="Bookings"
        subtitle="Demos booked by customers from the website calendar. Opening hours are set in Settings → Demo booking."
        actions={<Link to="/admin/settings" className="text-sm font-semibold text-teal-700 hover:underline">Opening hours</Link>}
      />
      <div className="mb-5">
        <Tabs label="Show" value={when} onChange={setWhen} items={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'cancelled', label: 'Cancelled' }]} />
      </div>
      {isPending && <p className="text-muted">Loading…</p>}
      {!isPending && data.length === 0 && (
        <Card className="p-10 text-center text-muted">
          <CalendarDays className="mx-auto mb-3 size-8 text-teal-600" aria-hidden="true" />
          No {when} bookings.
        </Card>
      )}
      <div className="space-y-6">
        {[...groups].map(([k, list]) => (
          <section key={k}>
            <h2 className="mb-2 font-display font-bold text-navy-800">{dayFmt.format(new Date(list[0]!.starts_at))}</h2>
            <div className="space-y-2">
              {list.map((b) => {
                const M = MODE[b.mode]
                return (
                  <Card key={b.id} className="flex flex-wrap items-center gap-4 p-4">
                    <div className="w-20 shrink-0 text-center">
                      <p className="font-display text-lg font-bold text-navy-800">{timeFmt.format(new Date(b.starts_at))}</p>
                      <p className="text-xs text-muted">{b.duration_minutes} min</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-navy-800">
                        {b.name}{b.company ? <span className="font-normal text-muted"> · {b.company}</span> : null}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                        <span className="inline-flex items-center gap-1"><M.icon className="size-4" aria-hidden="true" />{M.label}</span>
                        {b.product && <span>{b.product}</span>}
                        {b.phone && <a href={`tel:${b.phone.replace(/\s/g, '')}`} className="text-teal-700 hover:underline">{b.phone}</a>}
                        <a href={`mailto:${b.email}`} className="text-teal-700 hover:underline">{b.email}</a>
                      </p>
                      {b.notes && <p className="mt-1 text-sm text-navy-800">“{b.notes}”</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {b.type === 'training' && <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">Training</span>}
                      <StatusBadge status={b.status} />
                      {canEdit && b.status === 'confirmed' && (
                        <>
                          {when === 'past' && <Button variant="secondary" onClick={() => update.mutate({ id: b.id, status: 'completed' })}>Mark done</Button>}
                          <Button variant="ghost" onClick={() => setCancelling(b)}>Cancel</Button>
                        </>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      <ConfirmDialog
        open={!!cancelling}
        title="Cancel this booking?"
        message={cancelling ? `${cancelling.name} will get an email saying the booking is cancelled, and the time becomes free again.` : ''}
        confirmLabel="Cancel booking"
        onConfirm={() => {
          if (cancelling) update.mutate({ id: cancelling.id, status: 'cancelled' })
          setCancelling(null)
        }}
        onCancel={() => setCancelling(null)}
      />
    </>
  )
}
