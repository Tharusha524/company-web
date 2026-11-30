import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useLocation } from 'react-router'

const ease = [0.76, 0, 0.24, 1] as const

/**
 * Animated mask transition between pages: when the path changes, a navy curtain with a
 * glowing teal edge and the DIO mark wipes up and off the new page. It never blocks
 * clicks, is skipped on the first load, on same-page changes (search, #hash) and for
 * reduced motion.
 */
export function PageTransition() {
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const [prevPath, setPrevPath] = useState(pathname)
  const [run, setRun] = useState(0)

  // Start a new wipe when the path changes (React's "adjust state during render" pattern).
  if (pathname !== prevPath) {
    setPrevPath(pathname)
    if (!reduce) setRun((r) => r + 1)
  }

  return (
    <AnimatePresence>
      {run > 0 && (
        <motion.div
          key={run}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[70]"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          animate={{ clipPath: 'inset(0% 0% 100% 0%)' }}
          transition={{ duration: 0.75, ease, delay: 0.05 }}
          onAnimationComplete={() => setRun(0)}
        >
          <div className="absolute inset-0 bg-navy-950" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-teal-600/40 via-teal-700/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-teal-300 shadow-[0_0_30px_6px_rgba(79,192,191,0.7)]" />
          <motion.img
            src="/brand/dio-logo.webp"
            alt=""
            className="absolute top-1/2 left-1/2 w-28 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-3 shadow-[0_0_60px_rgba(40,162,162,0.6)]"
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.35, ease }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
