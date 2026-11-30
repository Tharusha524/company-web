import { Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { ProductBento } from '@/features/home/HomeSections'
import { useProducts, useDemoHref } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function ProductsPage() {
  const t = useText()
  const demoHref = useDemoHref()
  const { data: products, isPending, isError, refetch } = useProducts()

  return (
    <>
      <Seo title={t('products.seo.title')} description={t('products.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Products' }]}
        eyebrow={<HeroBadge>{t('products.hero.eyebrow')}</HeroBadge>}
        title={t('products.hero.title')}
        text={t('products.hero.text')}
      >
        <Link to="/find-your-system" className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-5 py-2.5 text-sm font-semibold text-teal-200 transition hover:bg-teal-500/20">
          <Sparkles className="size-4" aria-hidden="true" /> {t('finder.cta')}
        </Link>
      </PageHero>

      {isPending && (
        <div className="mx-auto max-w-(--container-content) px-6 py-24">
          <CardGridSkeleton />
        </div>
      )}
      {isError && (
        <div className="px-6 py-24">
          <ErrorState onRetry={() => void refetch()} />
        </div>
      )}
      {products && products.length === 0 && (
        <div className="px-6 py-24">
          <EmptyState title={t('products.empty.title')} text={t('products.empty.text')} />
        </div>
      )}
      {products && products.length > 0 && (
        <ProductBento title={t('products.list.title')} eyebrow={t('products.list.eyebrow')} products={products} />
      )}

      <CtaBand
        title={t('products.cta.title')}
        text={t('products.cta.text')}
        button={{ label: t('products.cta.button'), url: demoHref }}
      />
    </>
  )
}
