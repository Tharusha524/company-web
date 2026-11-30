import { isRouteErrorResponse, useRouteError } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { useText } from '@/lib/siteTexts'

/** Friendly error page for unexpected failures (instead of the developer error screen). */
export function RouteError() {
  const t = useText()
  const error = useRouteError()

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />

  if (import.meta.env.DEV) console.error(error)

  return (
    <>
      <Seo title={t('error.title')} noindex />
      <div className="grid min-h-dvh place-items-center bg-navy-950 px-6 text-center text-white">
        <div>
          <img
            src="/brand/dio-logo.webp"
            alt="DIO Solutions"
            width={96}
            height={65}
            className="mx-auto h-14 w-auto rounded-xl bg-white p-2"
          />
          <h1 className="mt-8 font-display text-3xl font-bold">{t('error.title')}</h1>
          <p className="mx-auto mt-3 max-w-md text-white/65">{t('error.text')}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-white px-7 py-3.5 font-semibold text-navy-900 transition hover:bg-teal-100"
            >
              Refresh page
            </button>
            <ButtonLink to="/contact" variant="outline-dark">
              Contact us
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  )
}
