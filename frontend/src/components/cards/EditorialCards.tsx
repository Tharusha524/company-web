import { ArrowUpRight, Briefcase, Calendar, Clock, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { GlowCard } from '@/components/motion/GlowCard'
import { employmentLabel, formatDate } from '@/lib/format'
import type { JobSummary, Media, PostSummary, ProjectSummary } from '@/types/content'

/** Responsive cover image with variants, or a branded placeholder when none exists. */
export function CoverImage({ image, className = '', sizes = '(min-width: 1024px) 33vw, 100vw' }: { image: Media | null; className?: string; sizes?: string }) {
  if (!image) {
    return (
      <div aria-hidden="true" className={`relative overflow-hidden bg-linear-to-br from-navy-800 to-navy-950 ${className}`}>
        <OrbitArcs tone="dark" className="absolute -right-16 -bottom-16 w-72 max-w-none" />
      </div>
    )
  }
  return (
    <img
      src={image.url}
      srcSet={image.variants.map((v) => `${v.url} ${v.width}w`).join(', ') || undefined}
      sizes={sizes}
      alt={image.alt}
      width={image.width ?? undefined}
      height={image.height ?? undefined}
      loading="lazy"
      style={{ objectPosition: `${image.focal.x * 100}% ${image.focal.y * 100}%` }}
      className={`object-cover ${className}`}
    />
  )
}

export function PostCard({ post, large = false }: { post: PostSummary; large?: boolean }) {
  return (
    <Link to={`/insights/${post.slug}`} className="group block h-full rounded-3xl">
      <GlowCard className={`flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0f2236] transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] ${large ? 'lg:flex-row' : ''}`}>
        <div className={`overflow-hidden ${large ? 'lg:w-1/2' : ''}`}>
          <CoverImage image={post.cover_image} className={`w-full transition duration-700 group-hover:scale-105 ${large ? 'aspect-[16/10] lg:h-full' : 'aspect-[16/10]'}`} />
        </div>
        <div className={`flex flex-1 flex-col p-6 ${large ? 'lg:p-10' : ''}`}>
          <div className="flex flex-wrap items-center gap-3 text-xs text-white/60">
            {post.category && <span className="rounded-full bg-teal-500/15 px-2.5 py-1 font-semibold text-teal-300">{post.category.name}</span>}
            {post.published_at && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" aria-hidden="true" /> {formatDate(post.published_at)}
              </span>
            )}
            {post.reading_minutes && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" /> {post.reading_minutes} min read
              </span>
            )}
          </div>
          <h3 className={`mt-4 font-display font-bold text-white transition group-hover:text-teal-300 ${large ? 'text-2xl lg:text-3xl' : 'text-lg'}`}>{post.title}</h3>
          {post.excerpt && <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-white/60">{post.excerpt}</p>}
          <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300">
            Read article <ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </GlowCard>
    </Link>
  )
}

export function ProjectCard({ project }: { project: ProjectSummary }) {
  return (
    <Link to={`/projects/${project.slug}`} className="group block h-full rounded-3xl">
      <article className="relative h-full overflow-hidden rounded-3xl bg-navy-950 text-white">
        <CoverImage image={project.cover_image} className="aspect-[4/3] w-full opacity-80 transition duration-700 group-hover:scale-105 group-hover:opacity-60" />
        <div className="absolute inset-0 bg-linear-to-t from-navy-950 via-navy-950/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6">
          {project.category && <p className="text-xs font-semibold tracking-widest text-teal-400 uppercase">{project.category.name}</p>}
          <h3 className="mt-2 font-display text-xl font-bold">{project.title}</h3>
          {project.client && <p className="mt-1 text-sm text-white/70">{project.client}</p>}
          <span className="mt-4 inline-flex translate-y-2 items-center gap-1.5 text-sm font-semibold text-teal-300 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            View case study <ArrowUpRight aria-hidden="true" className="size-4" />
          </span>
        </div>
      </article>
    </Link>
  )
}

export function JobCard({ job }: { job: JobSummary }) {
  return (
    <Link to={`/careers/${job.slug}`} className="group block rounded-3xl">
      <GlowCard className="flex flex-col gap-5 rounded-3xl border border-white/10 bg-[#0f2236] p-6 transition duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h3 className="font-display text-xl font-bold text-white group-hover:text-teal-300">{job.title}</h3>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60">
            {job.department && (
              <li className="inline-flex items-center gap-1.5">
                <Briefcase className="size-4" aria-hidden="true" /> {job.department}
              </li>
            )}
            {job.location && (
              <li className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden="true" /> {job.location}
              </li>
            )}
            <li>{employmentLabel(job.employment_type)}</li>
            {job.closing_date && <li>Apply by {formatDate(job.closing_date)}</li>}
          </ul>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition group-hover:bg-teal-600">
          View role <ArrowUpRight aria-hidden="true" className="size-4" />
        </span>
      </GlowCard>
    </Link>
  )
}
