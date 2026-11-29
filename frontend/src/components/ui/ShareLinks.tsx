import { Check, Link2 } from 'lucide-react'
import { useState } from 'react'

/** Share buttons using plain share URLs — no third-party scripts or trackers. */
export function ShareLinks({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== 'undefined' ? window.location.href : ''
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)

  const links = [
    { label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'X', href: `https://x.com/intent/post?url=${u}&text=${t}` },
    { label: 'WhatsApp', href: `https://wa.me/?text=${t}%20${u}` },
  ]

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold text-white">Share:</span>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/10 px-3.5 py-1.5 text-sm text-white transition hover:border-teal-600 hover:text-teal-300">
          {l.label}
        </a>
      ))}
      <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-1.5 text-sm text-white transition hover:border-teal-600 hover:text-teal-300">
        {copied ? <Check className="size-4 text-teal-400" /> : <Link2 className="size-4" />} {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  )
}
