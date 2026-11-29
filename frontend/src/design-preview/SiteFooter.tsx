import { Globe, Mail, MapPin, Phone } from 'lucide-react'
import { company, products } from './content'

const currentYear = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="bg-navy-950 text-white/70">
      <div className="mx-auto grid max-w-(--container-content) gap-10 px-6 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="inline-flex rounded-lg bg-white p-2">
            <img src="/brand/dio-logo.webp" alt="DIO Solutions" width={88} height={60} className="h-10 w-auto" />
          </div>
          <p className="text-sm leading-relaxed">{company.tagline}. Business software for retail, supermarkets, gyms and growing companies.</p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-white">Products</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {products.map((p) => (
              <li key={p.slug}>
                <a href="#" className="hover:text-teal-400">{p.name}</a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-white">Company</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {['About', 'Industries', 'Insights', 'Careers', 'Contact'].map((l) => (
              <li key={l}>
                <a href="#" className="hover:text-teal-400">{l}</a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-white">Contact</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-3"><Phone className="mt-0.5 size-4 shrink-0 text-teal-400" /><a href={company.phoneHref} className="hover:text-teal-400">{company.phone}</a></li>
            <li className="flex gap-3"><Mail className="mt-0.5 size-4 shrink-0 text-teal-400" /><a href={`mailto:${company.email}`} className="break-all hover:text-teal-400">{company.email}</a></li>
            <li className="flex gap-3"><Globe className="mt-0.5 size-4 shrink-0 text-teal-400" /><span>{company.website}</span></li>
            <li className="flex gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-teal-400" /><span>{company.address}</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-(--container-content) flex-col gap-2 px-6 py-6 text-xs sm:flex-row sm:justify-between">
          <p>© {currentYear} {company.name}. All rights reserved.</p>
          <p className="flex gap-4">
            <a href="#" className="hover:text-teal-400">Privacy</a>
            <a href="#" className="hover:text-teal-400">Terms</a>
            <a href="#" className="hover:text-teal-400">Cookies</a>
          </p>
        </div>
      </div>
    </footer>
  )
}
