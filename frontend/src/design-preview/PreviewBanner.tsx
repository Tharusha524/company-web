import { Link } from 'react-router'

export function PreviewBanner({ label }: { label: string }) {
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      <strong>Design concept {label}</strong> — all marketing text is draft for approval.{' '}
      <Link to="/design-preview" className="font-semibold underline underline-offset-2">
        Compare concepts
      </Link>
    </div>
  )
}
