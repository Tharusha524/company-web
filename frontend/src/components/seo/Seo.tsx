import { useEffect } from 'react'
import type { Seo as SeoData } from '@/types/content'

const SITE = 'DIO Solutions'

/**
 * Client-side page metadata. In production Laravel also injects these tags into
 * the HTML before it reaches the browser, so search engines and social previews
 * get them without running JavaScript. React 19 hoists <meta>/<link> into <head>.
 */
export function Seo({
  title,
  description,
  canonical,
  noindex = false,
  image,
}: {
  title: string
  description?: string | null
  canonical?: string | null
  noindex?: boolean
  image?: string | null
}) {
  const fullTitle = title.includes(SITE) ? title : `${title} — ${SITE}`

  useEffect(() => {
    document.title = fullTitle
  }, [fullTitle])

  return (
    <>
      {description && <meta name="description" content={description} />}
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:site_name" content={SITE} />
      <meta property="og:type" content="website" />
      {image && <meta property="og:image" content={image} />}
      <meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />
      {canonical && <link rel="canonical" href={canonical} />}
      {noindex && <meta name="robots" content="noindex, nofollow" />}
    </>
  )
}

/** Convenience wrapper for API seo blocks. */
export function SeoFromApi({ seo }: { seo: SeoData }) {
  return <Seo title={seo.title} description={seo.description} canonical={seo.canonical_url} noindex={seo.noindex} image={seo.og_image?.url} />
}
