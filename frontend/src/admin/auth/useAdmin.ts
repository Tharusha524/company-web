import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'

export interface AdminUser {
  id: number
  name: string
  email: string
  roles: string[]
  permissions: string[]
  two_factor_enabled: boolean
  two_factor_required: boolean
  last_login_at: string | null
}

/** The signed-in admin, or null when signed out. */
export function useMe() {
  return useQuery({
    queryKey: ['admin', 'me'],
    queryFn: async () => {
      try {
        return (await api.get<{ data: AdminUser }>('/admin/me')).data
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 419)) return null
        throw e
      }
    },
    retry: false,
    staleTime: 60_000,
  })
}

/** UI-only permission check (show/hide). The server checks every action again. */
export function can(user: AdminUser | null | undefined, permission: string): boolean {
  return !!user && (user.permissions.includes('*') || user.permissions.includes(permission))
}

export function useRefreshMe() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['admin', 'me'] })
}

export async function logout(qc: ReturnType<typeof useQueryClient>) {
  try {
    await api.post('/auth/logout')
  } finally {
    qc.removeQueries({ queryKey: ['admin'] })
    qc.setQueryData(['admin', 'me'], null)
  }
}
