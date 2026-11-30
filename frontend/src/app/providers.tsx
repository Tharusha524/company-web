import { hashKey, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { ApiError } from '@/lib/api'
import { currentLocale } from '@/lib/locale'

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            // Retry network/server errors once; never retry 4xx (e.g. 404 should show "not found" at once).
            retry: (failureCount, error) => !(error instanceof ApiError && error.status < 500) && failureCount < 1,
            refetchOnWindowFocus: false,
            // Content is cached per language, so switching language never shows the old language.
            queryKeyHashFn: (key) => `${currentLocale()}:${hashKey(key)}`,
          },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      {/* "user" = automatically respect the visitor's reduced-motion setting */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  )
}
