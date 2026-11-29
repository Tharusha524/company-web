import { Menu, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState } from 'react'
import { navItems } from './content'

/** Accessible mobile navigation drawer shared by both concepts. */
export function MobileMenu({ dark = false }: { dark?: boolean }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((v) => !v)}
        className={`grid size-11 place-items-center rounded-md ${dark ? 'text-white hover:bg-white/10' : 'text-navy-800 hover:bg-navy-800/5'}`}
      >
        {open ? <X className="size-6" /> : <Menu className="size-6" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.nav
            id={panelId}
            aria-label="Mobile"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-x-0 top-full border-t border-line bg-white px-6 py-4 shadow-lift"
          >
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item}>
                  <a href="#" className="block rounded-md px-3 py-3 font-medium text-navy-800 hover:bg-surface">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
            <a href="#contact" className="mt-3 block rounded-md bg-navy-800 px-4 py-3 text-center font-semibold text-white">
              Book a demo
            </a>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  )
}
