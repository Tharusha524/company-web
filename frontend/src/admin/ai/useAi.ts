import { useMutation, useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'

export type AiAction = 'improve' | 'shorten' | 'seo' | 'translate_si' | 'translate_ta'

/** AI writing help is available only when the server has an API key. */
export function useAiConfigured(): boolean {
  const { data } = useQuery({
    queryKey: ['admin', 'ai-status'],
    queryFn: () => api.get<{ data: { configured: boolean } }>('/admin/ai/status').then((r) => r.data.configured),
    staleTime: 10 * 60_000,
  })
  return data === true
}

export function useAiAssist() {
  return useMutation({
    mutationFn: (body: { action: AiAction; text: string; html?: boolean }) =>
      api.post<{ data: { text: string } }>('/admin/ai/assist', body).then((r) => r.data.text),
  })
}

export const aiError = (e: unknown) => (e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'The AI could not answer. Please try again.')

