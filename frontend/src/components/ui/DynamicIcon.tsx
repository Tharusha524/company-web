import { Box, type LucideProps } from 'lucide-react'
import { ICONS } from './icons'

export function DynamicIcon({ icon, ...props }: { icon: string | null | undefined } & LucideProps) {
  const Icon = (icon && ICONS[icon]) || Box
  return <Icon aria-hidden="true" {...props} />
}
