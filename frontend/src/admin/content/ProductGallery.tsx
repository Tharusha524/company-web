import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ImagePlus, Smartphone, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { MediaPickerDialog } from '../media/MediaLibrary'
import { Alert, Button, Card, CardHeader } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

interface Shot {
  media_id: number
  url: string
  caption: string | null
  width: number | null
  height: number | null
  original_name?: string
}

const portrait = (s: Shot) => !!s.width && !!s.height && s.height > s.width * 1.15

/**
 * Screenshots shown on the product page ("Explore"). Wide screenshots appear in the
 * browser-frame tour (the first one large at the top); tall ones appear as phone screens.
 * Saved separately from the rest of the product.
 */
export function ProductGalleryPanel({ productId }: { productId: number }) {
  const [saved, setSaved] = useState(false)
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'gallery', productId],
    queryFn: () => api.get<{ data: Shot[] }>(`/admin/products/${productId}/gallery`).then((r) => r.data),
  })

  return (
    <Card>
      <CardHeader
        title="Screenshots (product page)"
        subtitle="Shown on this product’s page. The first wide screenshot is shown large at the top. Tall images are shown as phone screens."
      />
      <div className="p-5">
        {isPending && <p className="text-muted">Loading…</p>}
        {isError && <Alert>Could not load the screenshots.</Alert>}
        {/* Remount the editor whenever the saved list changes, so it starts from the server copy. */}
        {saved && (
          <div className="mb-4">
            <Alert tone="success">Screenshots saved — the product page is updated.</Alert>
          </div>
        )}
        {data && (
          <GalleryEditor
            key={JSON.stringify(data)}
            productId={productId}
            initial={data}
            onChange={() => setSaved(false)}
            onSaved={() => setSaved(true)}
          />
        )}
      </div>
    </Card>
  )
}

function GalleryEditor({
  productId,
  initial,
  onChange,
  onSaved,
}: {
  productId: number
  initial: Shot[]
  onChange: () => void
  onSaved: () => void
}) {
  const qc = useQueryClient()
  const [items, setItems] = useState<Shot[]>(initial)
  /** Change the list (and hide the last "saved" message). */
  const update = (fn: (list: Shot[]) => Shot[]) => {
    onChange()
    setItems(fn)
  }
  const [picking, setPicking] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)
  const dirty =
    JSON.stringify(items.map((i) => [i.media_id, i.caption ?? ''])) !==
    JSON.stringify(initial.map((i) => [i.media_id, i.caption ?? '']))

  const save = useMutation({
    mutationFn: () =>
      api
        .put<{ data: Shot[] }>(`/admin/products/${productId}/gallery`, {
          items: items.map((i) => ({ media_id: i.media_id, caption: i.caption ?? '' })),
        })
        .then((r) => r.data),
    onSuccess: (data) => {
      onSaved()
      qc.setQueryData(['admin', 'gallery', productId], data)
      void qc.invalidateQueries({ queryKey: ['product'] })
      void qc.invalidateQueries({ queryKey: ['products'] })
    },
    onError: (e) =>
      setMessage({ tone: 'error', text: e instanceof ApiError ? e.message : 'Could not save the screenshots.' }),
  })

  const move = (from: number, to: number) =>
    update((list) => {
      const next = [...list]
      const [it] = next.splice(from, 1)
      next.splice(to, 0, it!)
      return next
    })

  return (
    <div className="space-y-4">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}

      {items.length === 0 && (
        <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
          No screenshots yet. Add images of the system to show it on the product page.
        </p>
      )}

      <ol className="space-y-3">
        {items.map((it, i) => (
          <li
            key={it.media_id}
            className="flex flex-wrap items-center gap-4 rounded-xl border border-line p-3 sm:flex-nowrap"
          >
            <span className="text-sm font-bold text-muted tabular-nums">{i + 1}</span>
            <img
              src={it.url}
              alt=""
              className={`shrink-0 rounded-lg bg-surface object-cover ring-1 ring-line ${portrait(it) ? 'h-24 w-12' : 'h-16 w-28'}`}
            />
            <div className="min-w-0 flex-1">
              <label
                htmlFor={`cap-${it.media_id}`}
                className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-navy-800"
              >
                Caption{' '}
                {portrait(it) && (
                  <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 font-medium text-muted">
                    <Smartphone className="size-3" aria-hidden="true" /> phone screen
                  </span>
                )}
              </label>
              <input
                id={`cap-${it.media_id}`}
                value={it.caption ?? ''}
                maxLength={191}
                placeholder="e.g. Daily sales report"
                onChange={(e) =>
                  update((list) =>
                    list.map((x) => (x.media_id === it.media_id ? { ...x, caption: e.target.value } : x)),
                  )
                }
                // Enter must not submit the product form around this panel.
                onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                className={inputCls}
              />
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => move(i, i - 1)}
                disabled={i === 0}
                aria-label={`Move screenshot ${i + 1} up`}
                className="grid size-9 place-items-center rounded-lg text-navy-800 hover:bg-surface disabled:opacity-30"
              >
                <ArrowUp className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => move(i, i + 1)}
                disabled={i === items.length - 1}
                aria-label={`Move screenshot ${i + 1} down`}
                className="grid size-9 place-items-center rounded-lg text-navy-800 hover:bg-surface disabled:opacity-30"
              >
                <ArrowDown className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => update((list) => list.filter((x) => x.media_id !== it.media_id))}
                aria-label={`Remove screenshot ${i + 1}`}
                className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/5"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => setPicking(true)} disabled={items.length >= 40}>
          <ImagePlus className="size-4" aria-hidden="true" /> Add screenshot
        </Button>
        <Button
          onClick={() => {
            setMessage(null)
            save.mutate()
          }}
          loading={save.isPending}
          disabled={!dirty}
        >
          Save screenshots
        </Button>
        {dirty && <span className="text-xs font-medium text-warning">Unsaved screenshot changes</span>}
      </div>

      <MediaPickerDialog
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(m) => {
          if (items.some((x) => x.media_id === m.id)) {
            setMessage({ tone: 'info', text: 'That image is already in the list.' })
            return
          }
          setMessage(null)
          update((list) => [
            ...list,
            {
              media_id: m.id,
              url: m.variants[0]?.url ?? m.url,
              caption: m.alt.en ?? '',
              width: m.width,
              height: m.height,
            },
          ])
        }}
      />
    </div>
  )
}
