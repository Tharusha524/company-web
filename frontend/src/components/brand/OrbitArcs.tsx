import { motion } from 'motion/react'

/**
 * Signature brand motif taken from the DIO logo: open orbit arcs.
 * Pure SVG, decorative only, slow rotation (disabled for reduced motion).
 */
export function OrbitArcs({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  const navy = tone === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(26,56,87,0.12)'
  return (
    <svg viewBox="0 0 600 600" className={className} aria-hidden="true" fill="none">
      <motion.g
        style={{ originX: 0.5, originY: 0.5 }}
        animate={{ rotate: 360 }}
        transition={{ duration: 90, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="300" cy="300" r="270" stroke="#28A2A2" strokeWidth="2" strokeDasharray="520 1180" strokeLinecap="round" opacity="0.7" />
        <circle cx="300" cy="300" r="270" stroke={navy} strokeWidth="1" />
      </motion.g>
      <motion.g
        style={{ originX: 0.5, originY: 0.5 }}
        animate={{ rotate: -360 }}
        transition={{ duration: 120, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="300" cy="300" r="200" stroke="#329A9A" strokeWidth="14" strokeDasharray="300 960" strokeLinecap="round" opacity="0.35" />
        <circle cx="300" cy="300" r="200" stroke={navy} strokeWidth="1" />
      </motion.g>
      <circle cx="300" cy="300" r="130" stroke={navy} strokeWidth="1" strokeDasharray="4 8" />
    </svg>
  )
}
