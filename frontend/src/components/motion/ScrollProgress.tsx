import { motion, useScroll, useSpring } from 'motion/react'

/** Thin brand-coloured reading progress bar at the very top of the page. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 })

  return (
    <motion.div
      aria-hidden="true"
      className="will-change-transform fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-linear-to-r from-teal-400 via-teal-500 to-teal-600"
      style={{ scaleX }}
    />
  )
}
