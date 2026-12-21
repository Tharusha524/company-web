import { createBrowserRouter, type RouteObject } from 'react-router'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { RouteError } from '@/components/layout/RouteError'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

/** Design concepts (Phase 1) — development builds only, never in production. */
const designPreviewRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      { path: '/design-preview', lazy: async () => ({ Component: (await import('@/design-preview/PreviewIndex')).PreviewIndex }) },
      { path: '/design-preview/a', lazy: async () => ({ Component: (await import('@/design-preview/ConceptA')).ConceptA }) },
      { path: '/design-preview/b', lazy: async () => ({ Component: (await import('@/design-preview/ConceptB')).ConceptB }) },
    ]
  : []

/**
 * Public site: the homepage is in the main bundle for the fastest first paint;
 * every other page is its own code-split chunk.
 */
export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'products', lazy: async () => ({ Component: (await import('@/pages/ProductsPage')).ProductsPage }) },
      { path: 'products/:slug', lazy: async () => ({ Component: (await import('@/pages/ProductDetailPage')).ProductDetailPage }) },
      { path: 'services', lazy: async () => ({ Component: (await import('@/pages/ServicesPage')).ServicesPage }) },
      { path: 'services/:slug', lazy: async () => ({ Component: (await import('@/pages/ServiceDetailPage')).ServiceDetailPage }) },
      { path: 'industries', lazy: async () => ({ Component: (await import('@/pages/IndustriesPage')).IndustriesPage }) },
      { path: 'industries/:slug', lazy: async () => ({ Component: (await import('@/pages/IndustryDetailPage')).IndustryDetailPage }) },
      { path: 'contact', lazy: async () => ({ Component: (await import('@/pages/ContactPage')).ContactPage }) },
      { path: 'request-a-quote', lazy: async () => ({ Component: (await import('@/pages/QuotePage')).QuotePage }) },
      { path: 'projects', lazy: async () => ({ Component: (await import('@/pages/ProjectsPage')).ProjectsPage }) },
      { path: 'projects/:slug', lazy: async () => ({ Component: (await import('@/pages/ProjectDetailPage')).ProjectDetailPage }) },
      { path: 'insights', lazy: async () => ({ Component: (await import('@/pages/InsightsPage')).InsightsPage }) },
      { path: 'insights/:slug', lazy: async () => ({ Component: (await import('@/pages/InsightDetailPage')).InsightDetailPage }) },
      { path: 'careers', lazy: async () => ({ Component: (await import('@/pages/CareersPage')).CareersPage }) },
      { path: 'careers/:slug', lazy: async () => ({ Component: (await import('@/pages/CareerDetailPage')).CareerDetailPage }) },
      { path: 'book-a-demo', lazy: async () => ({ Component: (await import('@/pages/BookDemoPage')).BookDemoPage }) },
      { path: 'booking/:token', lazy: async () => ({ Component: (await import('@/pages/BookingManagePage')).BookingManagePage }) },
      { path: 'pricing', lazy: async () => ({ Component: (await import('@/pages/PricingPage')).PricingPage }) },
      { path: 'find-your-system', lazy: async () => ({ Component: (await import('@/pages/FinderPage')).FinderPage }) },
      { path: 'forms/:slug', lazy: async () => ({ Component: (await import('@/pages/FormPage')).FormPage }) },
      { path: 'help', lazy: async () => ({ Component: (await import('@/pages/HelpPages')).HelpCentrePage }) },
      { path: 'help/:slug', lazy: async () => ({ Component: (await import('@/pages/HelpPages')).HelpArticlePage }) },
      { path: 'tutorials', lazy: async () => ({ Component: (await import('@/pages/HelpPages')).TutorialsPage }) },
      { path: 'price-calculator', lazy: async () => ({ Component: (await import('@/pages/CalculatorPages')).PriceCalculatorPage }) },
      { path: 'savings-calculator', lazy: async () => ({ Component: (await import('@/pages/CalculatorPages')).SavingsCalculatorPage }) },
      { path: 'events', lazy: async () => ({ Component: (await import('@/pages/EventsPages')).EventsPage }) },
      { path: 'events/:slug', lazy: async () => ({ Component: (await import('@/pages/EventsPages')).EventPage }) },
      { path: 'refer-a-friend', lazy: async () => ({ Component: (await import('@/pages/ReferralPages')).ReferPage }) },
      { path: 'invite/:code', lazy: async () => ({ Component: (await import('@/pages/ReferralPages')).InvitePage }) },
      { path: 'quotation/:token', lazy: async () => ({ Component: (await import('@/pages/QuotationPage')).QuotationPage }) },
      { path: 'newsletter/:action/:token', lazy: async () => ({ Component: (await import('@/pages/NewsletterPage')).NewsletterPage }) },
      { path: 'agent', lazy: async () => ({ Component: (await import('@/pages/AgentPage')).AgentPage }) },
      { path: 'search', lazy: async () => ({ Component: (await import('@/pages/SearchPage')).SearchPage }) },
      // CMS pages: the URL is the page slug; unpublished pages show the 404 page.
      ...['about', 'faq', 'partners', 'privacy-policy', 'terms', 'cookie-policy'].map((path) => ({
        path,
        lazy: async () => ({ Component: (await import('@/pages/CmsPage')).CmsPage }),
      })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  ...designPreviewRoutes,
  {
    // Customer portal: its own chunk and layout (customers sign in with their own accounts).
    path: '/portal/*',
    lazy: async () => ({ Component: (await import('@/portal/PortalRoot')).PortalRoot }),
  },
  {
    // Admin area: separate chunk, so public visitors never download admin code.
    path: '/admin/*',
    lazy: async () => ({ Component: (await import('@/admin/AdminRoot')).AdminRoot }),
  },
])
