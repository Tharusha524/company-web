import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { api } from '@/lib/api'
import { Alert, Button, Card, ConfirmDialog, EmptyRow, PageTitle } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

interface AiDocument {
  id: number
  title: string
  original_name: string
  size: number
  pages: number
  characters: number
  status: 'ready' | 'empty'
  is_active: boolean
  uploaded_by: string | null
  created_at: string
}

const fmtSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

/** Private PDFs the AI assistant reads to answer customers (website chat, voice agent and WhatsApp). */
export function AiDocumentsPage() {
  const qc = useQueryClient()
  const key = ['admin', 'ai-documents']
  const { data, isPending, isError } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: AiDocument[]; meta: { ai: boolean } }>('/admin/ai/documents') })
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [deleting, setDeleting] = useState<AiDocument | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: key })

  const upload = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      fd.append('file', file as File)
      if (title.trim()) fd.append('title', title.trim())
      return api.post<{ data: AiDocument }>('/admin/ai/documents', fd)
    },
    onSuccess: () => {
      setFile(null)
      setTitle('')
      if (fileRef.current) fileRef.current.value = ''
      refresh()
    },
  })
  const toggle = useMutation({
    mutationFn: (d: AiDocument) => api.patch(`/admin/ai/documents/${d.id}`, { is_active: !d.is_active }),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/ai/documents/${id}`),
    onSuccess: () => {
      setDeleting(null)
      refresh()
    },
  })

  return (
    <>
      <PageTitle
        title="AI documents"
        subtitle="Upload PDFs such as user guides, price lists or the company profile. The AI assistant reads them to answer customers on the website, in Agent mode and on WhatsApp. They are private: visitors can never see or download them."
      />
      {data && !data.meta.ai && (
        <div className="mb-4">
          <Alert tone="info">The AI is switched off (no AI key in the server settings). Your documents are kept and will be used as soon as the AI is on.</Alert>
        </div>
      )}

      <Card className="mb-5 p-5">
        <form
          className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            if (file) upload.mutate()
          }}
        >
          <label className="block text-sm font-medium text-navy-800">
            PDF file
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              required
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null
                setFile(f)
                if (f && !title) setTitle(f.name.replace(/\.pdf$/i, ''))
              }}
              className={`${inputCls} mt-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-1 file:text-sm file:font-semibold file:text-teal-700`}
            />
          </label>
          <label className="block text-sm font-medium text-navy-800">
            Name (optional)
            <input value={title} maxLength={191} onChange={(e) => setTitle(e.target.value)} placeholder="For example: ERP user guide" className={`${inputCls} mt-1.5`} />
          </label>
          <Button type="submit" loading={upload.isPending} disabled={!file}>
            <Upload className="size-4" aria-hidden="true" /> Upload
          </Button>
        </form>
        <p className="mt-3 text-xs text-muted">PDF only, up to 20 MB. Use PDFs with real text: scanned photos of pages cannot be read. Big files can take up to a minute.</p>
        {upload.isError && <div className="mt-3"><Alert>{errorText(upload.error, 'The PDF could not be uploaded.')}</Alert></div>}
        {upload.isSuccess && <div className="mt-3"><Alert tone="success">Uploaded. The AI now uses this document.</Alert></div>}
      </Card>

      {(toggle.isError || remove.isError) && <div className="mb-4"><Alert>{errorText(toggle.error ?? remove.error)}</Alert></div>}
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase">
            <tr><th className="px-4 py-3">Document</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">AI uses it</th><th className="px-4 py-3"><span className="sr-only">Delete</span></th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={5}>Loading…</EmptyRow>}
            {isError && <EmptyRow colSpan={5}>The documents could not be loaded.</EmptyRow>}
            {data?.data.length === 0 && <EmptyRow colSpan={5}>No documents yet. Upload your first PDF above.</EmptyRow>}
            {data?.data.map((d) => (
              <tr key={d.id} className="align-top">
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2 font-semibold text-navy-800"><FileText className="size-4 shrink-0 text-teal-600" aria-hidden="true" />{d.title}</span>
                  <span className="block text-xs text-muted">{[d.original_name, d.uploaded_by, fmtDateTime(d.created_at)].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted">{d.pages} {d.pages === 1 ? 'page' : 'pages'} · {fmtSize(d.size)}</td>
                <td className="px-4 py-3">
                  {d.status === 'ready'
                    ? <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">Ready</span>
                    : <span className="rounded-full bg-warning/10 px-2.5 py-0.5 text-xs font-semibold text-warning" title="This PDF has no text the AI can read, probably scanned pages.">No readable text</span>}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={d.is_active}
                    aria-label={`AI uses ${d.title}`}
                    disabled={toggle.isPending || d.status !== 'ready'}
                    onClick={() => toggle.mutate(d)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${d.is_active && d.status === 'ready' ? 'bg-teal-600' : 'bg-line'}`}
                  >
                    <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${d.is_active && d.status === 'ready' ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => setDeleting(d)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-danger hover:underline">
                    <Trash2 className="size-4" aria-hidden="true" /> Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <ConfirmDialog
        open={!!deleting}
        title="Delete this document?"
        message={<>The AI will stop using <b>{deleting?.title}</b> and the file is removed from the server.</>}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
