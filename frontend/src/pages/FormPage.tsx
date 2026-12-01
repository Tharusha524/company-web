import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { DynamicForm, type FormDef } from '@/features/forms/DynamicForm'
import { api, ApiError } from '@/lib/api'
import { withLang } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'

/** A form built in Admin → Forms, on its own page: /forms/{slug}. */
export function FormPage() {
  const { slug = '' } = useParams()
  const { data, error } = useQuery({ queryKey: ['form', slug], queryFn: () => api.get<{ data: FormDef }>(withLang(`/forms/${slug}`)).then((r) => r.data), retry: false })
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  return (
    <>
      <Seo title={data?.title ?? 'Form'} />
      <PageHero crumbs={[{ label: data?.title ?? '' }]} title={data?.title ?? ''} text={data?.intro ?? undefined} />
      <section className="py-16">
        <div className="mx-auto max-w-2xl rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 px-6 sm:p-10">
          <DynamicForm slug={slug} showTitle={false} />
        </div>
      </section>
    </>
  )
}
