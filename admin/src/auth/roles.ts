/** Roles stored in `public.profiles.role`. */
export type Role = 'user' | 'teacher' | 'admin'

const ROLES: readonly string[] = ['user', 'teacher', 'admin'] satisfies Role[]

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && ROLES.includes(value)
}
