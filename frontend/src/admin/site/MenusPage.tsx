import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, CornerDownRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, PageTitle, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

interface Item {
  label: string
  url: string
  open_in_new_tab: boolean
  is_visible: boolean
  children: Item[]
}
interface Menu {
  location: string
  name: string
  items: Item[]
}

const blank = (): Item => ({ label: '', url: '/', open_in_new_tab: false, is_visible: true, children: [] })

function ItemRow({ item, onChange, onRemove, onMove, nested, index, count }: { item: Item; onChange: (i: Item) => void; onRemove: () => void; onMove: (d: -1 | 1) => void; nested?: boolean; index: number; count: number }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${nested ? 'ml-8' : ''}`}>
      {nested && <CornerDownRight className="size-4 text-muted" aria-hidden="true" />}
      <input aria-label="Menu label" placeholder="Label" value={item.label} maxLength={60} onChange={(e) => onChange({ ...item, label: e.target.value })} className={`${inputCls} w-44 flex-none`} />
      <input aria-label="Menu link" placeholder="/products or https://…" value={item.url} onChange={(e) => onChange({ ...item, url: e.target.value })} className={`${inputCls} min-w-48 flex-1`} />
      <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={item.open_in_new_tab} onChange={(e) => onChange({ ...item, open_in_new_tab: e.target.checked })} className="accent-teal-600" /> New tab</label>
      <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={item.is_visible} onChange={(e) => onChange({ ...item, is_visible: e.target.checked })} className="accent-teal-600" /> Visible</label>
      <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowUp className="size-4" /></button>
      <button type="button" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowDown className="size-4" /></button>
      <button type="button" aria-label="Remove" onClick={onRemove} className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
    </div>
  )
}

const moveIn = <T,>(list: T[], i: number, d: -1 | 1): T[] => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}

export function MenusPage() {
  const qc = useQueryClient()
  const { data: menus = [], isPending } = useQuery({ queryKey: ['admin', 'menus'], queryFn: () => api.get<{ data: Menu[] }>('/admin/menus').then((r) => r.data) })
  const [location, setLocation] = useState('header')
  const [edits, setEdits] = useState<Record<string, Item[]>>({})
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const menu = menus.find((m) => m.location === location)
  const items = edits[location] ?? menu?.items ?? []
  const setItems = (next: Item[]) => setEdits((e) => ({ ...e, [location]: next }))

  const save = useMutation({
    mutationFn: () => api.put<{ data: Menu }>(`/admin/menus/${location}`, { items }).then((r) => r.data),
    onSuccess: () => {
      setEdits((e) => {
        const n = { ...e }
        delete n[location]
        return n
      })
      void qc.invalidateQueries({ queryKey: ['admin', 'menus'] })
      setMessage({ tone: 'success', text: 'Menu saved — the website is updated.' })
    },
    onError: (e) => setMessage({ tone: 'error', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not save.' }),
  })

  return (
    <>
      <PageTitle title="Menus" subtitle="Website navigation. Links must start with / (a page on this site) or https://." actions={<Button loading={save.isPending} disabled={!edits[location] || !menu} onClick={() => save.mutate()}>Save menu</Button>} />
      {menus.length > 0 && (
        <div className="mb-4">
          <Tabs label="Menu" value={location} onChange={(v) => { setLocation(v); setMessage(null) }} items={menus.map((m) => ({ value: m.location, label: m.name }))} />
        </div>
      )}
      {message && <div className="mb-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
      {/* Editing starts only after the saved menu has loaded — otherwise a save could replace it with a partial list. */}
      {(isPending || !menu) ? (
        <Card className="p-5"><p className="text-muted">{isPending ? 'Loading…' : 'This menu could not be loaded.'}</p></Card>
      ) : (
      <Card className="space-y-4 p-5">
        {items.map((item, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-surface/60 p-3">
            <ItemRow item={item} index={i} count={items.length} onChange={(v) => setItems(items.map((x, j) => (j === i ? v : x)))} onRemove={() => setItems(items.filter((_, j) => j !== i))} onMove={(d) => setItems(moveIn(items, i, d))} />
            {item.children.map((child, c) => (
              <ItemRow
                key={c}
                nested
                item={child}
                index={c}
                count={item.children.length}
                onChange={(v) => setItems(items.map((x, j) => (j === i ? { ...x, children: x.children.map((y, k) => (k === c ? v : y)) } : x)))}
                onRemove={() => setItems(items.map((x, j) => (j === i ? { ...x, children: x.children.filter((_, k) => k !== c) } : x)))}
                onMove={(d) => setItems(items.map((x, j) => (j === i ? { ...x, children: moveIn(x.children, c, d) } : x)))}
              />
            ))}
            {location === 'header' && (
              <button type="button" onClick={() => setItems(items.map((x, j) => (j === i ? { ...x, children: [...x.children, blank()] } : x)))} className="ml-8 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline">
                <Plus className="size-3.5" aria-hidden="true" /> Add sub-item
              </button>
            )}
          </div>
        ))}
        <Button variant="secondary" onClick={() => setItems([...items, blank()])}><Plus className="size-4" aria-hidden="true" /> Add menu item</Button>
      </Card>
      )}
    </>
  )
}
