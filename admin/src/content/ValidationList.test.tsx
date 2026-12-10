import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ValidationList } from './ValidationList.tsx'

describe('ValidationList', () => {
  it('lists a repeated error once with its count, and picks its first place', async () => {
    const onPick = vi.fn()
    render(<ValidationList errors={['A thiếu pinyin', 'B lỗi', 'A thiếu pinyin', 'A thiếu pinyin']} warnings={[]} onPick={onPick} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'A thiếu pinyin (3 chỗ)' }))
    expect(onPick).toHaveBeenCalledWith(0)
    await userEvent.click(screen.getByRole('button', { name: 'B lỗi' }))
    expect(onPick).toHaveBeenCalledWith(1)
  })
})
