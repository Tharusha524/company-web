import { useQueryClient } from '@tanstack/react-query'
import { Construction } from 'lucide-react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { ForgotPasswordPage, LoginPage, ResetPasswordPage, TwoFactorChallengePage } from './auth/AuthPages'
import { TwoFactorSetup } from './auth/TwoFactorSetup'
import { useMe } from './auth/useAdmin'
import { CategoriesPage, CollectionPage } from './collections/CollectionPage'
import { ContentEditor } from './content/ContentEditor'
import { ContentListPage } from './content/ContentList'
import { DashboardPage } from './dashboard/DashboardPage'
import { StatisticsPage } from './dashboard/StatisticsPage'
import { FormEditorPage, FormsListPage } from './forms/FormsPages'
import { CustomerDetailPage } from './portal/CustomerDetailPage'
import { CustomersPage } from './portal/CustomersPage'
import { SupportListPage, TicketPage } from './portal/SupportPages'
import { WhatsAppPage } from './whatsapp/WhatsAppPage'
import { AiDocumentsPage } from './ai/AiDocumentsPage'
import { BookingsPage } from './sales/BookingsPage'
import { AdsPage } from './marketing/AdsPage'
import { EventEditPage, EventsPage } from './marketing/EventsPages'
import { NewsletterEditPage, NewslettersPage } from './marketing/NewsletterPages'
import { CalculatorsPage } from './sales/CalculatorsPage'
import { QuotationPage, QuotationsPage } from './sales/QuotationsPages'
import { ReferralsPage } from './sales/ReferralsPage'
import { PipelinePage } from './sales/PipelinePage'
import { QuizPage } from './sales/QuizPage'
import { InboxDetail } from './inbox/InboxDetail'
import { InboxList } from './inbox/InboxList'
import { MediaLibraryPage } from './media/MediaLibrary'
import { PageEditor, PagesList } from './pages/PageEditor'
import { ActivityPage } from './site/ActivityPage'
import { BackupsPage } from './site/BackupsPage'
import { MenusPage } from './site/MenusPage'
import { SettingsPage } from './site/SettingsPage'
import { SiteTextsPage } from './site/SiteTextsPage'
import { TranslationsPage } from './site/TranslationsPage'
import { UsersPage } from './site/UsersPage'
import { AdminLayout } from './layout/AdminLayout'
import { Card } from './ui/AdminUi'

function Loading() {
  return (
    <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center bg-surface">
      <span className="size-10 animate-spin rounded-full border-2 border-line border-t-teal-600" />
    </div>
  )
}

function ComingNext({ title }: { title: string }) {
  return (
    <Card className="p-10 text-center">
      <Construction className="mx-auto size-8 text-teal-600" aria-hidden="true" />
      <h1 className="mt-4 font-display text-xl font-bold text-navy-800">{title}</h1>
      <p className="mt-2 text-muted">This section is being built in the next step.</p>
    </Card>
  )
}

/**
 * Admin app entry. Lazy-loaded as its own chunk; never indexed by search engines.
 * Signed-out users see the sign-in screens; roles that require 2FA must finish setup first.
 */
export function AdminRoot() {
  const { data: user, isPending } = useMe()
  const qc = useQueryClient()
  const location = useLocation()

  if (isPending)
    return (
      <div className="text-ink [color-scheme:light]">
        <Loading />
      </div>
    )

  return (
    // The admin panel keeps a light theme for long working sessions.
    <div className="min-h-dvh bg-surface text-ink [color-scheme:light]">
      <Seo title="Admin" noindex />
      {!user ? (
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route path="two-factor" element={<TwoFactorChallengePage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<Navigate to="/admin/login" replace state={{ from: location.pathname }} />} />
        </Routes>
      ) : user.two_factor_required && !user.two_factor_enabled ? (
        <TwoFactorSetup onDone={() => void qc.invalidateQueries({ queryKey: ['admin', 'me'] })} />
      ) : (
        <AdminLayout user={user}>
          <Routes>
            <Route index element={<DashboardPage name={user.name} />} />
            <Route path="statistics" element={<StatisticsPage />} />
            <Route path="pipeline" element={<PipelinePage user={user} />} />
            <Route path="bookings" element={<BookingsPage user={user} />} />
            <Route path="quotations" element={<QuotationsPage user={user} />} />
            <Route path="quotations/:id" element={<QuotationPage user={user} />} />
            <Route path="referrals" element={<ReferralsPage user={user} />} />
            <Route path="calculators" element={<CalculatorsPage />} />
            <Route path="ads" element={<AdsPage />} />
            <Route path="newsletter" element={<NewslettersPage />} />
            <Route path="newsletter/:id" element={<NewsletterEditPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="events/:id" element={<EventEditPage />} />
            <Route path="quiz" element={<QuizPage />} />
            <Route path="forms" element={<FormsListPage />} />
            <Route path="forms/:id" element={<FormEditorPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="customers/:id" element={<CustomerDetailPage />} />
            <Route path="support" element={<SupportListPage />} />
            <Route path="support/:id" element={<TicketPage user={user} />} />
            <Route path="whatsapp" element={<WhatsAppPage user={user} />} />
            <Route path="whatsapp/:id" element={<WhatsAppPage user={user} />} />
            <Route path="ai-documents" element={<AiDocumentsPage />} />
            <Route path="backups" element={<BackupsPage />} />
            <Route path="inbox/:type" element={<InboxList user={user} />} />
            <Route path="inbox/:type/:id" element={<InboxDetail user={user} />} />
            <Route path="content/:type" element={<ContentListPage />} />
            <Route path="content/:type/new" element={<ContentEditor key="new" user={user} />} />
            <Route path="content/:type/:id" element={<ContentEditor user={user} />} />
            <Route path="media" element={<MediaLibraryPage />} />
            <Route path="lists/:type" element={<CollectionPage user={user} />} />
            <Route path="categories" element={<CategoriesPage user={user} />} />
            <Route path="pages" element={<PagesList />} />
            <Route path="pages/:id" element={<PageEditor user={user} />} />
            <Route path="menus" element={<MenusPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="texts" element={<SiteTextsPage />} />
            <Route path="translations" element={<TranslationsPage />} />
            <Route path="users" element={<UsersPage user={user} />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="login" element={<Navigate to="/admin" replace />} />
            <Route path="*" element={<ComingNext title="Page not found" />} />
          </Routes>
        </AdminLayout>
      )}
    </div>
  )
}
