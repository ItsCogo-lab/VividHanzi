/** Checks that a value is a plain object (not null or an array). No browser APIs: safe in node scripts. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
