import { DatabaseBackup, FolderArchive, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { ApiError, apiDownload } from '@/lib/api'
import { Alert, Button, Card, PageTitle } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

type Kind = 'database' | 'files'

const KINDS: { kind: Kind; title: string; text: string; icon: typeof DatabaseBackup }[] = [
  {
    kind: 'database',
    title: 'Database backup',
    text: 'All content, settings, users and messages in one .sql.gz file. Restore it with phpMyAdmin → Import.',
    icon: DatabaseBackup,
  },
  {
    kind: 'files',
    title: 'Photos and files backup',
    text: 'All uploaded photos, screenshots, CVs and attachments in one .zip file. Can be large.',
    icon: FolderArchive,
  },
]

/** One-click backups (the hosting has no terminal). Super admin only; asks for the password every time. */
export function BackupsPage() {
  const [kind, setKind] = useState<Kind | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const start = async () => {
    if (!kind) return
    setBusy(true)
    setMessage(null)
    try {
      await apiDownload(`/admin/backups/${kind}`, { password })
      setMessage({ tone: 'success', text: 'Backup downloaded. Keep it somewhere safe — it contains personal data.' })
      setKind(null)
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof ApiError ? (e.errors.password?.[0] ?? e.message) : 'The backup could not be created.' })
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <>
      <PageTitle title="Backups" subtitle="Download a full copy of the website data. Do this before every update and at least once a month." />
      <div className="mb-5 space-y-3" aria-live="polite">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <Alert tone="info">
          <span className="inline-flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Backups contain customers’ personal data and CVs. Store them only on a secure, private drive.
          </span>
        </Alert>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {KINDS.map((k) => (
          <Card key={k.kind} className="flex flex-col p-6">
            <span className="grid size-12 place-items-center rounded-xl bg-teal-100 text-teal-700">
              <k.icon className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-navy-800">{k.title}</h2>
            <p className="mt-1 flex-1 text-sm text-muted">{k.text}</p>
            {kind === k.kind ? (
              <form
                className="mt-5 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  void start()
                }}
              >
                <label htmlFor={`pw-${k.kind}`} className="block text-sm font-semibold text-navy-800">
                  Confirm your password
                </label>
                <input id={`pw-${k.kind}`} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
                <div className="flex gap-2">
                  <Button type="submit" loading={busy} disabled={!password}>Download</Button>
                  <Button type="button" variant="secondary" onClick={() => setKind(null)} disabled={busy}>Cancel</Button>
                </div>
              </form>
            ) : (
              <Button className="mt-5 self-start" onClick={() => { setKind(k.kind); setMessage(null) }}>
                Create backup
              </Button>
            )}
          </Card>
        ))}
      </div>
    </>
  )
}
