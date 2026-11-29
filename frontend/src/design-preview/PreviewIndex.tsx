import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'

const concepts = [
  {
    to: '/design-preview/a',
    name: 'A — Clarity',
    text: 'Light, clean, international corporate. Product dashboard in the hero, white cards, one dark section.',
    swatch: 'bg-linear-to-br from-white to-teal-100 border border-line',
  },
  {
    to: '/design-preview/b',
    name: 'B — Orbit',
    text: 'Dark, futuristic hero built around the orbit rings from the DIO logo. Featured BizOS card, bold contrast.',
    swatch: 'bg-linear-to-br from-navy-950 to-navy-800',
  },
]

export function PreviewIndex() {
  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-6 py-20">
      <img src="/brand/dio-logo.webp" alt="DIO Solutions" width={96} height={65} className="h-14 w-auto" />
      <h1 className="mt-8 font-display text-3xl font-bold text-navy-800">Homepage design concepts</h1>
      <p className="mt-3 text-muted">Open each concept, check it on desktop and phone, and choose one. Text is draft for approval.</p>
      <ul className="mt-10 grid gap-5 sm:grid-cols-2">
        {concepts.map((c) => (
          <li key={c.to}>
            <Link to={c.to} className="group block h-full rounded-xl border border-line bg-white p-5 shadow-card transition hover:-translate-y-1 hover:shadow-lift">
              <div className={`h-32 rounded-lg ${c.swatch}`} />
              <h2 className="mt-5 font-semibold text-navy-800">{c.name}</h2>
              <p className="mt-2 text-sm text-muted">{c.text}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
                Open concept <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
