import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ContentStatus } from '../../../src/features/content/types.ts'
import { text } from '../text.ts'
import { StatusBadge } from './StatusBadge.tsx'

const STATUSES: ContentStatus[] = ['draft', 'in_review', 'changes_requested', 'published', 'archived']

describe('StatusBadge', () => {
  it('shows the Vietnamese status name', () => {
    for (const status of STATUSES) {
      const { unmount } = render(<StatusBadge status={status} />)
      expect(screen.getByText(text.statusNames[status])).toHaveAttribute('data-status', status)
      unmount()
    }
  })

  it('gives every status its own colour', () => {
    render(
      <>
        {STATUSES.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </>,
    )
    const classes = STATUSES.map((status) => screen.getByText(text.statusNames[status]).className)
    expect(new Set(classes).size).toBe(5)
    expect(screen.getByText(text.statusNames.published).className).toContain('bg-status-published')
  })
})
