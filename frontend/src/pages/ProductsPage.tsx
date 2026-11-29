import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { ProductBento } from '@/features/home/HomeSections'
import { useProducts } from '@/lib/queries'

export function ProductsPage() {
  const { data: products, isPending, isError, refetch } = useProducts()

  return (
    <>
      <Seo title="Products" description="ERP, POS, payroll, gym management and daily KPI software by DIO Solutions." />
      <PageHero
        crumbs={[{ label: 'Products' }]}
        eyebrow={<HeroBadge>Product suite</HeroBadge>}
        title="Software that runs your daily operations"
        text="Choose the system you need today and connect more as your business grows."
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
          <EmptyState title="Our product pages are coming soon" text="Contact us to learn about our software today." />
        </div>
      )}
      {products && products.length > 0 && <ProductBento title="Find the right system for your business" eyebrow="All products" products={products} />}

      <CtaBand title="Not sure which system you need?" text="Tell us how your business works and we will recommend the right setup." button={{ label: 'Request a quote', url: '/request-a-quote' }} />
    </>
  )
}
