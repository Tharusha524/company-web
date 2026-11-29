/** Plain text from the CMS, keeping the author's paragraphs and line breaks. Never renders HTML. */
export function TextBlock({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  if (!text) return null
  return (
    <div className={`space-y-4 text-lg leading-relaxed text-white/60 ${className}`}>
      {text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
    </div>
  )
}
