import { motion } from 'motion/react'
import type { ReactNode } from 'react'

interface Part {
  text: string
  className?: string
}

/** Reveals a headline word by word (fade + rise + de-blur). Screen readers get the full sentence at once. */
export function SplitWords({ parts, delay = 0, stagger = 0.07 }: { parts: Part[]; delay?: number; stagger?: number }) {
  const words: { word: string; className?: string }[] = parts.flatMap((p) =>
    p.text.split(' ').filter(Boolean).map((word) => ({ word, className: p.className })),
  )
  const label = parts.map((p) => p.text).join(' ')

  return (
    <span aria-label={label} role="text">
      {words.map(({ word, className }, i): ReactNode => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className={`inline-block ${className ?? ''}`}
            initial={{ y: '0.6em', opacity: 0, filter: 'blur(10px)' }}
            animate={{ y: 0, opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
            transition={{ duration: 0.8, delay: delay + i * stagger, ease: [0.22, 1, 0.36, 1] }}
          >
            {word}
          </motion.span>
          {i < words.length - 1 && ' '}
        </span>
      ))}
    </span>
  )
}
