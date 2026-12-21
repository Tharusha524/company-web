import { useMutation } from '@tanstack/react-query'
import { MailCheck, MailX } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { api, ApiError } from '@/lib/api'
import { useText } from '@/lib/siteTexts'

/** Opened from newsletter emails: confirm the sign-up, or stop the emails. */
export function NewsletterPage() {
  const t = useText()
  const { action, token = '' } = useParams()
  const confirm = action === 'confirm'
  const send = useMutation({ mutationFn: () => api.post<{ data: { status: string } }>(`/newsletter/${token}/${confirm ? 'confirm' : 'unsubscribe'}`).then((r) => r.data.status) })
  const started = useRef(false)
  const { mutate } = send

  // The click in the email is the confirmation; stopping needs one more click, so mail scanners cannot do it.
  useEffect(() => {
    if (confirm && !started.current) {
      started.current = true
      mutate()
    }
  }, [confirm, mutate])

  const invalid = (action !== 'confirm' && action !== 'unsubscribe') || (send.error instanceof ApiError && send.error.status === 404)
  const [title, text] = invalid
    ? ['This link is not valid any more', 'Please sign up again at the bottom of our website.']
    : send.isError
      ? ['Something went wrong', 'Please check your connection and open the link again.']
      : send.data === 'subscribed'
        ? [t('newsletter.confirmed.title'), t('newsletter.confirmed.text')]
        : send.data === 'unsubscribed'
          ? [t('newsletter.stopped.title'), t('newsletter.stopped.text')]
          : confirm
            ? ['One moment…', '']
            : [t('newsletter.stop.title'), t('newsletter.stop.text')]
  const Icon = send.data === 'subscribed' ? MailCheck : MailX

  return (
    <section className="grid min-h-[70vh] place-items-center px-6 py-20">
      <Seo title="Newsletter" noindex />
      <div className="w-full max-w-lg rounded-[2rem] border border-white/10 bg-[#0f2236] p-10 text-center">
        <Icon className="mx-auto size-12 text-teal-300" aria-hidden="true" />
        <h1 aria-live="polite" className="mt-5 font-display text-2xl font-bold text-white">{title}</h1>
        {text && <p className="mt-3 text-white/70">{text}</p>}
        {!confirm && !invalid && !send.data && (
          <button type="button" disabled={send.isPending} onClick={() => mutate()} className="mt-8 rounded-full bg-teal-500 px-6 py-3 font-semibold text-navy-950 hover:bg-teal-400 disabled:opacity-60">{t('newsletter.stop.button')}</button>
        )}
        <p className="mt-8 text-sm"><Link to="/" className="text-teal-300 underline">Go to the website</Link></p>
      </div>
    </section>
  )
}
