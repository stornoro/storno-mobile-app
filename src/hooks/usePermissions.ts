import { useMemo } from 'react'
import { useAuthStore } from '../stores/authStore'

export function usePermissions() {
  const user = useAuthStore((s) => s.user)

  const permSet = useMemo(
    () => new Set(user?.permissions ?? []),
    [user?.permissions],
  )

  const can = (permission: string) => permSet.has(permission)
  const canAll = (...permissions: string[]) => permissions.every((p) => permSet.has(p))
  const canAny = (...permissions: string[]) => permissions.some((p) => permSet.has(p))

  return { can, canAll, canAny, currentRole: user?.currentRole ?? null }
}
