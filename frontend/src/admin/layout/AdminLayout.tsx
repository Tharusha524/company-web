import { useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  BarChart3,
  Briefcase,
  ClipboardList,
  LifeBuoy,
  BookOpen,
  Calculator,
  FileSignature,
  Gift,
  Mail,
  Megaphone,
  Presentation,
  Contact,
  Languages,
  CalendarDays,
  CircleHelp,
  KanbanSquare,
  BadgeDollarSign,
  DatabaseBackup,
  Building2,
  ExternalLink,
  FileStack,
  Handshake,
  FileText,
  Image,
  Inbox,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  MessageCircle,
  BrainCircuit,
  MessagesSquare,
  Newspaper,
  Package,
  Quote,
  Receipt,
  Settings,
  Shuffle,
  Tags,
  UserRound,
  Users,
  Wrench,
  X,
  type LucideIcon,
  Type,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { can, logout, type AdminUser } from '../auth/useAdmin'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  permission: string
}

/** Sidebar navigation. Items appear only for users with the permission (the server checks again). */
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      { to: '/admin/statistics', label: 'Statistics', icon: BarChart3, permission: 'analytics.view' },
    ],
  },
  {
    group: 'Sales',
    items: [
      { to: '/admin/pipeline', label: 'Sales pipeline', icon: KanbanSquare, permission: 'enquiries.view' },
      { to: '/admin/quotations', label: 'Quotations', icon: FileSignature, permission: 'enquiries.view' },
      { to: '/admin/bookings', label: 'Bookings', icon: CalendarDays, permission: 'enquiries.view' },
      { to: '/admin/referrals', label: 'Recommendations', icon: Gift, permission: 'enquiries.view' },
    ],
  },
  {
    group: 'Marketing',
    items: [
      { to: '/admin/ads', label: 'Advertising results', icon: Megaphone, permission: 'analytics.view' },
      { to: '/admin/newsletter', label: 'Newsletter', icon: Mail, permission: 'newsletter.manage' },
      { to: '/admin/events', label: 'Online workshops', icon: Presentation, permission: 'events.manage' },
    ],
  },
  {
    group: 'Customers',
    items: [
      { to: '/admin/customers', label: 'Customers', icon: Contact, permission: 'customers.manage' },
      { to: '/admin/support', label: 'Support tickets', icon: LifeBuoy, permission: 'support.manage' },
      { to: '/admin/whatsapp', label: 'WhatsApp chats', icon: MessageCircle, permission: 'whatsapp.manage' },
      { to: '/admin/ai-documents', label: 'AI documents', icon: BrainCircuit, permission: 'ai_documents.manage' },
    ],
  },
  {
    group: 'Inbox',
    items: [
      { to: '/admin/inbox/enquiries', label: 'Enquiries', icon: MessagesSquare, permission: 'enquiries.view' },
      { to: '/admin/inbox/quotes', label: 'Quote requests', icon: Receipt, permission: 'enquiries.view' },
      { to: '/admin/inbox/applications', label: 'Job applications', icon: Inbox, permission: 'applications.view' },
    ],
  },
  {
    group: 'Content',
    items: [
      { to: '/admin/content/products', label: 'Products', icon: Package, permission: 'products.manage' },
      { to: '/admin/content/services', label: 'Services', icon: Wrench, permission: 'services.manage' },
      { to: '/admin/content/industries', label: 'Industries', icon: Building2, permission: 'industries.manage' },
      { to: '/admin/content/projects', label: 'Projects', icon: FileText, permission: 'projects.manage' },
      { to: '/admin/content/posts', label: 'Insights', icon: Newspaper, permission: 'posts.manage' },
      { to: '/admin/content/jobs', label: 'Job positions', icon: Briefcase, permission: 'careers.manage' },
      { to: '/admin/content/help', label: 'Help articles', icon: BookOpen, permission: 'help.manage' },
      { to: '/admin/lists/team', label: 'Team', icon: UserRound, permission: 'team.manage' },
      { to: '/admin/lists/testimonials', label: 'Testimonials', icon: Quote, permission: 'testimonials.manage' },
      { to: '/admin/lists/clients', label: 'Clients', icon: Handshake, permission: 'clients.manage' },
      { to: '/admin/lists/plans', label: 'Pricing plans', icon: BadgeDollarSign, permission: 'products.manage' },
      { to: '/admin/categories', label: 'Categories', icon: Tags, permission: 'products.manage' },
      { to: '/admin/media', label: 'Media library', icon: Image, permission: 'media.manage' },
    ],
  },
  {
    group: 'Website',
    items: [
      { to: '/admin/pages', label: 'Pages', icon: FileStack, permission: 'pages.manage' },
      { to: '/admin/texts', label: 'Website texts', icon: Type, permission: 'pages.manage' },
      { to: '/admin/translations', label: 'Translations', icon: Languages, permission: 'pages.manage' },
      { to: '/admin/quiz', label: 'Product finder', icon: CircleHelp, permission: 'products.manage' },
      { to: '/admin/calculators', label: 'Calculators', icon: Calculator, permission: 'products.manage' },
      { to: '/admin/forms', label: 'Forms', icon: ClipboardList, permission: 'forms.manage' },
      { to: '/admin/menus', label: 'Menus', icon: ListTree, permission: 'menus.manage' },
      { to: '/admin/lists/redirects', label: 'Redirects', icon: Shuffle, permission: 'seo.manage' },
      { to: '/admin/settings', label: 'Settings', icon: Settings, permission: 'settings.manage' },
    ],
  },
  {
    group: 'Administration',
    items: [
      { to: '/admin/users', label: 'Users & roles', icon: Users, permission: 'users.manage' },
      { to: '/admin/activity', label: 'Activity log', icon: Activity, permission: 'activity.view' },
      { to: '/admin/backups', label: 'Backups', icon: DatabaseBackup, permission: 'backups.manage' },
    ],
  },
]

function Sidebar({ user, onNavigate }: { user: AdminUser; onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="flex h-full flex-col overflow-y-auto px-3 py-5">
      <Link to="/admin" onClick={onNavigate} className="mb-6 flex items-center gap-3 px-3 text-white">
        <span className="grid h-10 place-items-center rounded-lg bg-white px-2">
          <img src="/brand/dio-logo.webp" alt="" className="h-6 w-auto" />
        </span>
        <span className="font-display font-bold">DIO Admin</span>
      </Link>
      {NAV.map(({ group, items }) => {
        const visible = items.filter((i) => can(user, i.permission))
        if (visible.length === 0) return null
        return (
          <div key={group} className="mb-5">
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-widest text-white/40 uppercase">{group}</p>
            <ul className="space-y-0.5">
              {visible.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/admin'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-teal-600 text-white shadow' : 'text-white/70 hover:bg-white/5 hover:text-white'}`
                    }
                  >
                    <item.icon className="size-4.5 shrink-0" aria-hidden="true" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

export function AdminLayout({ user, children }: { user: AdminUser; children: ReactNode }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [drawerOn, setDrawerOn] = useState<string | null>(null)
  const drawerOpen = drawerOn === pathname

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOn(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  const signOut = async () => {
    await logout(qc)
    navigate('/admin/login')
  }

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <div className="hidden bg-navy-950 lg:block">
        <aside className="sticky top-0 h-dvh">
          <Sidebar user={user} />
        </aside>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-navy-950/60"
            onClick={() => setDrawerOn(null)}
          />
          <aside className="relative h-full w-72 bg-navy-950">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOn(null)}
              className="absolute top-4 right-3 grid size-9 place-items-center rounded-lg text-white hover:bg-white/10"
            >
              <X className="size-5" />
            </button>
            <Sidebar user={user} onNavigate={() => setDrawerOn(null)} />
          </aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawerOn(pathname)}
            className="grid size-10 place-items-center rounded-lg text-navy-800 hover:bg-surface lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="hidden items-center gap-1.5 text-sm font-medium text-muted hover:text-teal-700 sm:inline-flex"
          >
            <ExternalLink className="size-4" aria-hidden="true" /> View website
          </a>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-navy-800">{user.name}</p>
              <p className="text-xs text-muted capitalize">{user.roles.map((r) => r.replace(/_/g, ' ')).join(', ')}</p>
            </div>
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-full bg-navy-800 text-sm font-bold text-white"
            >
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-surface hover:text-navy-800"
            >
              <LogOut className="size-4" aria-hidden="true" /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>
        <main id="admin-main" className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
