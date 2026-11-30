/**
 * Editor configuration for each content type. Mirrors backend App\Admin\ContentTypes
 * (the server validates everything again — this only drives the form).
 */

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'rich'
  | 'list'
  | 'features'
  | 'faqs'
  | 'icon'
  | 'media'
  | 'url'
  | 'tags'
  | 'select'
  | 'date'
  | 'number'
  | 'checkbox'
  | 'relation'
  | 'pick'
  | 'pickMany'

export interface FieldDef {
  name: string
  label: string
  kind: FieldKind
  translatable?: boolean
  required?: boolean
  max?: number
  help?: string
  options?: { value: string; label: string }[]
  relation?: ContentKey
  /** For pick/pickMany: an admin collection (categories, clients, tags). */
  collection?: 'products' | 'product-categories' | 'service-categories' | 'project-categories' | 'post-categories' | 'clients' | 'tags'
  rows?: number
}

export type ContentKey = 'products' | 'services' | 'industries' | 'projects' | 'posts' | 'jobs' | 'help'

export interface ContentSchema {
  key: ContentKey
  label: string
  singular: string
  titleField: string
  publicPath: string
  main: FieldDef[]
  side: FieldDef[]
  relations: FieldDef[]
}

const t = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, kind: 'text', translatable: true, ...extra })
const area = (name: string, label: string, max: number, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, kind: 'textarea', translatable: true, max, ...extra })
const rich = (name = 'body', label = 'Main content'): FieldDef => ({ name, label, kind: 'rich', translatable: true })
const list = (name: string, label: string, help?: string): FieldDef => ({ name, label, kind: 'list', translatable: true, help })
const media = (name: string, label: string, help?: string): FieldDef => ({ name, label, kind: 'media', help })
const rel = (name: ContentKey, label: string): FieldDef => ({ name, label, kind: 'relation', relation: name })
const icon: FieldDef = { name: 'icon', label: 'Icon', kind: 'icon' }
const featured: FieldDef = { name: 'is_featured', label: 'Featured', kind: 'checkbox', help: 'Highlight this item on the website.' }

export const SCHEMAS: Record<ContentKey, ContentSchema> = {
  products: {
    key: 'products',
    label: 'Products',
    singular: 'product',
    titleField: 'name',
    publicPath: '/products',
    main: [
      t('name', 'Product name', { required: true, max: 191 }),
      t('tagline', 'Tagline', { max: 191, help: 'One short line shown under the name.' }),
      area('summary', 'Summary', 500, { help: 'Shown on cards and in search results.' }),
      rich(),
      { name: 'features', label: 'Features', kind: 'features', translatable: true },
      list('benefits', 'Benefits'),
      { name: 'faqs', label: 'Frequently asked questions', kind: 'faqs', translatable: true },
      { name: 'demo_url', label: 'Demo link', kind: 'url' },
      { name: 'video_url', label: 'Video link', kind: 'url' },
      { name: 'docs_url', label: 'Documentation link', kind: 'url' },
    ],
    side: [{ name: 'product_category_id', label: 'Category', kind: 'pick', collection: 'product-categories' }, icon, media('logo_id', 'Product logo'), media('image_id', 'Main image'), { ...media('brochure_id', 'Brochure (PDF)'), help: 'Visitors leave their details to download it. Upload the PDF in the Media library first.' }, featured],
    relations: [rel('services', 'Related services'), rel('industries', 'Industries'), rel('projects', 'Projects')],
  },
  services: {
    key: 'services',
    label: 'Services',
    singular: 'service',
    titleField: 'title',
    publicPath: '/services',
    main: [
      t('title', 'Service name', { required: true, max: 191 }),
      area('summary', 'Summary', 500),
      rich(),
      list('problems', 'Problems we solve'),
      list('deliverables', 'What the customer receives'),
      { name: 'technologies', label: 'Technologies', kind: 'tags' },
      { name: 'faqs', label: 'Frequently asked questions', kind: 'faqs', translatable: true },
    ],
    side: [{ name: 'service_category_id', label: 'Category', kind: 'pick', collection: 'service-categories' }, icon, media('image_id', 'Image'), featured],
    relations: [rel('products', 'Products'), rel('industries', 'Industries'), rel('projects', 'Projects')],
  },
  industries: {
    key: 'industries',
    label: 'Industries',
    singular: 'industry',
    titleField: 'name',
    publicPath: '/industries',
    main: [t('name', 'Industry name', { required: true, max: 191 }), area('summary', 'Summary', 500), rich(), list('challenges', 'Industry challenges')],
    side: [icon, media('image_id', 'Image')],
    relations: [rel('products', 'Recommended products'), rel('services', 'Services'), rel('projects', 'Projects')],
  },
  projects: {
    key: 'projects',
    label: 'Projects',
    singular: 'project',
    titleField: 'title',
    publicPath: '/projects',
    main: [
      t('title', 'Project title', { required: true, max: 191 }),
      t('client_display_name', 'Client description', { max: 191, help: 'e.g. “A supermarket chain in Kandy”. Shown instead of the real name unless permission is given.' }),
      area('summary', 'Summary', 500),
      area('challenge', 'The challenge', 10000, { rows: 5 }),
      area('objectives', 'Objectives', 10000, { rows: 4 }),
      area('solution', 'Our solution', 10000, { rows: 5 }),
      area('implementation', 'Implementation', 10000, { rows: 4 }),
      area('results', 'Results', 10000, { rows: 4, help: 'Only verified results.' }),
      { name: 'technologies', label: 'Technologies', kind: 'tags' },
    ],
    side: [
      { name: 'project_category_id', label: 'Category', kind: 'pick', collection: 'project-categories' },
      { name: 'client_id', label: 'Client', kind: 'pick', collection: 'clients', help: 'The real name is shown only if the client gave permission and “Show client name” is ticked.' },
      { name: 'show_client_name', label: 'Show client name', kind: 'checkbox' },
      media('cover_image_id', 'Cover image'),
      featured,
    ],
    relations: [rel('products', 'Products used'), rel('services', 'Services'), rel('industries', 'Industries')],
  },
  help: {
    key: 'help',
    label: 'Help articles',
    singular: 'help article',
    titleField: 'title',
    publicPath: '/help',
    main: [
      t('title', 'Title', { required: true, max: 191, help: 'Write it as the customer would ask, e.g. “How to print the daily sales report”.' }),
      area('summary', 'Summary', 500, { help: 'One or two sentences shown in the help centre list.' }),
      rich('body', 'Step-by-step guide'),
      { name: 'video_url', label: 'Video link (YouTube or Vimeo)', kind: 'url' },
    ],
    side: [{ name: 'product_id', label: 'Product', kind: 'pick', collection: 'products' }, featured],
    relations: [],
  },
  posts: {
    key: 'posts',
    label: 'Insights',
    singular: 'article',
    titleField: 'title',
    publicPath: '/insights',
    main: [t('title', 'Title', { required: true, max: 191 }), area('excerpt', 'Excerpt', 500, { help: 'Short introduction shown on article cards.' }), rich('body', 'Article')],
    side: [
      { name: 'post_category_id', label: 'Category', kind: 'pick', collection: 'post-categories' },
      { name: 'tags', label: 'Tags', kind: 'pickMany', collection: 'tags' },
      media('cover_image_id', 'Cover image'),
      { name: 'reading_minutes', label: 'Reading time (minutes)', kind: 'number' },
      featured,
    ],
    relations: [],
  },
  jobs: {
    key: 'jobs',
    label: 'Job positions',
    singular: 'job position',
    titleField: 'title',
    publicPath: '/careers',
    main: [
      t('title', 'Job title', { required: true, max: 191 }),
      area('summary', 'Summary', 500),
      area('description', 'About the role', 20000, { rows: 8 }),
      area('requirements', 'What we are looking for', 20000, { rows: 8 }),
    ],
    side: [
      { name: 'department', label: 'Department', kind: 'text' },
      { name: 'location', label: 'Location', kind: 'text' },
      {
        name: 'employment_type',
        label: 'Employment type',
        kind: 'select',
        required: true,
        options: [
          { value: 'full_time', label: 'Full-time' },
          { value: 'part_time', label: 'Part-time' },
          { value: 'contract', label: 'Contract' },
          { value: 'internship', label: 'Internship' },
        ],
      },
      { name: 'closing_date', label: 'Closing date', kind: 'date', help: 'The role disappears from the website after this date.' },
    ],
    relations: [],
  },
}

export const ICON_OPTIONS = ['Building2', 'ChartLine', 'Code', 'Dumbbell', 'GraduationCap', 'Headset', 'Layers', 'LifeBuoy', 'MapPin', 'ShieldCheck', 'ShoppingCart', 'Smartphone', 'Sparkles', 'Store', 'Users', 'Wallet', 'Workflow']

/** "Payroll System" → "payroll-system" */
export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
