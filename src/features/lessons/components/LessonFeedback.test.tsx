import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import { LessonFeedback } from './LessonFeedback.tsx'

describe('LessonFeedback', () => {
  it('right: soft success panel, check icon, continue in success colour and focused', () => {
    renderWithProviders(<LessonFeedback correct answer="你好" onContinue={vi.fn()} />)
    expect(screen.getByText('Correct!')).toBeInTheDocument()
    expect(screen.queryByText('Correct answer')).not.toBeInTheDocument()
    expect(screen.getByTestId('feedback-panel')).toHaveClass('bg-success-soft', 'border-success')
    expect(screen.getByTestId('feedback-icon')).toHaveClass('bg-success')
    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toHaveClass('bg-success')
    expect(button).toHaveFocus()
  })

  it('wrong: soft danger panel, cross icon, the answer shown, continue in danger colour', () => {
    renderWithProviders(<LessonFeedback correct={false} answer="你好" onContinue={vi.fn()} />)
    expect(screen.getByText('Correct answer')).toBeInTheDocument()
    expect(screen.getByTestId('feedback-panel')).toHaveClass('bg-danger-soft', 'border-danger')
    expect(screen.getByTestId('feedback-icon')).toHaveClass('bg-danger')
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveClass('bg-danger')
  })
})
