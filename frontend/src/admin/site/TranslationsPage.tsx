import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Languages, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, CardHeader, ConfirmDialog, PageTitle, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'
import { aiError, useAiAssist, useAiConfigured } from '../ai/useAi'

interface Entry {
  key: string
  group: string
  label: string
  en: string
  value: string
  kind: 'text' | 'long' | 'html'
}
type Locale = 'si' | 'ta'

const AREAS = [
  { value: 'products', label: 'Products' },
  { value: 'services', label: 'Services' },
  { value: 'industries', label: 'Industries' },
  { value: 'pages', label: 'Pages' },
  { value: 'menus', label: 'Menus' },
  { value: 'lists', label: 'Prices, team & more' },
  { value: 'settings', label: 'Company & quiz' },
  { value: 'projects', label: 'Projects' },
  { value: 'posts', label: 'Insights' },
  { value: 'jobs', label: 'Jobs' },
] as const
type Area = (typeof AREAS)[number]['value']

/**
 * Sinhala and Tamil, side by side with English. Anything left empty shows in English on the
 * website. Headings and buttons of the website itself are translated in Website texts.
 */
export function TranslationsPage() {
  const qc = useQueryClient()
  const [locale, setLocale] = useState<Locale>('si')
  const [area, setArea] = useState<Area>('products')
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState('')
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const dirty = Object.keys(edits).length > 0

  const { data, isPending } = useQuery({
    queryKey: ['admin', 'translations', area, locale],
    queryFn: () => api.get<{ data: Entry[]; meta: { done: number; total: number } }>(`/admin/translations?area=${area}&locale=${locale}`),
  })

  const save = useMutation({
    mutationFn: () => api.put<{ data: { saved: number } }>('/admin/translations', { locale, values: edits }),
    onSuccess: (r) => {
      setEdits({})
      setMessage({ tone: 'success', text: `Saved ${r.data.saved} translation${r.data.saved === 1 ? '' : 's'} — the website is updated.` })
      void qc.invalidateQueries({ queryKey: ['admin', 'translations'] })
    },
    onError: (e) => setMessage({ tone: 'error', text: e instanceof ApiError ? e.message : 'Could not save.' }),
  })

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => dirty && e.preventDefault()
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [dirty])

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const map = new Map<string, Entry[]>()
    for (const e of data?.data ?? []) {
      const value = edits[e.key] ?? e.value
      if (onlyMissing && value.trim() !== '') continue
      if (q && !`${e.group} ${e.label} ${e.en} ${value}`.toLowerCase().includes(q)) continue
      map.set(e.group, [...(map.get(e.group) ?? []), e])
    }
    return [...map]
  }, [data, edits, filter, onlyMissing])

  // Switching language or area with unsaved work would lose it: ask first.
  const [pending, setPending] = useState<(() => void) | null>(null)
  const guard = (fn: () => void) => (dirty ? setPending(() => fn) : fn())

  // AI translation (only when the server has an API key). Results go into the boxes; nothing is saved until “Save”.
  const aiOn = useAiConfigured()
  const assist = useAiAssist()
  const [aiBusy, setAiBusy] = useState<string | null>(null)
  const aiTranslate = async (entries: Entry[]) => {
    setMessage(null)
    for (const e of entries) {
      setAiBusy(e.key)
      try {
        const text = await assist.mutateAsync({ action: locale === 'si' ? 'translate_si' : 'translate_ta', text: e.en, html: e.kind === 'html' })
        setEdits((x) => ({ ...x, [e.key]: text }))
      } catch (err) {
        setMessage({ tone: 'error', text: aiError(err) })
        break
      }
    }
    setAiBusy(null)
  }
  const missing = (data?.data ?? []).filter((e) => (edits[e.key] ?? e.value).trim() === '')

  const done = data?.meta.done ?? 0
  const total = data?.meta.total ?? 0
  const lang = locale === 'si' ? 'Sinhala' : 'Tamil'

  return (
    <>
      <PageTitle
        title="Translations"
        subtitle="Sinhala and Tamil versions of the website. Leave a box empty to show the English text."
        actions={<Button onClick={() => { setMessage(null); save.mutate() }} loading={save.isPending} disabled={!dirty}>Save translations</Button>}
      />
      <div className="mb-5 space-y-3" aria-live="polite">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <Alert tone="info">
          Visitors see the language button only after you switch the language on in{' '}
          <Link to="/admin/settings" className="font-semibold underline">Settings → Website features</Link>. Headings, buttons and messages are translated in{' '}
          <Link to="/admin/texts" className="font-semibold underline">Website texts</Link>.
        </Alert>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Tabs label="Language" value={locale} onChange={(v) => guard(() => { setEdits({}); setLocale(v) })} items={[{ value: 'si', label: 'සිංහල Sinhala' }, { value: 'ta', label: 'தமிழ் Tamil' }]} />
        {total > 0 && (
          <div className="min-w-48 flex-1">
            <div className="mb-1 flex justify-between text-xs font-semibold text-muted"><span>{lang}: {done} of {total} translated</span><span>{Math.round((done / total) * 100)}%</span></div>
            <div className="h-2 rounded-full bg-surface" aria-hidden="true"><div className="h-2 rounded-full bg-teal-600 transition-all" style={{ width: `${(done / total) * 100}%` }} /></div>
          </div>
        )}
      </div>
      <div className="mb-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Section">
        {AREAS.map((a) => (
          <button key={a.value} type="button" role="tab" aria-selected={area === a.value} onClick={() => guard(() => { setEdits({}); setArea(a.value) })} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${area === a.value ? 'bg-navy-800 text-white' : 'bg-white text-navy-800 ring-1 ring-line hover:bg-surface'}`}>
            {a.label}
          </button>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <label className="relative w-full max-w-sm">
          <span className="sr-only">Find</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a text" className={`${inputCls} pl-9`} />
        </label>
        {aiOn && missing.length > 0 && (
          <Button variant="secondary" disabled={aiBusy !== null} onClick={() => void aiTranslate(missing.slice(0, 40))}>
            {aiBusy ? 'Translating…' : `✨ AI translate the ${Math.min(40, missing.length)} empty boxes`}
          </Button>
        )}
        <label className="inline-flex items-center gap-2 text-sm font-medium text-navy-800">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="size-4 accent-teal-600" /> Only show untranslated
        </label>
      </div>

      {isPending && <p className="text-muted">Loading…</p>}
      {data && groups.length === 0 && (
        <Card className="p-10 text-center text-muted">
          <Languages className="mx-auto mb-3 size-8 text-teal-600" aria-hidden="true" />
          {total === 0 ? 'Nothing to translate here yet.' : 'Everything here is translated.'}
        </Card>
      )}
      <div className="space-y-6">
        {groups.map(([group, entries]) => (
          <Card key={group}>
            <CardHeader title={group} />
            <div className="divide-y divide-line">
              {entries.map((e) => {
                const value = edits[e.key] ?? e.value
                const id = `tr-${e.key.replace(/[^a-z0-9]/gi, '-')}`
                const set = (v: string) => setEdits((x) => ({ ...x, [e.key]: v }))
                return (
                  <div key={e.key} className="grid gap-3 p-5 md:grid-cols-2">
                    <div>
                      <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{e.label} · English</p>
                      <p className={`text-sm text-navy-800 ${e.kind === 'html' ? 'max-h-40 overflow-auto rounded-lg bg-surface p-2 font-mono text-xs' : 'whitespace-pre-line'}`}>{e.en}</p>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label htmlFor={id} className="block text-xs font-semibold tracking-wide text-teal-700 uppercase">{lang}</label>
                        {aiOn && (
                          <button type="button" disabled={aiBusy !== null} onClick={() => void aiTranslate([e])} className="text-xs font-semibold text-violet-700 hover:underline disabled:opacity-40">
                            {aiBusy === e.key ? 'Translating…' : '✨ AI translate'}
                          </button>
                        )}
                      </div>
                      {e.kind === 'text' ? (
                        <input id={id} lang={locale} value={value} onChange={(ev) => set(ev.target.value)} className={inputCls} />
                      ) : (
                        <textarea id={id} lang={locale} rows={e.kind === 'html' ? 8 : 3} value={value} onChange={(ev) => set(ev.target.value)} className={`${inputCls} ${e.kind === 'html' ? 'font-mono text-xs' : ''}`} />
                      )}
                      {e.kind === 'html' && <p className="mt-1 text-xs text-muted">Keep the &lt;p&gt;, &lt;strong&gt; and other tags; translate only the words between them.</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        ))}
      </div>
      <ConfirmDialog
        open={blocker.state === 'blocked' || pending !== null}
        title="Leave without saving?"
        message="You have unsaved translations. They will be lost."
        confirmLabel="Discard"
        onConfirm={() => {
          if (pending) {
            pending()
            setPending(null)
          } else blocker.proceed?.()
        }}
        onCancel={() => {
          setPending(null)
          blocker.reset?.()
        }}
      />
    </>
  )
}
