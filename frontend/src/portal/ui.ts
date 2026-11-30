import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'

/** Shared styles and helpers for the customer portal. */

export interface PortalUser {
  id: number
  name: string
  company: string
  email: string
  phone: string | null
}

export const portalField =
  'block w-full rounded-xl border border-white/10 bg-[#0b1c2d] px-4 py-3 text-white placeholder:text-white/35 focus:border-teal-400 focus:ring-4 focus:ring-teal-500/15 focus:outline-none'
export const portalLabel = 'mb-1.5 block text-sm font-semibold text-white/85'
export const portalButton =
  'inline-flex items-center justify-center gap-2 rounded-full bg-teal-500 px-5 py-2.5 text-sm font-semibold text-navy-950 transition hover:bg-teal-400 disabled:opacity-60'
export const portalCard = 'rounded-3xl border border-white/10 bg-[#0f2236] p-6'

export function useMe() {
  return useQuery({
    queryKey: ['portal', 'me'],
    queryFn: () => api.get<{ data: PortalUser }>('/portal/me').then((r) => r.data).catch((e) => {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null
      throw e
    }),
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export const money = (n: number, c = 'LKR') => `${c} ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const longDate = (iso: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')
export const when = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Colombo' }).format(new Date(iso))

