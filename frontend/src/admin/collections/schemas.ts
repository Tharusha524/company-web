/** Field configuration for the simple admin lists (mirrors backend CollectionController rules). */

export type CollectionKey =
  | 'team'
  | 'plans'
  | 'clients'
  | 'testimonials'
  | 'product-categories'
  | 'service-categories'
  | 'project-categories'
  | 'post-categories'
  | 'tags'
  | 'redirects'

export interface CField {
  name: string
  label: string
  kind: 'text' | 'textarea' | 'media' | 'checkbox' | 'number' | 'url' | 'links' | 'slug' | 'select' | 'product'
  translatable?: boolean
  required?: boolean
  max?: number
  help?: string
  options?: { value: string; label: string }[]
  slugFrom?: string
  /** Value for a new item. */
  default?: unknown
}

export interface CollectionSchema {
  key: CollectionKey
  title: string
  singular: string
  subtitle: string
  titleField: string
  translatableTitle?: boolean
  fields: CField[]
}

const category = (key: CollectionKey, title: string, singular: string): CollectionSchema => ({
  key,
  title,
  singular,
  subtitle: 'Used to group and filter items on the website.',
  titleField: 'name',
  translatableTitle: true,
  fields: [
    { name: 'name', label: 'Name', kind: 'text', translatable: true, required: true, max: 120 },
    { name: 'slug', label: 'Web address', kind: 'slug', required: true, slugFrom: 'name', help: 'Lowercase letters, numbers and hyphens.' },
    // Tags are listed by name and have no order number.
    ...(key === 'tags' ? [] : [{ name: 'sort_order', label: 'Order', kind: 'number' } as const]),
  ],
})

export const COLLECTIONS: Record<CollectionKey, CollectionSchema> = {
  plans: {
    key: 'plans',
    title: 'Pricing plans',
    singular: 'pricing plan',
    subtitle: 'Packages shown on the Pricing page and on each product page. Leave the price empty to show “Contact us”.',
    titleField: 'name',
    translatableTitle: true,
    fields: [
      { name: 'product_id', label: 'Product', kind: 'product', required: true },
      { name: 'name', label: 'Plan name', kind: 'text', translatable: true, required: true, max: 80, help: 'e.g. Starter, Business, Enterprise' },
      { name: 'price_label', label: 'Price', kind: 'text', translatable: true, max: 60, help: 'Written as it should appear, e.g. “LKR 25,000” or “From LKR 4,500”.' },
      {
        name: 'period',
        label: 'Paid',
        kind: 'select',
        options: [
          { value: '', label: '(not shown)' },
          { value: 'one_time', label: 'One-time' },
          { value: 'month', label: 'Per month' },
          { value: 'year', label: 'Per year' },
        ],
      },
      { name: 'description', label: 'Short description', kind: 'textarea', translatable: true, max: 300 },
      { name: 'features', label: 'What is included', kind: 'textarea', translatable: true, max: 2000, help: 'One item per line.' },
      { name: 'is_highlighted', label: 'Highlight as “Most popular”', kind: 'checkbox' },
      { name: 'is_visible', label: 'Show on the website', kind: 'checkbox', default: true },
      { name: 'sort_order', label: 'Order', kind: 'number' },
    ],
  },
  team: {
    key: 'team',
    title: 'Team',
    singular: 'team member',
    subtitle: 'People shown on the About page. Only add approved names, photos and biographies.',
    titleField: 'name',
    fields: [
      { name: 'name', label: 'Full name', kind: 'text', required: true, max: 150 },
      { name: 'role', label: 'Job title', kind: 'text', translatable: true, required: true, max: 120 },
      { name: 'bio', label: 'Short biography', kind: 'textarea', translatable: true, max: 1500 },
      { name: 'photo_id', label: 'Photo', kind: 'media' },
      { name: 'social_links', label: 'Profiles', kind: 'links', help: 'e.g. LinkedIn. Links must start with https://' },
      { name: 'is_leadership', label: 'Leadership', kind: 'checkbox', help: 'Shown first.' },
      { name: 'is_visible', label: 'Show on website', kind: 'checkbox' },
      { name: 'sort_order', label: 'Order', kind: 'number' },
    ],
  },
  testimonials: {
    key: 'testimonials',
    title: 'Testimonials',
    singular: 'testimonial',
    subtitle: 'Shown only after approval AND with the customer’s recorded consent. Changing an approved quote sends it back for approval.',
    titleField: 'author_name',
    fields: [
      { name: 'quote', label: 'Quote (exact words, approved by the customer)', kind: 'textarea', translatable: true, required: true, max: 1500 },
      { name: 'author_name', label: 'Customer name', kind: 'text', required: true, max: 191 },
      { name: 'author_title', label: 'Job title', kind: 'text', translatable: true, max: 191 },
      { name: 'company_name', label: 'Company', kind: 'text', max: 191 },
      { name: 'photo_id', label: 'Photo', kind: 'media' },
      { name: 'consent_obtained', label: 'Customer consent recorded', kind: 'checkbox', help: 'Required before approval. Keep the written consent on file.' },
      { name: 'is_visible', label: 'Show on website (after approval)', kind: 'checkbox' },
      { name: 'sort_order', label: 'Order', kind: 'number' },
    ],
  },
  clients: {
    key: 'clients',
    title: 'Clients & partners',
    singular: 'client',
    subtitle: 'Logos are shown only with written permission from the client.',
    titleField: 'name',
    fields: [
      { name: 'name', label: 'Client name', kind: 'text', required: true, max: 191 },
      { name: 'logo_id', label: 'Logo', kind: 'media' },
      { name: 'website_url', label: 'Website', kind: 'url' },
      { name: 'display_permission', label: 'Written permission to show the logo', kind: 'checkbox' },
      { name: 'is_visible', label: 'Show on website', kind: 'checkbox', help: 'Needs written permission.' },
      { name: 'sort_order', label: 'Order', kind: 'number' },
    ],
  },
  'product-categories': category('product-categories', 'Product categories', 'category'),
  'service-categories': category('service-categories', 'Service categories', 'category'),
  'project-categories': category('project-categories', 'Project categories', 'category'),
  'post-categories': category('post-categories', 'Article categories', 'category'),
  tags: category('tags', 'Article tags', 'tag'),
  redirects: {
    key: 'redirects',
    title: 'Redirects',
    singular: 'redirect',
    subtitle: 'Send visitors (and search engines) from an old address to a new one. Changing a published web address adds one automatically.',
    titleField: 'from_path',
    fields: [
      { name: 'from_path', label: 'Old address', kind: 'text', required: true, help: 'Starts with /, e.g. /old-page' },
      { name: 'to_path', label: 'New address', kind: 'text', required: true, help: 'A page on this site (/products/bizos) or a full https:// link' },
      {
        name: 'status_code',
        label: 'Type',
        kind: 'select',
        options: [
          { value: '301', label: 'Permanent (301) — recommended' },
          { value: '302', label: 'Temporary (302)' },
        ],
      },
      { name: 'is_active', label: 'Active', kind: 'checkbox' },
    ],
  },
}
