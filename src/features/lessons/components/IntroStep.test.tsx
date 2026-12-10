import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import type { StudyItem } from '../../dictionary/studyItem.ts'
import { IntroStep } from './IntroStep.tsx'

const word = (hanzi: string, meaning: string): StudyItem =>
  ({ kind: 'word', entry: { id: hanzi, hanzi, pinyin: 'x', meanings: { en: [meaning] }, hskLevel: 1 } }) as never

describe('IntroStep', () => {
  it('shows the picture of a pictured word, with no alt text', () => {
    const { container } = renderWithProviders(<IntroStep item={word('猫', 'cat')} onContinue={() => {}} />)
    expect(container.querySelector('img')).toHaveAttribute('src', expect.stringContaining('word-images/1f408.svg'))
    expect(container.querySelector('img')).toHaveAttribute('alt', '')
  })
  it('shows none for a word without one', () => {
    const { container } = renderWithProviders(<IntroStep item={word('爱', 'love')} onContinue={() => {}} />)
    expect(screen.getByText('love')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
