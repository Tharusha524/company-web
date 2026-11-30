import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, FileText, Search, Trash2, Upload, X } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, ConfirmDialog, PageTitle } from '../ui/AdminUi'

export interface MediaItem {
  id: number
  url: string
  original_name: string
  mime_type: string
  size: number
  width: number | null
  height: number | null
  alt: Record<string, string>
  variants: { url: string; width: number }[]
  focal_x?: number
  focal_y?: number
  created_at: string
}

/**
 * Click the image to choose the part that must stay visible when it is cropped
 * (cards, cylinder, banners). Shown as a crosshair; saved with its own button.
 */
function FocalPointPicker({ item, onSaved }: { item: MediaItem; onSaved: (m: MediaItem) => void }) {
  const [point, setPoint] = useState({ x: item.focal_x ?? 0.5, y: item.focal_y ?? 0.5 })
  const changed = point.x !== (item.focal_x ?? 0.5) || point.y !== (item.focal_y ?? 0.5)
  const save = useMutation({
    mutationFn: () =>
      api
        .patch<{ data: MediaItem }>(`/admin/media/${item.id}`, { focal_x: point.x, focal_y: point.y })
        .then((r) => r.data),
    onSuccess: onSaved,
  })
  const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100
  const nudge = (dx: number, dy: number) => setPoint((p) => ({ x: round(p.x + dx), y: round(p.y + dy) }))

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-navy-800">Focus point</p>
      <button
        type="button"
        aria-label="Click to set the focus point. Arrow keys move it."
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          setPoint({ x: round((e.clientX - rect.left) / rect.width), y: round((e.clientY - rect.top) / rect.height) })
        }}
        onKeyDown={(e) => {
          const step = 0.05
          const moves: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }
          const m = moves[e.key]
          if (m) {
            e.preventDefault()
            nudge(m[0], m[1])
          }
        }}
        className="relative block w-full cursor-crosshair overflow-hidden rounded-lg bg-surface"
      >
        <img src={item.variants[1]?.url ?? item.url} alt="" className="block w-full" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-teal-600/60 shadow-[0_0_0_2px_rgba(0,0,0,0.4)]"
          style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
        />
      </button>
      <p className="text-xs text-muted">
        Click the most important part (for example a face). It stays in view when the image is cropped on the website.
      </p>
      {changed && (
        <Button variant="secondary" className="w-full" loading={save.isPending} onClick={() => save.mutate()}>
          Save focus point
        </Button>
      )}
      {save.isSuccess && !changed && <p className="text-xs font-medium text-success">Focus point saved.</p>}
    </div>
  )
}

const kb = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`)

/**
 * Media library grid with upload, search, alt text and safe delete.
 * Used as a full page and as a picker inside the content editor.
 */
export function MediaGrid({
  onPick,
  pickedId,
  imagesOnly = false,
}: {
  onPick?: (m: MediaItem) => void
  pickedId?: number | null
  imagesOnly?: boolean
}) {
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<MediaItem | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)

  const params = new URLSearchParams({ per_page: '60' })
  if (search) params.set('search', search)
  if (imagesOnly) params.set('type', 'image')

  const { data, isPending } = useQuery({
    queryKey: ['admin', 'media', params.toString()],
    queryFn: () => api.get<{ data: MediaItem[] }>(`/admin/media?${params}`).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const results: MediaItem[] = []
      for (const file of files) {
        const fd = new FormData()
        fd.append('file', file)
        results.push((await api.post<{ data: MediaItem }>('/admin/media', fd)).data)
      }
      return results
    },
    onSuccess: (items) => {
      setError(null)
      void qc.invalidateQueries({ queryKey: ['admin', 'media'] })
      if (items[0]) setSelected(items[0])
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Upload failed.'),
  })

  const saveAlt = useMutation({
    mutationFn: (m: { id: number; alt: string }) =>
      api.patch<{ data: MediaItem }>(`/admin/media/${m.id}`, { alt: { en: m.alt } }).then((r) => r.data),
    onSuccess: (m) => {
      setSelected(m)
      void qc.invalidateQueries({ queryKey: ['admin', 'media'] })
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/media/${id}`),
    onSuccess: () => {
      setSelected(null)
      setConfirm(false)
      void qc.invalidateQueries({ queryKey: ['admin', 'media'] })
    },
    onError: (e) => {
      setConfirm(false)
      setError(
        e instanceof ApiError && e.status === 409
          ? 'This file is still used on the website. Remove it from that content first.'
          : 'Could not delete the file.',
      )
    },
  })

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (files.length) upload.mutate(files)
    e.target.value = ''
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
      <div>
        <div className="mb-4 flex flex-wrap gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search files</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by file name"
              className="w-full rounded-lg border border-line py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none"
            />
          </label>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept={imagesOnly ? '.jpg,.jpeg,.png,.webp' : '.jpg,.jpeg,.png,.webp,.pdf'}
            onChange={onFiles}
            className="sr-only"
            aria-label="Upload files"
          />
          <Button onClick={() => fileRef.current?.click()} loading={upload.isPending}>
            <Upload className="size-4" aria-hidden="true" /> Upload
          </Button>
        </div>
        <p className="mb-3 text-xs text-muted">
          JPG, PNG, WebP{imagesOnly ? '' : ' or PDF'} up to 10 MB. Images are cleaned (location data removed) and
          resized automatically.
        </p>
        {error && (
          <div className="mb-3">
            <Alert>{error}</Alert>
          </div>
        )}
        {isPending && <p className="text-muted">Loading…</p>}
        {data && data.length === 0 && (
          <p className="rounded-xl border border-dashed border-line p-10 text-center text-muted">
            No files yet. Upload your first image.
          </p>
        )}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {data?.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setSelected(m)}
                aria-pressed={selected?.id === m.id}
                className={`group relative block aspect-square w-full overflow-hidden rounded-xl bg-surface ring-2 transition ${selected?.id === m.id || pickedId === m.id ? 'ring-teal-600' : 'ring-transparent hover:ring-line'}`}
              >
                {m.mime_type.startsWith('image/') ? (
                  <img
                    src={m.variants[0]?.url ?? m.url}
                    alt={m.alt.en ?? ''}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="grid size-full place-items-center text-muted">
                    <FileText className="size-10" aria-hidden="true" />
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-navy-950/70 px-2 py-1 text-left text-xs text-white">
                  {m.original_name}
                </span>
                {pickedId === m.id && (
                  <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-teal-600 text-white">
                    <Check className="size-4" aria-label="Selected" />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <aside aria-label="File details">
        {selected ? (
          <Card className="sticky top-20 space-y-4 p-4">
            {selected.mime_type.startsWith('image/') && (
              <FocalPointPicker
                key={selected.id}
                item={selected}
                onSaved={(m) => {
                  setSelected(m)
                  void qc.invalidateQueries({ queryKey: ['admin', 'media'] })
                }}
              />
            )}
            <div className="text-sm">
              <p className="font-semibold break-all text-navy-800">{selected.original_name}</p>
              <p className="text-muted">
                {kb(selected.size)}
                {selected.width ? ` · ${selected.width}×${selected.height}` : ''}
              </p>
            </div>
            {selected.mime_type.startsWith('image/') && (
              <form
                key={selected.id}
                onSubmit={(e) => {
                  e.preventDefault()
                  saveAlt.mutate({ id: selected.id, alt: String(new FormData(e.currentTarget).get('alt') ?? '') })
                }}
                className="space-y-2"
              >
                <label htmlFor="alt" className="block text-sm font-semibold text-navy-800">
                  Alt text
                </label>
                <input
                  id="alt"
                  name="alt"
                  defaultValue={selected.alt.en ?? ''}
                  maxLength={255}
                  placeholder="Describe the image for screen readers"
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                />
                <Button type="submit" variant="secondary" loading={saveAlt.isPending} className="w-full">
                  Save alt text
                </Button>
              </form>
            )}
            {onPick && (
              <Button className="w-full" onClick={() => onPick(selected)}>
                <Check className="size-4" aria-hidden="true" /> Use this file
              </Button>
            )}
            <Button variant="ghost" className="w-full text-danger" onClick={() => setConfirm(true)}>
              <Trash2 className="size-4" aria-hidden="true" /> Delete file
            </Button>
          </Card>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
            Select a file to see details.
          </p>
        )}
      </aside>

      <ConfirmDialog
        open={confirm && !!selected}
        title="Delete this file?"
        message="The file will be removed from the server. Files still used on the website cannot be deleted."
        loading={remove.isPending}
        onConfirm={() => selected && remove.mutate(selected.id)}
        onCancel={() => setConfirm(false)}
      />
    </div>
  )
}

export function MediaLibraryPage() {
  return (
    <>
      <PageTitle title="Media library" subtitle="Images and documents used on the website." />
      <MediaGrid />
    </>
  )
}

/** Modal picker used by the content editor. */
export function MediaPickerDialog({
  open,
  onClose,
  onPick,
  pickedId,
}: {
  open: boolean
  onClose: () => void
  onPick: (m: MediaItem) => void
  pickedId?: number | null
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/50 p-4 sm:p-8"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose an image"
        className="w-full max-w-6xl rounded-2xl bg-white p-5 shadow-lift"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-navy-800">Choose an image</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 place-items-center rounded-lg hover:bg-surface"
          >
            <X className="size-5" />
          </button>
        </div>
        <MediaGrid
          imagesOnly
          pickedId={pickedId}
          onPick={(m) => {
            onPick(m)
            onClose()
          }}
        />
      </div>
    </div>
  )
}
