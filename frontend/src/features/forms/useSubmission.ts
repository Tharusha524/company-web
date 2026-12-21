import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { api, ApiError } from '@/lib/api'
import { currentCampaign } from '@/lib/campaign'

/** Server-issued form token (time trap). Fetched when the form appears. */
export function useFormToken() {
  return useQuery({
    queryKey: ['form-token'],
    queryFn: () => api.get<{ token: string }>('/forms/token').then((r) => r.token),
    staleTime: 60 * 60_000,
    refetchOnWindowFocus: false,
    retry: 2,
  })
}

/** The server treats anything sent within 3 seconds of getting the token as a robot. */
const MIN_TOKEN_AGE = 3200

/** Builds multipart form data (needed for file uploads); booleans become "1"/"0". */
export function toFormData(values: Record<string, unknown>): FormData {
  const fd = new FormData()
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '') continue
    if (value instanceof FileList) {
      if (value[0]) fd.append(key, value[0])
    } else if (value instanceof File) {
      fd.append(key, value)
    } else if (typeof value === 'boolean') {
      fd.append(key, value ? '1' : '0')
    } else {
      fd.append(key, String(value))
    }
  }
  return fd
}

/**
 * Submits a public form, maps Laravel validation errors back onto fields,
 * and refreshes the form token afterwards.
 */
export function useSubmission<T extends FieldValues>(path: string, setError: UseFormSetError<T>) {
  const queryClient = useQueryClient()
  const token = useFormToken()
  const [formError, setFormError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async (values: T) => {
      setFormError(null)
      const ready = token.data ? token : await token.refetch()
      const tokenValue = ready.data
      if (!tokenValue) throw new Error('token')
      // People with autofill can be faster than that: wait the missing moment, so they are never lost as spam.
      const wait = MIN_TOKEN_AGE - (Date.now() - ready.dataUpdatedAt)
      if (wait > 0) await new Promise((done) => setTimeout(done, Math.min(wait, MIN_TOKEN_AGE)))
      return api.post<{ message: string; data?: unknown }>(path, toFormData({ ...values, form_token: tokenValue, campaign: currentCampaign() }))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['form-token'] }),
    onError: (error, values) => {
      if (error instanceof ApiError && error.status === 422) {
        for (const [field, messages] of Object.entries(error.errors)) {
          if (field === 'form_token') {
            setFormError(messages[0] ?? 'Please reload the page and try again.')
            void queryClient.invalidateQueries({ queryKey: ['form-token'] })
          } else if (!(field in values)) {
            setFormError(messages[0] ?? error.message) // about the whole form, e.g. "this workshop is full"
          } else {
            setError(field as Path<T>, { type: 'server', message: messages[0] })
          }
        }
        if (Object.keys(error.errors).length === 0) setFormError(error.message)
      } else if (error instanceof ApiError && error.status === 429) {
        setFormError('Too many submissions. Please wait a few minutes and try again, or call us directly.')
      } else {
        setFormError('We could not send your message. Please check your connection and try again, or call us directly.')
      }
    },
  })

  return { submit: mutation.mutateAsync, isPending: mutation.isPending, success: mutation.data?.message ?? null, result: mutation.data?.data, formError, tokenReady: !!token.data }
}
