import { AlertCircle, Paperclip } from 'lucide-react'
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const control =
  'block w-full rounded-xl border bg-[#0f2236] px-4 py-3 text-white/85 shadow-sm transition placeholder:text-white/40 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/15 focus:outline-none disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15'

interface FieldShellProps {
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: (ids: { id: string; describedBy: string | undefined }) => ReactNode
}

/** Label + control + hint + error, wired up for screen readers. */
export function FieldShell({ label, error, hint, required, children }: FieldShellProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-white">
        {label}
        {required ? <span className="text-danger"> *</span> : <span className="font-normal text-white/60"> (optional)</span>}
      </label>
      {children({ id, describedBy })}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-white/60">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  )
}

type Base = { label: string; error?: string; hint?: string }

export const TextField = forwardRef<HTMLInputElement, Base & InputHTMLAttributes<HTMLInputElement>>(function TextField(
  { label, error, hint, required, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required}>
      {({ id, describedBy }) => (
        <input ref={ref} id={id} aria-invalid={!!error} aria-describedby={describedBy} aria-required={required} className={`${control} ${error ? 'border-danger' : 'border-white/10'}`} {...props} />
      )}
    </FieldShell>
  )
})

export const TextAreaField = forwardRef<HTMLTextAreaElement, Base & TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextAreaField(
  { label, error, hint, required, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required}>
      {({ id, describedBy }) => (
        <textarea ref={ref} id={id} rows={5} aria-invalid={!!error} aria-describedby={describedBy} aria-required={required} className={`${control} resize-y ${error ? 'border-danger' : 'border-white/10'}`} {...props} />
      )}
    </FieldShell>
  )
})

export const SelectField = forwardRef<HTMLSelectElement, Base & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }>(
  function SelectField({ label, error, hint, required, options, placeholder = 'Select…', ...props }, ref) {
    return (
      <FieldShell label={label} error={error} hint={hint} required={required}>
        {({ id, describedBy }) => (
          <select ref={ref} id={id} aria-invalid={!!error} aria-describedby={describedBy} className={`${control} ${error ? 'border-danger' : 'border-white/10'}`} {...props}>
            <option value="">{placeholder}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
      </FieldShell>
    )
  },
)

export const FileField = forwardRef<HTMLInputElement, Base & InputHTMLAttributes<HTMLInputElement> & { fileName?: string }>(function FileField(
  { label, error, hint, required, fileName, ...props },
  ref,
) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required}>
      {({ id, describedBy }) => (
        <label
          htmlFor={id}
          className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-4 text-sm transition hover:border-teal-600 hover:bg-teal-500/10 focus-within:ring-4 focus-within:ring-teal-500/15 ${error ? 'border-danger' : 'border-white/10'}`}
        >
          <Paperclip className="size-5 text-teal-400" aria-hidden="true" />
          <span className={fileName ? 'font-medium text-white' : 'text-white/60'}>{fileName || 'Choose a file…'}</span>
          <input ref={ref} id={id} type="file" aria-invalid={!!error} aria-describedby={describedBy} className="sr-only" {...props} />
        </label>
      )}
    </FieldShell>
  )
})

export const CheckboxField = forwardRef<HTMLInputElement, { label: ReactNode; error?: string } & InputHTMLAttributes<HTMLInputElement>>(function CheckboxField(
  { label, error, ...props },
  ref,
) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-white/60">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 size-5 shrink-0 cursor-pointer rounded border-white/10 accent-teal-600"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-danger">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  )
})

/**
 * Spam trap: hidden from people and screen readers; bots tend to fill it.
 * Not display:none (some bots skip those) — moved off-screen instead.
 */
export const Honeypot = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Honeypot(props, ref) {
  return (
    <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
      <label>
        Website
        <input ref={ref} type="text" tabIndex={-1} autoComplete="off" {...props} />
      </label>
    </div>
  )
})
