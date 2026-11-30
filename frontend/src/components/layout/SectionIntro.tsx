import { motion } from 'motion/react'
import { Reveal } from '@/components/motion/Reveal'

const ease = [0.22, 1, 0.36, 1] as const

/** Eyebrow + heading used at the top of every section. */
export function SectionIntro({
  eyebrow,
  title,
  text,
  dark = true,
  center = false,
  as: Heading = 'h2',
}: {
  eyebrow?: string
  title: string
  text?: string | null
  dark?: boolean
  center?: boolean
  as?: 'h1' | 'h2'
}) {
  return (
    <Reveal className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && (
        <p
          className={`inline-flex items-center gap-3 text-sm font-semibold tracking-widest uppercase ${dark ? 'text-teal-400' : 'text-teal-400'}`}
        >
          <motion.span
            aria-hidden="true"
            className="h-px bg-current"
            initial={{ width: 0 }}
            whileInView={{ width: 32 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
          />
          {eyebrow}
        </p>
      )}
      <Heading
        className={`mt-4 font-display text-3xl font-bold tracking-tight text-balance sm:text-[2.75rem] sm:leading-[1.1] ${dark ? 'text-white' : 'text-white'}`}
      >
        {title}
      </Heading>
      {text && <p className={`mt-4 text-lg leading-relaxed ${dark ? 'text-white/70' : 'text-white/60'}`}>{text}</p>}
    </Reveal>
  )
}
