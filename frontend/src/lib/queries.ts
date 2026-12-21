import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { currentLocale } from '@/lib/locale'
import type {
  Category,
  IndustryDetail,
  JobDetail,
  JobSummary,
  Paginated,
  PostDetail,
  PostSummary,
  ProjectDetail,
  ProjectSummary,
  SearchResponse,
  TeamMember,
  IndustrySummary,
  MenuItem,
  Page,
  ProductDetail,
  ProductSummary,
  ServiceDetail,
  ServiceSummary,
  Settings,
} from '@/types/content'

interface Wrapped<T> {
  data: T
}

/** Adds the visitor's language (?lang=si / ta) to a public API address. */
export function withLang(path: string): string {
  const lang = currentLocale()
  return lang === 'en' ? path : `${path}${path.includes('?') ? '&' : '?'}lang=${lang}`
}

const get = <T>(path: string) => api.get<Wrapped<T>>(withLang(path)).then((r) => r.data)

/** Content changes rarely; keep it fresh for 5 minutes in the browser. */
const contentOptions = { staleTime: 5 * 60_000 }

export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: () => get<Settings>('/settings'), ...contentOptions })

export const useMenu = (location: string) =>
  useQuery({ queryKey: ['menu', location], queryFn: () => get<MenuItem[]>(`/menus/${location}`), ...contentOptions })

export const usePage = (slug: string) =>
  useQuery({ queryKey: ['page', slug], queryFn: () => get<Page>(`/pages/${slug}`), ...contentOptions })

export const useProducts = () =>
  useQuery({ queryKey: ['products'], queryFn: () => get<ProductSummary[]>('/products'), ...contentOptions })

export const useProduct = (slug: string) =>
  useQuery({ queryKey: ['product', slug], queryFn: () => get<ProductDetail>(`/products/${slug}`), ...contentOptions })

export const useServices = () =>
  useQuery({ queryKey: ['services'], queryFn: () => get<ServiceSummary[]>('/services'), ...contentOptions })

export const useService = (slug: string) =>
  useQuery({ queryKey: ['service', slug], queryFn: () => get<ServiceDetail>(`/services/${slug}`), ...contentOptions })

export const useIndustries = () =>
  useQuery({ queryKey: ['industries'], queryFn: () => get<IndustrySummary[]>('/industries'), ...contentOptions })

export const useIndustry = (slug: string) =>
  useQuery({ queryKey: ['industry', slug], queryFn: () => get<IndustryDetail>(`/industries/${slug}`), ...contentOptions })

/** Read a setting as text (settings values may be strings, numbers or null). */
export function settingText(settings: Settings | undefined, key: string): string | null {
  const value = settings?.[key]
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

/* ---- Projects, insights, careers, team, search ---- */

function qs(params: Record<string, string | number | undefined | null>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const useProjects = (params: { page?: number; category?: string }) =>
  useQuery({
    queryKey: ['projects', params],
    queryFn: () => api.get<Paginated<ProjectSummary>>(`/projects${qs(params)}`),
    placeholderData: keepPreviousData,
    ...contentOptions,
  })

export const useProject = (slug: string) =>
  useQuery({ queryKey: ['project', slug], queryFn: () => get<ProjectDetail>(`/projects/${slug}`), ...contentOptions })

export const useInsights = (params: { page?: number; category?: string; search?: string }) =>
  useQuery({
    queryKey: ['insights', params],
    queryFn: () => api.get<Paginated<PostSummary>>(`/insights${qs(params)}`),
    placeholderData: keepPreviousData,
    ...contentOptions,
  })

export const useInsight = (slug: string) =>
  useQuery({
    queryKey: ['insight', slug],
    queryFn: () => api.get<{ data: PostDetail; related: PostSummary[] }>(`/insights/${slug}`),
    ...contentOptions,
  })

export const useInsightCategories = () =>
  useQuery({ queryKey: ['insight-categories'], queryFn: () => get<Category[]>('/insights/categories'), ...contentOptions })

export const useCareers = (options: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: ['careers'], queryFn: () => get<JobSummary[]>('/careers'), ...contentOptions, enabled: options.enabled ?? true })

export const useCareer = (slug: string) =>
  useQuery({ queryKey: ['career', slug], queryFn: () => get<JobDetail>(`/careers/${slug}`), ...contentOptions })

export const useTeam = () => useQuery({ queryKey: ['team'], queryFn: () => get<TeamMember[]>('/team'), ...contentOptions })

export const useSearch = (q: string) =>
  useQuery({
    queryKey: ['search', q],
    queryFn: () => api.get<SearchResponse>(`/search${qs({ q })}`),
    enabled: q.trim().length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })

/** Optional pages that have something to show (decided by the server). */
export type Features = Partial<Record<'events' | 'tutorials' | 'price_calculator' | 'savings_calculator' | 'google_reviews', boolean>>

export function useFeatures(): Features {
  const { data: settings } = useSettings()
  return (settings?.features as Features | undefined) ?? {}
}

/** "Book a demo" goes to the calendar when online booking is on, otherwise to the quote form. */
export function useDemoHref(product?: string): string {
  const { data: settings } = useSettings()
  const base = settings?.['booking.enabled'] === false ? '/request-a-quote' : '/book-a-demo'
  return product ? `${base}?product=${product}` : base
}
