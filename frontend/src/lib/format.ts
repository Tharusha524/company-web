/** Dates are shown in Sri Lanka time, e.g. "29 Nov 2026". */
export const formatDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Colombo' }).format(new Date(iso)) : null

const EMPLOYMENT: Record<string, string> = { full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract', internship: 'Internship' }

export const employmentLabel = (type: string) => EMPLOYMENT[type] ?? type
