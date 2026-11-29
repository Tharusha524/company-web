/**
 * Renders CMS rich text. The HTML is sanitized on the SERVER with an allowlist
 * (HTMLPurifier) when an admin saves it, so no scripts or event handlers can reach here.
 */
export function RichText({ html }: { html: string }) {
  return (
    <div
      className={`prose prose-lg max-w-none prose-headings:font-display prose-headings:text-white prose-a:text-teal-300 prose-a:underline-offset-4 prose-img:rounded-2xl prose-invert prose-p:text-white/70 prose-li:text-white/70`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
