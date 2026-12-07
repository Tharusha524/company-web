import { motion, useReducedMotion } from 'motion/react'

const ease = [0.22, 1, 0.36, 1] as const

const HIGHLIGHT =
  'animate-shimmer bg-linear-to-r from-teal-300 via-teal-500 to-teal-200 bg-size-[200%_auto] bg-clip-text text-transparent'

interface Part {
  text: string
  /** Highlighted parts get a gradient and sweep in as whole words (a gradient can't be split per letter). */
  highlight?: boolean
}

/**
 * Kinetic headline: plain words flip up letter by letter in 3D, highlighted words sweep in
 * behind a mask with a moving gradient, and letters lift when hovered. Screen readers get the
 * whole sentence; reduced motion shows it at once.
 */
export function KineticHeadline({ parts, delay = 0 }: { parts: Part[]; delay?: number }) {
  const reduce = useReducedMotion()
  const label = parts.map((p) => p.text).join(' ')

  if (reduce) {
    return (
      <span>
        {parts.map((p, i) => (
          <span key={i} className={p.highlight ? HIGHLIGHT : undefined}>
            {p.text}
            {i < parts.length - 1 && ' '}
          </span>
        ))}
      </span>
    )
  }

  const words = parts.flatMap((p) =>
    p.text
      .split(' ')
      .filter(Boolean)
      .map((word) => ({ word, highlight: !!p.highlight })),
  )
  // Delay of the first letter of each word, so letters run on smoothly across words.
  const starts: number[] = []
  words.reduce((count, { word }) => {
    starts.push(count)
    return count + word.length
  }, 0)

  return (
    <span aria-label={label} role="text" style={{ perspective: 900 }}>
      {words.map(({ word, highlight }, w) => {
        const space = w < words.length - 1 ? ' ' : ''
        const first = starts[w] ?? 0
        if (highlight) {
          return (
            <span key={w} aria-hidden="true">
              <motion.span
                className={`inline-block pb-[0.12em] ${HIGHLIGHT}`}
                initial={{ clipPath: 'inset(0 100% 0 0)', x: -24, filter: 'blur(8px)' }}
                animate={{ clipPath: 'inset(0 0% 0 0)', x: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none', clipPath: 'none' } }}
                transition={{ duration: 0.9, delay: delay + first * 0.028 + 0.1, ease }}
              >
                {word}
              </motion.span>
              {space}
            </span>
          )
        }
        return (
          <span key={w} aria-hidden="true">
            <span className="inline-block whitespace-nowrap" style={{ transformStyle: 'preserve-3d' }}>
              {[...word].map((ch, c) => (
                <motion.span
                  key={c}
                  className="inline-block origin-bottom"
                  initial={{ opacity: 0, rotateX: -95, y: '0.35em' }}
                  animate={{ opacity: 1, rotateX: 0, y: 0 }}
                  transition={{ duration: 0.75, delay: delay + (first + c) * 0.028, ease }}
                >
                  <span className="inline-block transition duration-300 ease-out hover:-translate-y-[0.08em] hover:text-teal-200">
                    {ch}
                  </span>
                </motion.span>
              ))}
            </span>
            {space}
          </span>
        )
      })}
    </span>
  )
}
