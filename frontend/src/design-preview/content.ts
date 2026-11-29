import {
  Building2,
  ChartLine,
  Dumbbell,
  Headset,
  Layers,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

/**
 * DESIGN PREVIEW CONTENT — DRAFT.
 * Company details are confirmed by DIO Solutions.
 * Product descriptions and marketing text are drafts for approval.
 * In Phase 6 all of this moves to the CMS database.
 */

export const company = {
  name: 'DIO Solutions',
  tagline: 'Digitalize Your Industry Operations',
  phone: '+94 77 791 2897',
  phoneHref: 'tel:+94777912897',
  email: 'diosolutionssl@gmail.com',
  website: 'dio.lk',
  address: 'D/123, Katuwangolla, Minuwangamuwa, Hettimulla',
}

export interface Product {
  slug: string
  name: string
  summary: string
  icon: LucideIcon
}

export const products: Product[] = [
  {
    slug: 'erp',
    name: 'ERP System',
    summary: 'Bring finance, inventory, purchasing and sales together in one connected system.',
    icon: Building2,
  },
  {
    slug: 'supermarket-pos',
    name: 'Supermarket POS',
    summary: 'A point-of-sale system built for supermarkets, with a fast checkout experience.',
    icon: ShoppingCart,
  },
  {
    slug: 'retail-pos',
    name: 'Retail POS + Mobile App',
    summary: 'Point-of-sale for retail shops, with a mobile app to follow your business anywhere.',
    icon: Smartphone,
  },
  {
    slug: 'bizos',
    name: 'BizOS',
    summary: 'See your daily business KPIs in one clear dashboard and act on them sooner.',
    icon: ChartLine,
  },
  {
    slug: 'payroll',
    name: 'Payroll System',
    summary: 'Calculate and manage staff salaries, allowances and deductions in one place.',
    icon: Wallet,
  },
  {
    slug: 'gym',
    name: 'Gym Management System',
    summary: 'Manage members, memberships, payments and daily gym operations.',
    icon: Dumbbell,
  },
]

export const industries = [
  { name: 'Supermarkets', text: 'Checkout, stock and daily sales visibility.', products: ['Supermarket POS', 'BizOS'], icon: ShoppingCart },
  { name: 'Retail shops', text: 'Simple billing with your business in your pocket.', products: ['Retail POS + Mobile App'], icon: Store },
  { name: 'Gyms & fitness', text: 'Members, renewals and payments under control.', products: ['Gym Management System'], icon: Dumbbell },
  { name: 'Growing companies', text: 'Operations, people and performance connected.', products: ['ERP System', 'Payroll System', 'BizOS'], icon: Users },
]

/** Matches the company's real services: on-site requirements → development → training & handover. */
export const process = [
  { title: 'Visit & understand', text: 'Our team visits your business and gathers your real requirements on site.' },
  { title: 'Develop & customize', text: 'We build and adapt the system to match exactly what we gathered with you.' },
  { title: 'Train your team', text: 'Our team trains your staff with practical, hands-on sessions.' },
  { title: 'Go live & support', text: 'We hand over the system and stay with you with support and updates.' },
]

export const reasons = [
  { title: 'One connected product family', text: 'POS, ERP, payroll and KPIs designed to work together.', icon: Layers },
  { title: 'Built around daily operations', text: 'Software shaped by how counters, offices and teams really work.', icon: Workflow },
  { title: 'One team, start to finish', text: 'The same team visits you, builds your system, trains your staff and supports you after.', icon: Headset },
  { title: 'Secure by design', text: 'Role-based access and careful handling of your business data.', icon: ShieldCheck },
]

export const navItems = ['Products', 'Industries', 'About', 'Insights', 'Contact']
