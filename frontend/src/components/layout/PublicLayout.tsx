import { Suspense } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { ScrollProgress } from '@/components/motion/ScrollProgress'
import { PageTransition } from './PageTransition'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

function PageFallback() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="-mt-20 grid min-h-[70vh] place-items-center bg-navy-950 pt-20"
    >
      <span className="size-10 animate-spin rounded-full border-2 border-white/15 border-t-teal-400" />
    </div>
  )
}

/** Shell for every public page: header, page content, footer. */
export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-navy-950">
      <ScrollProgress />
      <SiteHeader />
      <main id="main" className="flex-1">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
      <ScrollRestoration />
      <PageTransition />
    </div>
  )
}
