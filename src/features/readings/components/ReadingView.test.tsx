import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'
import type { Reading } from '../types.ts'
import { ReadingView } from './ReadingView.tsx'

const reading: Reading = {
  title: { words: [{ text: '学习', pinyin: 'xué xí', meaning: 'to study' }], translation: 'Study' },
  paragraphs: [{ sentences: [{ words: [{ text: '学习', pinyin: 'xué xí', meaning: 'to study' }, { text: '。' }], translation: 'Hi there.' }] }],
}

describe('ReadingView', () => {
  it('shows the meaning of a tapped word, with the learner-only actions', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReadingView reading={reading} />)
    await user.click(screen.getAllByRole('button', { name: /学习/ })[1]!)
    expect(screen.getByText('Hi there.')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Open in the dictionary' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Learn/ })).toBeInTheDocument()
  })

  it('in preview leaves out the learner-only actions', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReadingView reading={reading} preview />)
    await user.click(screen.getAllByRole('button', { name: /学习/ })[1]!)
    expect(screen.getByText('Hi there.')).toBeInTheDocument()
    expect(screen.getAllByText('to study').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Open in the dictionary' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Learn/ })).not.toBeInTheDocument()
  })
})
