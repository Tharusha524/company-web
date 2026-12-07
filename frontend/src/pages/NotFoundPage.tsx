import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { Spotlight } from '@/components/motion/Spotlight'
import { Seo } from '@/components/seo/Seo'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { useText } from '@/lib/siteTexts'

/** Branded 404 with helpful next steps. */
export function NotFoundPage() {
  const t = useText()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Old addresses (renamed pages, old website) may have a redirect set up in the admin panel.
  const { data: redirect } = useQuery({
    queryKey: ['redirect', pathname],
    queryFn: () =>
      api.get<{ data: { to: string } }>(`/redirect?path=${encodeURIComponent(pathname)}`).then((r) => r.data),
    retry: false,
    staleTime: Infinity,
  })
  useEffect(() => {
    if (!redirect) return
    if (redirect.to.startsWith('/')) navigate(redirect.to, { replace: true })
    else window.location.replace(redirect.to)
  }, [redirect, navigate])

  return (
    <>
      <Seo title="Page not found" noindex />
      <div className="relative -mt-20 grid min-h-[85vh] place-items-center overflow-hidden bg-navy-950 px-6 pt-20 text-center text-white">
        <Spotlight />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 w-[48rem] max-w-none -translate-x-1/2 -translate-y-1/2"
        >
          <OrbitArcs tone="dark" opacity={0.7} className="w-full" />
        </div>
        <div className="relative">
          <motion.p
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="bg-linear-to-b from-white to-white/10 bg-clip-text font-display text-[8rem] leading-none font-extrabold text-transparent sm:text-[11rem]"
          >
            404
          </motion.p>
          <h1 className="mt-4 font-display text-3xl font-bold">{t('notfound.title')}</h1>
          <p className="mx-auto mt-4 max-w-md text-white/65">{t('notfound.text')}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/" variant="light" arrow>
              Go to homepage
            </ButtonLink>
            <ButtonLink to="/products" variant="outline-dark">
              View products
            </ButtonLink>
            <ButtonLink to="/contact" variant="outline-dark">
              Contact us
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  )
}
