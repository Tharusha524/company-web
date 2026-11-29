export const INBOX_TYPES = {
  enquiries: { title: 'Contact enquiries', subjectLabel: 'Subject', view: 'enquiries.view' },
  quotes: { title: 'Quote requests', subjectLabel: 'Request', view: 'enquiries.view' },
  applications: { title: 'Job applications', subjectLabel: 'Position', view: 'applications.view' },
} as const

export type InboxType = keyof typeof INBOX_TYPES
