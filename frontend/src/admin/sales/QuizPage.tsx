import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, PageTitle } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

interface Answer {
  label: string
  products: string[]
}
interface Question {
  question: string
  answers: Answer[]
}

/** Editor for the "Which product fits me?" quiz on /find-your-system. */
export function QuizPage() {
  const qc = useQueryClient()
  const { data: server, isPending } = useQuery({ queryKey: ['admin', 'quiz'], queryFn: () => api.get<{ data: Question[] }>('/admin/quiz').then((r) => r.data) })
  const { data: products = [] } = useQuery({
    queryKey: ['admin', 'content', 'products', 'slugs'],
    queryFn: () => api.get<{ data: { id: number; title: string; slug: string }[] }>('/admin/content/products?per_page=100').then((r) => r.data),
  })
  const [edits, setEdits] = useState<Question[] | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const questions = edits ?? server ?? []
  const set = (next: Question[]) => {
    setMessage(null)
    setEdits(next)
  }
  const patchQ = (qi: number, q: Partial<Question>) => set(questions.map((x, i) => (i === qi ? { ...x, ...q } : x)))
  const patchA = (qi: number, ai: number, a: Partial<Answer>) => patchQ(qi, { answers: questions[qi]!.answers.map((x, i) => (i === ai ? { ...x, ...a } : x)) })
  const moveQ = (from: number, to: number) => {
    const next = [...questions]
    const [q] = next.splice(from, 1)
    next.splice(to, 0, q!)
    set(next)
  }

  const save = useMutation({
    mutationFn: () => api.put<{ data: Question[] }>('/admin/quiz', { questions }).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(['admin', 'quiz'], d)
      setEdits(null)
      setMessage({ tone: 'success', text: 'Saved — the product finder is updated.' })
      void qc.invalidateQueries({ queryKey: ['settings'] })
    },
    onError: (e) => setMessage({ tone: 'error', text: e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : 'Could not save.' }),
  })

  return (
    <>
      <PageTitle
        title="Product finder"
        subtitle="Questions for the “Which system fits my business?” quiz. Each answer gives a point to the products you tick; the products with the most points are suggested."
        actions={
          <div className="flex items-center gap-3">
            <a href="/find-your-system" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">View quiz <ExternalLink className="size-3.5" aria-hidden="true" /></a>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!edits}>Save changes</Button>
          </div>
        }
      />
      <div className="mb-5" aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>
      {isPending && <p className="text-muted">Loading…</p>}
      <div className="space-y-5">
        {questions.map((q, qi) => (
          <Card key={qi} className="p-5">
            <div className="flex items-start gap-3">
              <span className="mt-2 grid size-7 shrink-0 place-items-center rounded-full bg-teal-600 text-sm font-bold text-white">{qi + 1}</span>
              <div className="min-w-0 flex-1 space-y-4">
                <label className="block text-sm font-semibold text-navy-800">Question
                  <input value={q.question} maxLength={150} onChange={(e) => patchQ(qi, { question: e.target.value })} className={`${inputCls} mt-1`} />
                </label>
                <div className="space-y-3">
                  {q.answers.map((a, ai) => (
                    <div key={ai} className="rounded-xl border border-line p-3">
                      <div className="flex gap-2">
                        <input aria-label={`Answer ${ai + 1}`} value={a.label} maxLength={100} placeholder="Answer" onChange={(e) => patchA(qi, ai, { label: e.target.value })} className={inputCls} />
                        <button type="button" disabled={q.answers.length <= 2} aria-label={`Remove answer ${ai + 1}`} onClick={() => patchQ(qi, { answers: q.answers.filter((_, i) => i !== ai) })} className="grid size-11 shrink-0 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-30"><Trash2 className="size-4" /></button>
                      </div>
                      <fieldset className="mt-2">
                        <legend className="sr-only">Products for this answer</legend>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                          {products.map((p) => (
                            <label key={p.slug} className="inline-flex items-center gap-1.5 text-sm text-navy-800">
                              <input type="checkbox" className="size-4 accent-teal-600" checked={a.products.includes(p.slug)} onChange={(e) => patchA(qi, ai, { products: e.target.checked ? [...a.products, p.slug] : a.products.filter((s) => s !== p.slug) })} />
                              {p.title}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  ))}
                  {q.answers.length < 6 && (
                    <button type="button" onClick={() => patchQ(qi, { answers: [...q.answers, { label: '', products: [] }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> Add answer</button>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" disabled={qi === 0} onClick={() => moveQ(qi, qi - 1)} aria-label={`Move question ${qi + 1} up`} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowUp className="size-4" /></button>
                <button type="button" disabled={qi === questions.length - 1} onClick={() => moveQ(qi, qi + 1)} aria-label={`Move question ${qi + 1} down`} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowDown className="size-4" /></button>
                <button type="button" onClick={() => set(questions.filter((_, i) => i !== qi))} aria-label={`Delete question ${qi + 1}`} className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
              </div>
            </div>
          </Card>
        ))}
        {questions.length < 8 && !isPending && (
          <Button variant="secondary" onClick={() => set([...questions, { question: '', answers: [{ label: '', products: [] }, { label: '', products: [] }] }])}>
            <Plus className="size-4" aria-hidden="true" /> Add question
          </Button>
        )}
      </div>
    </>
  )
}
