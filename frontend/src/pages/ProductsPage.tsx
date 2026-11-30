import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { ProductBento } from '@/features/home/HomeSections'
import { useProducts } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function ProductsPage() {
  const t = useText()
  const { data: products, isPending, isError, refetch } = useProducts()

  return (
    <>
      <Seo title={t('products.seo.title')} description={t('products.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Products' }]}
        eyebrow={<HeroBadge>{t('products.hero.eyebrow')}</HeroBadge>}
        title={t('products.hero.title')}
        text={t('products.hero.text')}
      />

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
        button={{ label: t('products.cta.button'), url: '/request-a-quote' }}
      />
    </>
  )
}
