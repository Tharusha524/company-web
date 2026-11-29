import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Plus, RotateCcw, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Pagination } from '@/components/ui/Pagination'
import { api } from '@/lib/api'
import { Alert, Card, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { SCHEMAS, type ContentKey } from './schemas'

interface Row {
  id: number
  title: string
  slug: string
  status: string
  updated_at: string
  deleted_at: string | null
  public_url: string | null
}

type StatusTab = '' | 'published' | 'draft' | 'archived' | 'trashed'

/** Remounts per content type so search/filter state never leaks between types. */
export function ContentListPage() {
  const { type } = useParams()
  return <ContentList key={type} />
}

function ContentList() {
  const { type } = useParams() as { type: ContentKey }
  const schema = SCHEMAS[type]
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as StatusTab
  const page = Number(params.get('page')) || 1
  const search = params.get('search') ?? ''
  const [draft, setDraft] = useState(search)

  useEffect(() => {
    if (draft === search) return
    const t = setTimeout(() => setParams((p) => {
      const n = new URLSearchParams(p)
      if (draft) n.set('search', draft)
      else n.delete('search')
      n.delete('page')
      return n
    }), 350)
    return () => clearTimeout(t)
  }, [draft, search, setParams])

  const q = new URLSearchParams({ page: String(page) })
  if (status) q.set('status', status)
  if (search) q.set('search', search)

  const { data, isPending, isError, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'content', type, 'list', q.toString()],
    queryFn: () => api.get<{ data: Row[]; meta: { current_page: number; last_page: number; total: number } }>(`/admin/content/${type}?${q}`),
    placeholderData: keepPreviousData,
    enabled: !!schema,
  })

  const restore = useMutation({
    mutationFn: (id: number) => api.post(`/admin/content/${type}/${id}/restore`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'content', type] }),
  })

  if (!schema) return <Alert>Unknown content type.</Alert>

  return (
    <>
      <PageTitle
        title={schema.label}
        actions={
          <Link to={`/admin/content/${type}/new`} className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700">
            <Plus className="size-4" aria-hidden="true" /> New {schema.singular}
          </Link>
        }
      />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs<StatusTab>
          label="Status"
          value={status}
          onChange={(v) => setParams(v ? { status: v } : {})}
          items={[
            { value: '', label: 'All' },
            { value: 'published', label: 'Published' },
            { value: 'draft', label: 'Drafts' },
            { value: 'archived', label: 'Archived' },
            { value: 'trashed', label: 'Trash' },
          ]}
        />
        <label className="relative">
          <span className="sr-only">Search {schema.label}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Search ${schema.label.toLowerCase()}`} className="w-full rounded-lg border border-line bg-white py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none lg:w-72" />
        </label>
      </div>

      <Card className={`overflow-hidden transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs tracking-wider text-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3">Title</th>
                <th scope="col" className="px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3">Last updated</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={4}>Loading…</EmptyRow>}
              {isError && <EmptyRow colSpan={4}>Could not load. Please refresh.</EmptyRow>}
              {data && data.data.length === 0 && (
                <EmptyRow colSpan={4}>
                  {status === 'trashed' ? 'Trash is empty.' : <>No {schema.label.toLowerCase()} yet. <Link to={`/admin/content/${type}/new`} className="font-semibold text-teal-700 hover:underline">Create the first one</Link>.</>}
                </EmptyRow>
              )}
              {data?.data.map((r) => (
                <tr key={r.id} className="hover:bg-surface">
                  <td className="px-5 py-3">
                    {r.deleted_at ? (
                      <span className="font-medium text-muted">{r.title}</span>
                    ) : (
                      <Link to={`/admin/content/${type}/${r.id}`} className="font-semibold text-navy-800 hover:text-teal-700">{r.title || 'Untitled'}</Link>
                    )}
                    <span className="block text-xs text-muted">{schema.publicPath}/{r.slug}</span>
                  </td>
                  <td className="px-5 py-3">{r.deleted_at ? <StatusBadge status="trashed" /> : <StatusBadge status={r.status} />}</td>
                  <td className="px-5 py-3 whitespace-nowrap text-muted">{fmtDateTime(r.updated_at)}</td>
                  <td className="px-5 py-3 text-right">
                    {r.deleted_at ? (
                      <button type="button" onClick={() => restore.mutate(r.id)} className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline">
                        <RotateCcw className="size-4" aria-hidden="true" /> Restore
                      </button>
                    ) : (
                      r.status === 'published' && r.public_url && (
                        <a href={r.public_url} target="_blank" rel="noopener" aria-label={`View ${r.title} on the website`} className="inline-flex text-muted hover:text-teal-700">
                          <ExternalLink className="size-4" />
                        </a>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {data && <Pagination page={data.meta.current_page} lastPage={data.meta.last_page} onChange={(p) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('page', String(p)); return n })} />}
    </>
  )
}
