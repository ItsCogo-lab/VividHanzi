import { describe, expect, it } from 'vitest'

/**
 * Every .ts/.tsx file of the learner app (src/), as text. Read through Vite
 * instead of node:fs so the app's TypeScript project doesn't need Node types.
 */
const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
const IMPORTS_ADMIN = /from\s+['"][^'"]*\/admin\//

describe('import boundary', () => {
  it('reads the learner app sources', () => {
    expect(Object.keys(SOURCES)).toContain('/src/main.tsx')
  })

  it('the learner app (src/) never imports from the admin app (admin/)', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([, text]) => text.split('\n').some((line) => IMPORTS_ADMIN.test(line)))
      .map(([file]) => file)
    expect(offenders).toEqual([])
  })
})
