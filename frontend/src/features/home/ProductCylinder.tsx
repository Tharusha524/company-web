import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Aurora } from '@/components/brand/Aurora'
import { MediaImg } from '@/components/brand/DeviceFrames'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import type { ProductSummary } from '@/types/content'

const STEP_MS = 4200
const ease = [0.22, 1, 0.36, 1] as const

/** Wraps any angle to -180…180 so we can tell which cards face the viewer. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180

function useRadius() {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth))
  useEffect(() => {
    const onResize = () => setW(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return w < 640 ? { card: 230, radius: 470 } : w < 1024 ? { card: 270, radius: 560 } : { card: 300, radius: 640 }
}

/**
 * One card on the cylinder: dims as it turns away. The front card opens the
 * product page; a side card turns to the front when clicked.
 */
function CylinderCard({
  product,
  index,
  step,
  rotation,
  radius,
  width,
  active,
  onSelect,
  wasDragged,
}: {
  product: ProductSummary
  index: number
  step: number
  rotation: MotionValue<number>
  radius: number
  width: number
  active: boolean
  onSelect: () => void
  wasDragged: () => boolean
}) {
  const base = index * step
  const facing = useTransform(rotation, (r) => Math.abs(wrap(base + r)))
  const opacity = useTransform(facing, [0, 60, 120, 180], [1, 0.75, 0.25, 0.08])
  const brightness = useTransform(facing, [0, 90, 180], [1, 0.55, 0.3])
  const filter = useTransform(brightness, (b) => `brightness(${b})`)

  return (
    <motion.div
      className="absolute top-0 left-1/2"
      style={{
        width,
        marginLeft: -width / 2,
        transform: `rotateY(${base}deg) translateZ(${radius}px)`,
        opacity,
        filter,
        backfaceVisibility: 'hidden',
      }}
    >
      <CardShell
        active={active}
        href={`/products/${product.slug}`}
        label={active ? `Explore ${product.name}` : `Show ${product.name}`}
        onSelect={onSelect}
        wasDragged={wasDragged}
      >
        {/* gradient border */}
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-[inherit] p-px transition-opacity duration-500 ${active ? 'bg-linear-to-b from-teal-300/70 via-teal-500/20 to-white/5' : 'bg-white/10'}`}
        >
          <span className="block h-full w-full rounded-[inherit] bg-[#0f2236]" />
        </span>

        <span className="relative block">
          {/* image area (company-supplied product image when available) */}
          <span className="relative m-2 block aspect-[4/3] overflow-hidden rounded-[1.35rem] bg-linear-to-br from-navy-800 via-[#123050] to-navy-950">
            {product.image ? (
              <MediaImg
                media={product.image}
                sizes={`${width}px`}
                className="h-full object-cover transition duration-700 group-hover:scale-105"
              />
            ) : (
              <>
                <OrbitArcs tone="dark" opacity={0.8} className="absolute -right-24 -bottom-24 w-80 max-w-none" />
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 size-40 -translate-x-1/2 -translate-y-1/2 rounded-full glow text-teal-500/25"
                />
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-24 place-items-center rounded-[1.75rem] bg-linear-to-br from-teal-400 to-teal-700 text-white shadow-[0_20px_50px_-10px_rgba(40,162,162,0.8)] ring-1 ring-white/20">
                    <DynamicIcon icon={product.icon} className="size-11" />
                  </span>
                </span>
              </>
            )}
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-linear-to-t from-[#0f2236]/70 via-transparent to-transparent"
            />
          </span>
          <span className="block px-6 pt-3 pb-6">
            <span className="font-display text-xl font-bold text-white">{product.name}</span>
            {product.summary && (
              <span className="mt-2 line-clamp-2 block text-sm leading-relaxed text-white/60">{product.summary}</span>
            )}
          </span>
        </span>
      </CardShell>
    </motion.div>
  )
}

/** Front card = link to the product; side card = button that turns it to the front. A drag never counts as a click. */
function CardShell({
  active,
  href,
  label,
  onSelect,
  wasDragged,
  children,
}: {
  active: boolean
  href: string
  label: string
  onSelect: () => void
  wasDragged: () => boolean
  children: ReactNode
}) {
  const className = `group relative block w-full overflow-hidden rounded-[1.75rem] text-left transition-shadow duration-500 focus-visible:outline-offset-4 ${active ? 'cursor-pointer shadow-[0_40px_90px_-30px_rgba(40,162,162,0.65)] hover:shadow-[0_40px_100px_-25px_rgba(40,162,162,0.85)]' : ''}`
  const guard = (e: MouseEvent) => {
    if (wasDragged()) e.preventDefault()
  }
  if (active) {
    return (
      <Link to={href} aria-label={label} onClick={guard} draggable={false} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      aria-label={label}
      onClick={(e) => {
        guard(e)
        if (!e.defaultPrevented) onSelect()
      }}
      className={className}
    >
      {children}
    </button>
  )
}

/**
 * Products on a rotating 3D cylinder. Steps to the next product automatically,
 * can be dragged or swiped, and has arrow buttons; the front product is described
 * below with an "Explore" link. Static carousel for reduced motion.
 */
export function ProductCylinder({
  eyebrow,
  title,
  products,
}: {
  eyebrow?: string
  title: string
  products: ProductSummary[]
}) {
  const n = products.length
  // Repeat the products around the ring so the cylinder looks full (about 12 faces).
  const repeats = n > 0 ? Math.max(1, Math.ceil(12 / n)) : 1
  const slots = Array.from({ length: n * repeats }, (_, i) => products[i % n]!)
  const total = slots.length
  const step = 360 / Math.max(total, 1)
  const reduce = useReducedMotion()
  const { card, radius } = useRadius()
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  // The cylinder's angle: target follows the active card, spring makes it feel physical.
  const target = useMotionValue(0)
  const rotation = useSpring(target, { stiffness: 60, damping: 18, mass: 1 })
  const drag = useRef<{ x: number; start: number } | null>(null)
  // True when the last pointer gesture moved the ring, so it is not treated as a click.
  const dragged = useRef(false)

  /** Turn to a ring slot, the short way round. */
  const goToSlot = (slot: number) => {
    const next = ((slot % total) + total) % total
    const delta = wrap((active - next) * step)
    target.set(target.get() + delta)
    setActive(next)
  }
  /** Turn to the nearest slot showing product i. */
  const goToProduct = (i: number) => {
    let best = active
    let bestDist = Infinity
    for (let s = 0; s < total; s++) {
      if (s % n !== i) continue
      const d = Math.abs(wrap((active - s) * step))
      if (d < bestDist) {
        bestDist = d
        best = s
      }
    }
    goToSlot(best)
  }

  useEffect(() => {
    if (paused || reduce || n < 2) return
    const t = setTimeout(() => goToSlot(active + 1), STEP_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-arm after every step
  }, [active, paused, reduce, n])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, start: target.get() }
    dragged.current = false
    setPaused(true)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const dx = e.clientX - drag.current.x
    if (!dragged.current && Math.abs(dx) > 6) {
      dragged.current = true
      // Capture only once it is really a drag, so plain clicks still reach the cards.
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!dragged.current) return
    target.set(drag.current.start + dx * 0.25)
  }
  const onPointerUp = () => {
    if (!drag.current) return
    drag.current = null
    if (!dragged.current) {
      setPaused(false)
      return
    }
    // Snap to the nearest card.
    const nearest = Math.round(-target.get() / step)
    const idx = ((nearest % total) + total) % total
    void animate(target, -nearest * step, { duration: 0.4, ease })
    setActive(idx)
    setPaused(false)
  }

  if (n === 0) return null
  const productIndex = active % n
  const current = products[productIndex]!

  return (
    <section
      id="products"
      className="relative overflow-hidden py-28"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <Aurora variant="mixed" />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={eyebrow} title={title} center />
      </div>

      {/* Stage */}
      <div
        className="relative mx-auto mt-14 h-[30rem] touch-pan-y select-none sm:h-[32rem]"
        style={{ perspective: 1600, perspectiveOrigin: '50% 30%' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-roledescription="carousel"
        aria-label="Our products"
      >
        {/* perspective grid floor that flows toward the viewer */}
        {/* The tilted plane is drawn once; only the grid layer inside slides (by one tile, looped),
            so the graphics card moves a finished picture instead of repainting it every frame. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-64 overflow-hidden [perspective:700px]">
          <div className="absolute inset-x-[-25%] bottom-0 h-[260%] origin-bottom overflow-hidden [mask-composite:intersect] [mask-image:linear-gradient(to_top,transparent,black_15%,black_45%,transparent_80%),linear-gradient(to_right,transparent,black_25%,black_75%,transparent)] [transform:rotateX(76deg)]">
            <div className="absolute inset-x-0 -top-14 bottom-0 animate-grid-flow bg-[linear-gradient(rgba(79,192,191,0.16)_1px,transparent_1px),linear-gradient(90deg,rgba(79,192,191,0.16)_1px,transparent_1px)] bg-size-[56px_56px] will-change-transform motion-reduce:animate-none" />
          </div>
        </div>
        {/* floor glow and reflection line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-6 mx-auto h-24 max-w-3xl rounded-[100%] glow text-teal-500/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-10 mx-auto h-px max-w-2xl bg-linear-to-r from-transparent via-teal-300/50 to-transparent"
        />

        <motion.div
          className="will-change-transform absolute top-4 left-1/2 h-full w-0"
          style={{ transformStyle: 'preserve-3d', rotateY: rotation, z: -radius }}
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease }}
        >
          {slots.map((p, i) => (
            <CylinderCard
              key={`${p.slug}-${i}`}
              product={p}
              index={i}
              step={step}
              rotation={rotation}
              radius={radius}
              width={card}
              active={i === active}
              onSelect={() => goToSlot(i)}
              wasDragged={() => dragged.current}
            />
          ))}
        </motion.div>
      </div>

      {/* Front product details + controls */}
      <div className="relative mx-auto -mt-2 max-w-2xl px-6 text-center">
        <motion.div
          key={current.slug}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease }}
          aria-live="polite"
        >
          <p className="text-sm font-semibold tracking-widest text-teal-400 uppercase">
            {String(productIndex + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
          </p>
          <h3 className="mt-2 font-display text-3xl font-bold text-white">{current.name}</h3>
          {current.summary && <p className="mx-auto mt-3 max-w-lg text-white/65">{current.summary}</p>}
        </motion.div>

        <div className="mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            aria-label="Previous product"
            onClick={() => goToSlot(active - 1)}
            className="glass grid size-12 place-items-center rounded-full text-white transition hover:border-teal-400/50 hover:text-teal-300"
          >
            <ChevronLeft className="size-5" />
          </button>
          <Link
            to={`/products/${current.slug}`}
            className="group inline-flex items-center gap-2 rounded-full bg-teal-600 px-7 py-3.5 font-semibold text-white shadow-[0_10px_40px_rgba(40,162,162,0.4)] transition hover:bg-teal-500"
          >
            Explore {current.name}{' '}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
          <button
            type="button"
            aria-label="Next product"
            onClick={() => goToSlot(active + 1)}
            className="glass grid size-12 place-items-center rounded-full text-white transition hover:border-teal-400/50 hover:text-teal-300"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        <div role="tablist" aria-label="Choose a product" className="mt-6 flex justify-center gap-2">
          {products.map((p, i) => (
            <button
              key={p.slug}
              role="tab"
              type="button"
              aria-selected={i === productIndex}
              aria-label={p.name}
              onClick={() => goToProduct(i)}
              className={`h-1.5 rounded-full transition-all duration-500 ${i === productIndex ? 'w-8 bg-teal-400' : 'w-1.5 bg-white/25 hover:bg-white/50'}`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
