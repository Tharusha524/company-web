import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCcw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useBlocker } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { TEXTS, textGroups, type TextKey } from '@/lib/siteTexts'
import { Alert, Button, Card, CardHeader, ConfirmDialog, PageTitle, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

type Texts = Partial<Record<TextKey, string>>

/**
 * All website wording that is not part of a product, service, page or setting
 * (page headings, intros, bottom bands, footer, messages). Empty = built-in default.
 */
export function SiteTextsPage() {
  const qc = useQueryClient()
  const [locale, setLocale] = useState<'en' | 'si' | 'ta'>('en')
  const {
    data: server,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['admin', 'site-texts', locale],
    queryFn: () => api.get<{ data: Texts }>(`/admin/site-texts?locale=${locale}`).then((r) => r.data),
  })
  // English wording (admin's version or the built-in default) shown as the hint for Sinhala/Tamil.
  const { data: english } = useQuery({
    queryKey: ['admin', 'site-texts', 'en'],
    queryFn: () => api.get<{ data: Texts }>('/admin/site-texts?locale=en').then((r) => r.data),
    enabled: locale !== 'en',
  })
  const source = (k: TextKey) => (locale === 'en' ? TEXTS[k].default : (english?.[k] ?? TEXTS[k].default))
  const [edits, setEdits] = useState<Texts>({})
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const value = (k: TextKey) => (k in edits ? edits[k] : server?.[k]) ?? ''
  const dirty = Object.keys(edits).length > 0

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return textGroups()
      .map(({ group, keys }) => ({
        group,
        keys: q
          ? keys.filter((k) =>
              `${group} ${TEXTS[k].label} ${TEXTS[k].default} ${server?.[k] ?? ''}`.toLowerCase().includes(q),
            )
          : keys,
      }))
      .filter((g) => g.keys.length > 0)
  }, [filter, server])

  const save = useMutation({
    mutationFn: () => {
      const texts: Record<string, string> = {}
      for (const k of Object.keys(TEXTS) as TextKey[]) {
        const v = value(k).trim()
        if (v !== '' && v !== source(k)) texts[k] = v
      }
      return api.put<{ data: Texts }>('/admin/site-texts', { texts, locale }).then((r) => r.data)
    },
    onSuccess: (data) => {
      qc.setQueryData(['admin', 'site-texts', locale], data)
      setEdits({})
      setMessage({ tone: 'success', text: 'Saved — the website is updated.' })
      void qc.invalidateQueries({ queryKey: ['settings'] })
    },
    onError: (e) =>
      setMessage({
        tone: 'error',
        text: e instanceof ApiError ? e.message : 'Could not save. Check your connection and try again.',
      }),
  })

  // Warn before leaving with unsaved changes.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !save.isPending && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [dirty])

  const set = (k: TextKey, v: string) => {
    setMessage(null)
    setEdits((e) => ({ ...e, [k]: v }))
  }

  return (
    <>
      <PageTitle
        title="Website texts"
        subtitle="Headings, intros, buttons and messages used across the website. Leave a box empty to use the default wording shown in grey."
        actions={
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!server || !dirty}>
            Save changes
          </Button>
        }
      />

      <div className="mb-5 space-y-3" aria-live="polite">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        {dirty && !message && <Alert tone="info">You have unsaved changes.</Alert>}
        {isError && <Alert>Could not load the texts. Refresh the page to try again.</Alert>}
        <Alert tone="info">
          Product, service and page content (including the home page) is edited in Content and Pages. Where a text
          contains <code>{'{name}'}</code>, it is replaced with the product, service or industry name.
        </Alert>
      </div>

      <div className="mb-4">
        <Tabs
          label="Language"
          value={locale}
          onChange={(v) => {
            if (dirty && !window.confirm('Discard unsaved changes?')) return
            setEdits({})
            setMessage(null)
            setLocale(v)
          }}
          items={[{ value: 'en', label: 'English' }, { value: 'si', label: 'සිංහල Sinhala' }, { value: 'ta', label: 'தமிழ் Tamil' }]}
        />
        {locale !== 'en' && <p className="mt-2 text-sm text-muted">The grey text in each box is the English wording. Leave a box empty to show English.</p>}
      </div>

      <label className="relative mb-6 block max-w-md">
        <span className="sr-only">Find a text</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Find a text, e.g. “footer” or “demo”"
          className={`${inputCls} pl-9`}
        />
      </label>

      {isPending && <p className="text-muted">Loading…</p>}

      {server && (
        <div className="space-y-6">
          {groups.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">
              No texts match “{filter}”.
            </p>
          )}
          {groups.map(({ group, keys }) => (
            <Card key={group}>
              <CardHeader title={group} />
              <div className="grid gap-5 p-5 md:grid-cols-2">
                {keys.map((k) => {
                  const def = TEXTS[k]
                  const id = `text-${k.replace(/\./g, '-')}`
                  const v = value(k)
                  const custom = v.trim() !== '' && v.trim() !== source(k)
                  const props = {
                    id,
                    value: v,
                    lang: locale,
                    placeholder: source(k),
                    maxLength: 1000,
                    onChange: (e: { target: { value: string } }) => set(k, e.target.value),
                    className: inputCls,
                  }
                  return (
                    <div key={k} className={def.long ? 'md:col-span-2' : ''}>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label htmlFor={id} className="text-sm font-semibold text-navy-800">
                          {def.label}
                        </label>
                        {custom && (
                          <button
                            type="button"
                            onClick={() => set(k, '')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" /> Use default
                          </button>
                        )}
                      </div>
                      {def.long ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
                    </div>
                  )
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        message="You have unsaved changes. They will be lost."
        confirmLabel="Leave page"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </>
  )
}
