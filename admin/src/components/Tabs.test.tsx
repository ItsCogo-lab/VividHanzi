import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Tabs } from './Tabs.tsx'

function Harness({ initial = 'a' }: { initial?: string }) {
  const [selected, setSelected] = useState(initial)
  return (
    <Tabs
      label="Phần"
      selected={selected}
      onSelect={setSelected}
      tabs={[
        { id: 'a', label: 'A', panel: <input aria-label="ô" /> },
        { id: 'b', label: 'B', panel: <p>nội dung B</p> },
        { id: 'c', label: 'C', panel: <p>nội dung C</p> },
      ]}
    />
  )
}

describe('Tabs', () => {
  it('lets a long panel scroll inside itself, reachable by keyboard, only when asked', () => {
    const tabs = [{ id: 'a', label: 'A', panel: <p>dài</p> }]
    const { rerender } = render(<Tabs label="Phần" selected="a" onSelect={() => {}} tabs={tabs} />)
    expect(screen.getByRole('tabpanel')).not.toHaveAttribute('tabindex')
    rerender(<Tabs label="Phần" selected="a" onSelect={() => {}} tabs={tabs} scroll />)
    expect(screen.getByRole('tabpanel')).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('tabpanel').className).toContain('overflow-y-auto')
  })

  it('shows the selected panel and hides the others', () => {
    render(<Harness initial="b" />)
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('nội dung B')).toBeVisible()
    expect(screen.getByRole('textbox', { hidden: true, name: 'ô' })).not.toBeVisible()
  })

  it('keeps typed text in a hidden panel', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('textbox', { name: 'ô' }), 'abc')
    await user.click(screen.getByRole('tab', { name: 'B' }))
    await user.click(screen.getByRole('tab', { name: 'A' }))
    expect(screen.getByRole('textbox', { name: 'ô' })).toHaveValue('abc')
  })

  it('moves with arrow keys, Home and End', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('tab', { name: 'A' }))
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'B' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'C' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Home}{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'C' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('tabindex', '-1')
  })
})
