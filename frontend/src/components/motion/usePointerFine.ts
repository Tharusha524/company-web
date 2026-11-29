import { useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'

/**
 * True only on devices with a precise pointer (mouse/trackpad) and no reduced-motion
 * preference. Pointer-driven effects (tilt, spotlight, magnetic) are skipped otherwise,
 * which also saves battery on phones.
 */
export function useRichPointerEffects(): boolean {
  const reduce = useReducedMotion()
  const [fine, setFine] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)')
    const update = () => setFine(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  return fine && !reduce
}
