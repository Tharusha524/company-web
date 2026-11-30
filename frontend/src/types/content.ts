/** Types for the public content API (/api/v1). Mirrors backend PublicResource classes. */

export interface MediaVariant {
  url: string
  width: number | null
  format: string | null
}

export interface Media {
  url: string
  alt: string
  caption: string | null
  width: number | null
  height: number | null
  focal: { x: number; y: number }
  variants: MediaVariant[]
}

export interface GalleryImage extends Media {
  image_caption: string | null
}

export interface Seo {
  title: string
  description: string | null
  canonical_url: string | null
  noindex: boolean
  og_image: Media | null
}

export interface Category {
  name: string
  slug: string
}

export interface Faq {
  question: string
  answer: string
}

export interface Feature {
  title: string
  text?: string
  icon?: string
}

export interface ProductSummary {
  name: string
  slug: string
  tagline: string | null
  summary: string | null
  icon: string | null
  is_featured: boolean
  category: Category | null
  logo: Media | null
  image: Media | null
}

export interface ServiceSummary {
  title: string
  slug: string
  summary: string | null
  icon: string | null
  is_featured: boolean
  category: Category | null
  image: Media | null
}

export interface IndustrySummary {
  name: string
  slug: string
  summary: string | null
  icon: string | null
  image: Media | null
  /** Only present in list responses. */
  product_names?: string[]
}

export interface ProjectSummary {
  title: string
  slug: string
  client: string | null
  summary: string | null
  is_featured: boolean
  category: Category | null
  cover_image: Media | null
  published_at: string | null
}

export interface ProductDetail extends ProductSummary {
  body: string | null
  benefits: string[]
  features: Feature[]
  faqs: Faq[]
  demo_url: string | null
  video_url: string | null
  docs_url: string | null
  has_brochure?: boolean
  plans?: { name: string; price: string | null; period: 'one_time' | 'month' | 'year' | null; is_highlighted: boolean }[]
  gallery: GalleryImage[]
  services: ServiceSummary[]
  industries: IndustrySummary[]
  projects: ProjectSummary[]
  seo: Seo
}

export interface ServiceDetail extends ServiceSummary {
  body: string | null
  problems: string[]
  deliverables: string[]
  technologies: string[]
  faqs: Faq[]
  products: ProductSummary[]
  projects: ProjectSummary[]
  seo: Seo
}

export interface IndustryDetail extends IndustrySummary {
  body: string | null
  challenges: string[]
  services: ServiceSummary[]
  products: ProductSummary[]
  projects: ProjectSummary[]
  seo: Seo
}

export interface PageSection {
  type: string
  data: Record<string, unknown>
}

export interface Page {
  title: string
  slug: string
  template: string
  excerpt: string | null
  featured_image: Media | null
  sections: PageSection[]
  updated_at: string | null
  seo: Seo
}

export interface MenuItem {
  label: string
  url: string | null
  open_in_new_tab: boolean
  children: MenuItem[]
}

export type Settings = Record<string, unknown>

export interface Cta {
  label: string
  url: string
}

export interface ProjectDetail extends ProjectSummary {
  challenge: string | null
  objectives: string | null
  solution: string | null
  implementation: string | null
  results: string | null
  technologies: string[]
  gallery: GalleryImage[]
  services: ServiceSummary[]
  products: ProductSummary[]
  industries: IndustrySummary[]
  seo: Seo
}

export interface PostSummary {
  title: string
  slug: string
  excerpt: string | null
  reading_minutes: number | null
  is_featured: boolean
  published_at: string | null
  author: { name: string } | null
  category: Category | null
  tags: Category[]
  cover_image: Media | null
}

export interface PostDetail extends PostSummary {
  body: string | null
  updated_at: string | null
  seo: Seo
}

export interface JobSummary {
  title: string
  slug: string
  department: string | null
  location: string | null
  employment_type: string
  summary: string | null
  closing_date: string | null
  published_at: string | null
}

export interface JobDetail extends JobSummary {
  description: string | null
  requirements: string | null
  seo: Seo
}

export interface TeamMember {
  name: string
  role: string
  bio: string | null
  is_leadership: boolean
  photo: Media | null
  social_links: { label?: string; url: string }[]
}

export interface Paginated<T> {
  data: T[]
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}

export interface SearchResult {
  title: string
  text: string | null
  url: string
}

export interface SearchResponse {
  data: Record<'products' | 'services' | 'industries' | 'projects' | 'insights' | 'help' | 'pages', SearchResult[]>
  meta: { query: string; total: number }
}
