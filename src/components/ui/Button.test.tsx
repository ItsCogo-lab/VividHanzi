import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './Button.tsx'
import { buttonClasses } from './buttonStyles.ts'

describe('buttonClasses', () => {
  it('keeps the classes of the existing variants', () => {
    expect(buttonClasses('primary')).toContain('bg-accent')
    expect(buttonClasses('secondary')).toContain('border-line')
    expect(buttonClasses('danger')).toContain('bg-danger')
  })

  it('danger-quiet is red text without a fill', () => {
    expect(buttonClasses('danger-quiet')).toContain('text-danger')
    expect(buttonClasses('danger-quiet').split(' ')).not.toContain('bg-danger')
  })
})

describe('Button', () => {
  it('marks the variant on the element', () => {
    render(
      <>
        <Button>A</Button>
        <Button variant="danger-quiet">B</Button>
      </>,
    )
    expect(screen.getByRole('button', { name: 'A' })).toHaveAttribute('data-variant', 'primary')
    expect(screen.getByRole('button', { name: 'B' })).toHaveAttribute('data-variant', 'danger-quiet')
  })
})
