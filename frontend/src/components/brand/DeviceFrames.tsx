import { ChevronLeft, ChevronRight, Lock, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { isPortrait } from '@/lib/media'
import type { Media } from '@/types/content'

/** Desktop app window chrome around a screenshot. */
export function BrowserFrame({ children, url = 'dio.lk', className = '' }: { children: ReactNode; url?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-white/10 bg-navy-900 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] ring-1 ring-black/40 ${className}`}>
      <div className="flex h-9 items-center gap-3 border-b border-white/[0.06] bg-white/[0.03] px-3.5" aria-hidden="true">
        <div className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
          <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
          <span className="size-2.5 rounded-full bg-[#28c840]/80" />
        </div>
        <div className="mx-auto flex max-w-[60%] flex-1 items-center justify-center gap-1.5 rounded-md bg-white/[0.06] px-3 py-1 text-[11px] text-white/45">
          <Lock className="size-3" />
          <span className="truncate">{url}</span>
        </div>
        <span className="w-[42px]" />
      </div>
      <div className="relative">{children}</div>
    </div>
  )
}

/** Phone frame for mobile-app screenshots. */
export function PhoneFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative mx-auto w-full max-w-[300px] rounded-[2.6rem] border border-white/15 bg-navy-900 p-2.5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.75)] ${className}`}>
      <div aria-hidden="true" className="absolute top-4 left-1/2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-black" />
      <div className="overflow-hidden rounded-[2.1rem] bg-black">{children}</div>
    </div>
  )
}

/** Responsive <img> for an API media item (WebP variants via srcset). */
export function MediaImg({ media, sizes = '100vw', priority = false, className = '' }: { media: Media; sizes?: string; priority?: boolean; className?: string }) {
  return (
    <img
      src={media.url}
      srcSet={media.variants.length ? [...media.variants.map((v) => `${v.url} ${v.width}w`), `${media.url} ${media.width ?? 1920}w`].join(', ') : undefined}
      sizes={sizes}
      alt={media.alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      // Cropped images keep the chosen focal point (set in the media library) in view.
      style={/object-cover/.test(className) && media.focal ? { objectPosition: `${media.focal.x * 100}% ${media.focal.y * 100}%` } : undefined}
      className={`block w-full ${/(^|\s)h-/.test(className) ? '' : 'h-auto'} ${className}`}
    />
  )
}


/** A screenshot in the right device frame: phone for portrait images, browser window otherwise. */
export function Screenshot({ media, url, sizes, priority, className = '' }: { media: Media; url?: string; sizes?: string; priority?: boolean; className?: string }) {
  return isPortrait(media) ? (
    <PhoneFrame className={className}>
      <MediaImg media={media} sizes="300px" priority={priority} />
    </PhoneFrame>
  ) : (
    <BrowserFrame url={url} className={className}>
      <MediaImg media={media} sizes={sizes} priority={priority} />
    </BrowserFrame>
  )
}

/** Full-screen image viewer with keyboard support (Esc, ← →). */
export function Lightbox({ images, index, onClose, onIndex }: { images: (Media & { image_caption?: string | null })[]; index: number | null; onClose: () => void; onIndex: (i: number) => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const open = index !== null
  const current = open ? images[index] : undefined

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onIndex(((index ?? 0) + 1) % images.length)
      if (e.key === 'ArrowLeft') onIndex(((index ?? 0) - 1 + images.length) % images.length)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, index, images.length, onClose, onIndex])

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={current.image_caption ?? current.alt}
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-navy-950/95 p-4 backdrop-blur-md sm:p-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <button ref={closeRef} type="button" aria-label="Close" onClick={onClose} className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <X className="size-5" />
          </button>
          <motion.div key={index} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }} className="max-h-[80vh] max-w-6xl" onClick={(e) => e.stopPropagation()}>
            <img src={current.url} alt={current.alt} className="max-h-[80vh] w-auto rounded-xl object-contain shadow-2xl" />
          </motion.div>
          {current.image_caption && <p className="mt-4 max-w-2xl text-center text-white/75" onClick={(e) => e.stopPropagation()}>{current.image_caption}</p>}
          {images.length > 1 && (
            <div className="mt-4 flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
              <button type="button" aria-label="Previous image" onClick={() => onIndex(((index ?? 0) - 1 + images.length) % images.length)} className="grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronLeft className="size-5" />
              </button>
              <span className="text-sm text-white/60 tabular-nums">{(index ?? 0) + 1} / {images.length}</span>
              <button type="button" aria-label="Next image" onClick={() => onIndex(((index ?? 0) + 1) % images.length)} className="grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronRight className="size-5" />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
