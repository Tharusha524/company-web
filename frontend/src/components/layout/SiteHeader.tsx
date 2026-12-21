import { Menu as MenuIcon, Search, X } from 'lucide-react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Magnetic } from '@/components/motion/Magnetic'
import { LanguageButtons, LanguageMenu } from './LanguageSwitcher'
import { useCareers, useDemoHref, useMenu, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'
import type { MenuItem } from '@/types/content'

/** Used only until the CMS menu has loaded (or if it fails), so navigation is never missing. */
const FALLBACK_NAV: MenuItem[] = [
  { label: 'Products', url: '/products', open_in_new_tab: false, children: [] },
  { label: 'Services', url: '/services', open_in_new_tab: false, children: [] },
  { label: 'Contact', url: '/contact', open_in_new_tab: false, children: [] },
]

function NavItemLink({
  item,
  className,
  onNavigate,
}: {
  item: MenuItem
  className: (active: boolean) => string
  onNavigate?: () => void
}) {
  if (!item.url) return null
  if (/^https?:/.test(item.url)) {
    return (
      <a
        href={item.url}
        target={item.open_in_new_tab ? '_blank' : undefined}
        rel={item.open_in_new_tab ? 'noopener noreferrer' : undefined}
        className={className(false)}
      >
        {item.label}
      </a>
    )
  }
  return (
    <NavLink to={item.url} onClick={onNavigate} className={({ isActive }) => className(isActive)}>
      {item.url === '/agent' && (
        <span
          aria-hidden="true"
          className="mr-2 inline-block size-2 animate-pulse rounded-full bg-cyan-300 align-middle shadow-[0_0_10px_rgba(103,232,249,0.9)]"
        />
      )}
      {item.label}
    </NavLink>
  )
}

/** Adds "Agent mode" at the end while the assistant is on, unless the admin added it or switched this off. */
function withAgent(items: MenuItem[], label: string, settings: Record<string, unknown> | undefined): MenuItem[] {
  const on = settings && settings['assistant.enabled'] !== false && settings['menus.auto_agent'] !== false
  if (!on || items.some((i) => i.url?.startsWith('/agent'))) return items
  return [...items, { label, url: '/agent', open_in_new_tab: false, children: [] }]
}

/**
 * Adds "Careers" (before Contact) while jobs are open, unless the admin already put it in
 * the menu or switched this off in Settings. The page itself always exists.
 */
function useNavItems(): MenuItem[] {
  const t = useText()
  const { data: settings } = useSettings()
  return withAgent(useCareerItems(), t('nav.agent'), settings)
}

function useCareerItems(): MenuItem[] {
  const t = useText()
  const { data: menu } = useMenu('header')
  const { data: settings } = useSettings()
  const auto = settings?.['menus.auto_careers'] !== false
  const { data: jobs } = useCareers({ enabled: auto })
  const items = menu && menu.length > 0 ? menu : FALLBACK_NAV
  const hasCareers = items.some((i) => i.url?.startsWith('/careers'))
  if (!auto || hasCareers || !jobs || jobs.length === 0) return items

  const careers: MenuItem = { label: t('nav.careers'), url: '/careers', open_in_new_tab: false, children: [] }
  const contact = items.findIndex((i) => i.url === '/contact')
  return contact === -1 ? [...items, careers] : [...items.slice(0, contact), careers, ...items.slice(contact)]
}

export function SiteHeader() {
  const items = useNavItems()
  const demoHref = useDemoHref()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  const location = useLocation()
  // The menu belongs to the page it was opened on, so any navigation closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === location.pathname
  const setOpen = (value: boolean | ((v: boolean) => boolean)) =>
    setOpenOn((typeof value === 'function' ? value(open) : value) ? location.pathname : null)
  const panelId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)

  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 24))

  // Escape closes; body scroll is locked while open.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenOn(null)
        toggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open])

  const solid = scrolled || open

  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ${
        solid
          ? 'border-b border-white/10 bg-navy-950/90 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <a
        href="#main"
        className="sr-only rounded-md bg-[#0f2236] px-4 py-2 font-semibold text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[70]"
      >
        Skip to content
      </a>

      <div className="relative mx-auto flex h-20 max-w-(--container-content) items-center justify-between px-6">
        <Link to="/" className="group flex items-center gap-3 rounded-xl text-white" aria-label="DIO Solutions — home">
          <span className="grid h-11 place-items-center rounded-xl bg-white px-2.5 shadow-lg shadow-teal-500/20 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
            <img src="/brand/dio-logo.webp" alt="" width={44} height={30} className="h-7 w-auto" />
          </span>
          <span className="font-display text-lg font-bold">DIO Solutions</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul
            className="flex gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm font-medium text-white/75"
            onPointerLeave={() => setHovered(null)}
          >
            {items.map((item, i) => (
              <li key={`${item.label}-${i}`} className="relative" onPointerEnter={() => setHovered(i)}>
                {hovered === i && (
                  <motion.span
                    layoutId="nav-hover"
                    className="absolute inset-0 rounded-full bg-white/10"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                <NavItemLink
                  item={item}
                  className={(active) =>
                    `relative block rounded-full px-4 py-2 transition-colors hover:text-white ${active ? 'text-white' : ''}`
                  }
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <LanguageMenu />
          <Link
            to="/search"
            aria-label="Search"
            className="grid size-11 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            <Search className="size-5" />
          </Link>
          <Magnetic strength={0.2}>
            <Link
              to={demoHref}
              className="group relative inline-flex items-center overflow-hidden rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
              />
              <span className="relative">Book a demo</span>
            </Link>
          </Magnetic>
        </div>

        <Link
          to="/search"
          aria-label="Search"
          className="ml-auto mr-1 grid size-11 place-items-center rounded-lg text-white transition hover:bg-white/10 lg:hidden"
        >
          <Search className="size-5" />
        </Link>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
          className="grid size-11 place-items-center rounded-lg text-white transition hover:bg-white/10 lg:hidden"
        >
          {open ? <X className="size-6" /> : <MenuIcon className="size-6" />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.nav
            id={panelId}
            aria-label="Mobile"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-full h-[calc(100dvh-5rem)] overflow-y-auto border-t border-white/10 bg-navy-950/95 px-6 pt-6 pb-10 lg:hidden"
          >
            <ul className="space-y-1">
              {items.map((item, i) => (
                <motion.li
                  key={`${item.label}-${i}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i }}
                >
                  <NavItemLink
                    item={item}
                    onNavigate={() => setOpen(false)}
                    className={(active) =>
                      `block rounded-xl px-4 py-4 font-display text-xl font-semibold transition ${active ? 'bg-white/10 text-teal-300' : 'text-white hover:bg-white/5'}`
                    }
                  />
                </motion.li>
              ))}
            </ul>
            <div className="mt-6">
              <LanguageButtons />
            </div>
            <Link
              to={demoHref}
              className="mt-6 block rounded-full bg-teal-600 px-6 py-4 text-center font-semibold text-white"
            >
              Book a demo
            </Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
