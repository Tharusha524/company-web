import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/** Reveals a screenshot with a soft "wipe" (clip-path) and lift as it scrolls into view. */
export function ImageReveal({ children, className = '', delay = 0, from = 'bottom' }: { children: ReactNode; className?: string; delay?: number; from?: 'bottom' | 'left' | 'right' }) {
  const hidden = from === 'left' ? 'inset(0% 100% 0% 0% round 24px)' : from === 'right' ? 'inset(0% 0% 0% 100% round 24px)' : 'inset(100% 0% 0% 0% round 24px)'
  return (
    <motion.div
      className={className}
      initial={{ clipPath: hidden, y: 40, opacity: 0.4 }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 24px)', y: 0, opacity: 1 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 1.1, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
