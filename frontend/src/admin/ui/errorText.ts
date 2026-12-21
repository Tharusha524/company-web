import { ApiError } from '@/lib/api'

/** First useful message from a failed request. */
export const errorText = (e: unknown, fallback = 'Something went wrong. Please try again.') =>
  e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : fallback
