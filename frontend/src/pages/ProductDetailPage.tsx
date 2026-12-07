import { CheckCircle2, ExternalLink, FileText, Maximize2, PlayCircle } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { Aurora } from '@/components/brand/Aurora'
import { Lightbox, Screenshot } from '@/components/brand/DeviceFrames'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { isPortrait } from '@/lib/media'
import { IndustryCard, ProductCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { BrochureButton, ProductPrices, ProductVideo } from '@/features/products/ProductExtras'
import { embedUrl } from '@/lib/sales'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { GlowCard } from '@/components/motion/GlowCard'
import { ImageReveal } from '@/components/motion/ImageReveal'
import { Reveal } from '@/components/motion/Reveal'
import { TiltCard } from '@/components/motion/TiltCard'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { FaqAccordion } from '@/components/ui/Accordion'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { RichText } from '@/components/ui/RichText'
import { ProcessTimeline } from '@/features/home/HomeSections'
import { ApiError } from '@/lib/api'
import { useProduct, useDemoHref, useProducts, useServices } from '@/lib/queries'
import type { GalleryImage } from '@/types/content'
import { NotFoundPage } from './NotFoundPage'
import { useText } from '@/lib/siteTexts'

function DetailSkeleton() {
  return (
    <>
      <div className="-mt-20 h-[34rem] bg-navy-950 pt-20" />
      <div className="mx-auto grid max-w-(--container-content) gap-5 px-6 py-20 md:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </>
  )
}

/** Big framed screenshot under the hero that rises and flattens as you scroll. */
function HeroShowcase({ image, url, onOpen }: { image: GalleryImage; url: string; onOpen: () => void }) {
  const large = useMediaQuery('(min-width: 1024px)')
  const reduce = useReducedMotion()
  const shot = (
    <button
      type="button"
      onClick={onOpen}
      aria-label="View screenshot full size"
      className="group relative block w-full text-left"
    >
      <Screenshot media={image} url={url} sizes="(min-width: 1024px) 64rem, 100vw" priority />
      <span className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-navy-950/80 px-3 py-1.5 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
        <Maximize2 className="size-3.5" aria-hidden="true" /> View full size
      </span>
    </button>
  )
  return large && !reduce ? <ScrollZoomShot>{shot}</ScrollZoomShot> : <TiltInShot reduce={!!reduce}>{shot}</TiltInShot>
}

/** Phones/tablets: the screenshot tilts flat as it scrolls into view. */
function TiltInShot({ reduce, children }: { reduce: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const rotateX = useTransform(scrollYProgress, [0, 1], [18, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [0.9, 1])
  const y = useTransform(scrollYProgress, [0, 1], [60, 0])
  return (
    <div ref={ref} className="relative mx-auto -mt-10 max-w-5xl px-6" style={{ perspective: 1400 }}>
      <div
        aria-hidden="true"
        className="absolute inset-x-10 -top-10 bottom-0 -z-10 rounded-[3rem] glow text-teal-500/20"
      />
      <motion.div className="will-change-transform" style={reduce ? undefined : { rotateX, scale, y }}>{children}</motion.div>
    </div>
  )
}

/**
 * Large screens: scroll zoom. The screenshot rises flat out of a 3D tilt, then stays pinned
 * and zooms toward you while the page scrolls, before letting go.
 */
function ScrollZoomShot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const rotateX = useTransform(scrollYProgress, [0, 0.45], [22, 0])
  const scale = useTransform(scrollYProgress, [0, 0.45, 1], [0.78, 1, 1.16])
  const glow = useTransform(scrollYProgress, [0.3, 1], [0.35, 1])
  return (
    <div ref={ref} className="relative -mt-10 h-[150vh]">
      <div className="sticky top-0 flex h-dvh items-start justify-center px-6 pt-24" style={{ perspective: 1400 }}>
        <motion.div
          aria-hidden="true"
          style={{ opacity: glow }}
          className="will-change-transform absolute inset-x-[15%] top-20 -z-10 h-[60vh] rounded-[3rem] glow text-teal-500/25"
        />
        <motion.div style={{ rotateX, scale, transformOrigin: '50% 0%' }} className="will-change-transform w-full max-w-5xl">
          {children}
        </motion.div>
      </div>
    </div>
  )
}

/** "Inside the system" — alternating screenshot + caption rows that wipe into view. */
function ScreensTour({
  name,
  images,
  onOpen,
}: {
  name: string
  images: GalleryImage[]
  onOpen: (img: GalleryImage) => void
}) {
  const t = useText()
  const desktop = images.filter((img) => !isPortrait(img))
  const phones = images.filter((img) => isPortrait(img))
  const urlName = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const large = useMediaQuery('(min-width: 1024px)')
  const reduce = useReducedMotion()
  const wide = large && !reduce

  return (
    <section className="relative overflow-x-clip py-28">
      <Aurora variant="mixed" />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={t('product.tour.eyebrow')} title={t('product.tour.title', { name })} center />
      </div>

      {wide && desktop.length >= 2 ? (
        <HorizontalTour images={desktop} urlName={urlName} onOpen={onOpen} />
      ) : (
        <div className="relative mx-auto max-w-(--container-content) px-6">
          <div className="mt-20 space-y-28">
            {desktop.map((img, n) => {
              const flip = n % 2 === 1
              return (
                <div
                  key={img.url}
                  className={`grid items-center gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-16 ${flip ? 'lg:[&>*:first-child]:order-2' : ''}`}
                >
                  <ImageReveal from={flip ? 'right' : 'left'}>
                    <TiltCard max={4}>
                      <button
                        type="button"
                        onClick={() => onOpen(img)}
                        aria-label={`View “${img.image_caption ?? img.alt}” full size`}
                        className="group relative block w-full text-left"
                      >
                        <Screenshot media={img} url={`dio.lk/${urlName}`} sizes="(min-width: 1024px) 45rem, 100vw" />
                        <span className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-navy-950/80 px-3 py-1.5 text-xs font-semibold opacity-0 transition group-hover:opacity-100">
                          <Maximize2 className="size-3.5" aria-hidden="true" /> Full size
                        </span>
                      </button>
                    </TiltCard>
                  </ImageReveal>
                  <Reveal delay={0.15} className="relative">
                    <p
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-16 -left-2 font-display text-[7rem] leading-none font-extrabold text-white/[0.04] select-none"
                    >
                      {String(n + 1).padStart(2, '0')}
                    </p>
                    <p className="relative text-sm font-semibold tracking-widest text-teal-400 uppercase">
                      Screen {n + 1}
                    </p>
                    <h3 className="relative mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                      {img.image_caption ?? img.alt}
                    </h3>
                    <div className="mt-5 h-px w-16 bg-linear-to-r from-teal-400 to-transparent" />
                  </Reveal>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="relative mx-auto max-w-(--container-content) px-6">
        {phones.length > 0 && (
          <div className="mt-28">
            <Reveal className="text-center">
              <p className="text-sm font-semibold tracking-widest text-teal-400 uppercase">
                {t('product.mobile.eyebrow')}
              </p>
              <h3 className="mt-3 font-display text-3xl font-bold text-white">{t('product.mobile.title')}</h3>
            </Reveal>
            <div className="mt-14 grid grid-cols-2 gap-6 md:grid-cols-4">
              {phones.map((img, n) => (
                <motion.button
                  key={img.url}
                  type="button"
                  onClick={() => onOpen(img)}
                  aria-label={`View “${img.image_caption ?? img.alt}” full size`}
                  initial={{ opacity: 0, y: 60 }}
                  whileInView={{ opacity: 1, y: n % 2 ? 30 : 0 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.8, delay: n * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: (n % 2 ? 30 : 0) - 10 }}
                  className="text-left"
                >
                  <Screenshot media={img} />
                  {img.image_caption && (
                    <span className="mt-4 block text-center text-sm text-white/60">{img.image_caption}</span>
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

/**
 * Horizontal scrolling tour: the section pins and the screenshots slide sideways as you
 * scroll down, with a progress bar. Large screens without reduced motion only.
 */
function HorizontalTour({
  images,
  urlName,
  onOpen,
}: {
  images: GalleryImage[]
  urlName: string
  onOpen: (img: GalleryImage) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [distance, setDistance] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const x = useTransform(scrollYProgress, (v) => -v * distance)
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })

  useEffect(() => {
    const el = track.current
    if (!el) return
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <div ref={ref} className="relative mt-10" style={{ height: `calc(${distance}px + 100dvh)` }}>
      <div className="sticky top-0 flex h-dvh flex-col justify-center overflow-hidden">
        <motion.div
          ref={track}
          style={{ x }}
          className="will-change-transform flex w-max items-start gap-10 pr-[12vw] pl-[max(1.5rem,calc((100vw-var(--container-content))/2+1.5rem))]"
        >
          {images.map((img, n) => (
            <figure key={img.url} className="group w-[min(60vw,54rem)] shrink-0">
              <button
                type="button"
                onClick={() => onOpen(img)}
                aria-label={`View “${img.image_caption ?? img.alt}” full size`}
                className="relative block w-full text-left transition duration-500 group-hover:-translate-y-1.5"
              >
                <Screenshot media={img} url={`dio.lk/${urlName}`} sizes="60vw" />
                <span className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-navy-950/80 px-3 py-1.5 text-xs font-semibold opacity-0 transition group-hover:opacity-100">
                  <Maximize2 className="size-3.5" aria-hidden="true" /> Full size
                </span>
              </button>
              <figcaption className="mt-6 flex items-baseline gap-4">
                <span className="font-display text-sm font-bold tracking-widest text-teal-400">
                  {String(n + 1).padStart(2, '0')}
                </span>
                <span className="font-display text-xl font-bold text-white">{img.image_caption ?? img.alt}</span>
              </figcaption>
            </figure>
          ))}
        </motion.div>
        <div
          className="mx-auto mt-10 flex w-full max-w-(--container-content) items-center gap-4 px-6"
          aria-hidden="true"
        >
          <span className="text-xs tracking-widest text-white/40 uppercase">Scroll</span>
          <div className="h-px flex-1 bg-white/10">
            <motion.div
              style={{ scaleX: bar }}
              className="will-change-transform h-px origin-left bg-linear-to-r from-teal-300 to-teal-600 shadow-[0_0_12px_rgba(79,192,191,0.9)]"
            />
          </div>
          <span className="text-xs tracking-widest text-white/40 uppercase">{images.length} screens</span>
        </div>
      </div>
    </div>
  )
}

function Block({ children }: { children: ReactNode }) {
  return <section className="relative py-24">{children}</section>
}

export function ProductDetailPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data: product, isPending, error, refetch } = useProduct(slug)
  const { data: allServices = [] } = useServices()
  const { data: allProducts = [] } = useProducts()
  const [lightbox, setLightbox] = useState<number | null>(null)
  const demoHref = useDemoHref(slug)

  if (isPending) return <DetailSkeleton />
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !product) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const deliveryServices = product.services.length > 0 ? product.services : allServices
  const gallery = product.gallery
  const heroIndex = gallery.findIndex((g) => !isPortrait(g))
  const hero = heroIndex >= 0 ? gallery[heroIndex] : undefined
  const tour = gallery.filter((_, i) => i !== heroIndex)
  const related = allProducts.filter((p) => p.slug !== product.slug).slice(0, 3)
  const open = (img: GalleryImage) => setLightbox(gallery.indexOf(img))

  return (
    <>
      <SeoFromApi seo={product.seo} />
      <PageHero
        crumbs={[{ label: 'Products', to: '/products' }, { label: product.name }]}
        eyebrow={
          <HeroBadge>
            <DynamicIcon icon={product.icon} className="size-4" /> {product.category?.name ?? t('product.hero.badge')}
          </HeroBadge>
        }
        title={product.name}
        text={product.tagline ?? product.summary}
      >
        <ButtonLink to={demoHref} arrow magnetic>
          {t('product.hero.primary')}
        </ButtonLink>
        <ButtonLink to="/contact" variant="outline-dark">
          {t('product.hero.secondary')}
        </ButtonLink>
      </PageHero>

      {hero && (
        <HeroShowcase image={hero} url={`dio.lk/products/${product.slug}`} onOpen={() => setLightbox(heroIndex)} />
      )}

      {(product.body || (product.tagline && product.summary)) && (
        <Block>
          <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.4fr]">
            <SectionIntro
              eyebrow={t('product.overview.eyebrow')}
              title={t('product.overview.title', { name: product.name })}
            />
            <Reveal>
              {product.body ? (
                <RichText html={product.body} />
              ) : (
                <p className="text-lg leading-relaxed text-white/70">{product.summary}</p>
              )}
            </Reveal>
          </div>
        </Block>
      )}

      {tour.length > 0 && <ScreensTour name={product.name} images={tour} onOpen={open} />}

      {product.features.length > 0 && (
        <Block>
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('product.features.eyebrow')} title={t('product.features.title')} center />
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {product.features.map((f, i) => (
                <Reveal key={f.title} delay={(i % 3) * 0.08}>
                  <GlowCard className="group h-full p-7">
                    <span className="grid size-11 place-items-center rounded-xl bg-teal-500/15 text-teal-300 transition group-hover:bg-teal-500 group-hover:text-white">
                      <DynamicIcon icon={f.icon} className="size-5" />
                    </span>
                    <h3 className="mt-5 font-display font-bold text-white">{f.title}</h3>
                    {f.text && <p className="mt-2 text-sm leading-relaxed text-white/60">{f.text}</p>}
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </Block>
      )}

      {product.video_url && embedUrl(product.video_url) && (
        <ProductVideo url={product.video_url} name={product.name} poster={hero?.url} />
      )}

      {product.benefits.length > 0 && (
        <Block>
          <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-2">
            <SectionIntro
              eyebrow={t('product.benefits.eyebrow')}
              title={t('product.benefits.title', { name: product.name })}
            />
            <ul className="space-y-4">
              {product.benefits.map((b, i) => (
                <Reveal key={b} delay={i * 0.06}>
                  <li className="glass flex gap-4 rounded-2xl p-5">
                    <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-teal-400" aria-hidden="true" />
                    <span className="text-white/85">{b}</span>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
        </Block>
      )}

      <ProductPrices plans={product.plans ?? []} name={product.name} slug={product.slug} />

      {(product.demo_url || (product.video_url && !embedUrl(product.video_url)) || product.docs_url || product.has_brochure) && (
        <div className="mx-auto flex max-w-(--container-content) flex-wrap gap-3 px-6 pb-8">
          {product.has_brochure && <BrochureButton slug={product.slug} name={product.name} />}
          {product.demo_url && (
            <ResourceLink href={product.demo_url} icon={<ExternalLink className="size-4" />} label="Open demo" />
          )}
          {product.video_url && !embedUrl(product.video_url) && (
            <ResourceLink href={product.video_url} icon={<PlayCircle className="size-4" />} label="Watch video" />
          )}
          {product.docs_url && (
            <ResourceLink href={product.docs_url} icon={<FileText className="size-4" />} label="Documentation" />
          )}
        </div>
      )}

      {product.industries.length > 0 && (
        <Block>
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('product.industries.eyebrow')} title={t('product.industries.title')} />
            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {product.industries.map((ind, i) => (
                <Reveal key={ind.slug} delay={i * 0.08}>
                  <IndustryCard industry={ind} />
                </Reveal>
              ))}
            </div>
          </div>
        </Block>
      )}

      <ProcessTimeline
        eyebrow={t('product.process.eyebrow')}
        title={t('product.process.title')}
        services={deliveryServices}
      />

      {product.faqs.length > 0 && (
        <Block>
          <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.5fr]">
            <SectionIntro eyebrow={t('product.faq.eyebrow')} title={t('product.faq.title')} />
            <FaqAccordion faqs={product.faqs} />
          </div>
        </Block>
      )}

      {related.length > 0 && (
        <Block>
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('product.related.eyebrow')} title={t('product.related.title')} />
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {related.map((p, i) => (
                <Reveal key={p.slug} delay={i * 0.08}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </Block>
      )}

      <CtaBand
        title={t('product.cta.title', { name: product.name })}
        text={t('product.cta.text')}
        button={{ label: 'Book a free demo', url: demoHref }}
      />

      <Lightbox images={gallery} index={lightbox} onClose={() => setLightbox(null)} onIndex={setLightbox} />
    </>
  )
}

function ResourceLink({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:border-teal-400/40 hover:text-teal-300"
    >
      {icon} {label}
    </a>
  )
}
