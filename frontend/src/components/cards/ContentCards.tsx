import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { MediaImg } from '@/components/brand/DeviceFrames'
import { GlowCard } from '@/components/motion/GlowCard'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import type { IndustrySummary, ProductSummary, ServiceSummary } from '@/types/content'

/** Product card: product photo on top, then icon, name and summary. */
export function ProductCard({ product, large = false }: { product: ProductSummary; large?: boolean }) {
  return (
    <Link to={`/products/${product.slug}`} className="group block h-full rounded-3xl focus-visible:outline-offset-4">
      <GlowCard className="flex h-full flex-col transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-25px_rgba(40,162,162,0.45)]">
        {product.image && (
          <div className={`relative m-2 mb-0 overflow-hidden rounded-[1.25rem] border border-white/10 bg-navy-900 ${large ? 'lg:min-h-80 lg:flex-1' : ''}`}>
            <div className={`overflow-hidden ${large ? 'aspect-[16/9] lg:absolute lg:inset-0 lg:aspect-auto' : 'aspect-[16/10]'}`}>
              <MediaImg
                media={product.image}
                sizes={large ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'}
                className="h-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]"
              />
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#0f2236] via-transparent to-transparent opacity-80" />
          </div>
        )}
        <div className={`flex gap-4 ${large ? 'p-8' : 'flex-1 p-6'}`}>
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/20 transition-all duration-500 group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-teal-500 group-hover:text-white group-hover:shadow-[0_0_30px_rgba(79,192,191,0.5)]">
            <DynamicIcon icon={product.icon} className="size-5" />
          </span>
          <span className="flex-1">
            <span className={`flex items-center justify-between gap-2 font-display font-bold text-white ${large ? 'text-2xl' : 'text-lg'}`}>
              {product.name}
              <ArrowUpRight aria-hidden="true" className="size-5 shrink-0 text-white/30 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-300" />
            </span>
            {product.summary && <span className="mt-1.5 block text-sm leading-relaxed text-white/60">{product.summary}</span>}
          </span>
        </div>
      </GlowCard>
    </Link>
  )
}

export function ServiceCard({ service, index }: { service: ServiceSummary; index?: number }) {
  return (
    <Link to={`/services/${service.slug}`} className="group block h-full rounded-3xl focus-visible:outline-offset-4">
      <GlowCard className="flex h-full flex-col p-7 transition duration-500 group-hover:-translate-y-1.5">
        <div className="flex items-center justify-between">
          <span className="grid size-12 place-items-center rounded-xl bg-linear-to-br from-teal-500 to-teal-700 text-white shadow-[0_10px_30px_-10px_rgba(40,162,162,0.8)] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
            <DynamicIcon icon={service.icon} className="size-5" />
          </span>
          {index !== undefined && <span className="font-display text-5xl font-extrabold text-white/[0.06] transition-colors group-hover:text-teal-400/20">0{index + 1}</span>}
        </div>
        <h3 className="mt-6 font-display text-lg font-bold text-white">{service.title}</h3>
        {service.summary && <p className="mt-2 flex-1 text-sm leading-relaxed text-white/60">{service.summary}</p>}
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300">
          Learn more <ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </GlowCard>
    </Link>
  )
}

export function IndustryCard({ industry, products = [] }: { industry: IndustrySummary; products?: string[] }) {
  return (
    <Link to={`/industries/${industry.slug}`} className="group block h-full rounded-3xl focus-visible:outline-offset-4">
      <GlowCard className="h-full p-7 transition duration-500 group-hover:-translate-y-1.5">
        <div aria-hidden="true" className="absolute -top-16 -right-16 size-40 rounded-full bg-teal-500/10 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
        <span className="relative grid size-14 place-items-center rounded-2xl bg-white/[0.06] text-teal-300 ring-1 ring-white/10 transition-all duration-500 group-hover:bg-teal-500 group-hover:text-white group-hover:shadow-[0_0_40px_rgba(79,192,191,0.45)]">
          <DynamicIcon icon={industry.icon} className="size-6 transition-transform duration-500 group-hover:scale-110" />
        </span>
        <h3 className="relative mt-6 font-display text-lg font-bold text-white">{industry.name}</h3>
        {industry.summary && <p className="relative mt-2 text-sm text-white/60">{industry.summary}</p>}
        {products.length > 0 && (
          <ul className="relative mt-5 flex flex-wrap gap-1.5">
            {products.map((name) => (
              <li key={name} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-white/75 ring-1 ring-white/10 transition-colors group-hover:bg-teal-500/15 group-hover:text-teal-200 group-hover:ring-teal-400/30">
                {name}
              </li>
            ))}
          </ul>
        )}
      </GlowCard>
    </Link>
  )
}
