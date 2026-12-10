import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MoreMenu } from './MoreMenu.tsx'

function Harness() {
  return (
    <>
      <MoreMenu label="Thêm">
        <a role="menuitem" href="#a">
          Một
        </a>
      </MoreMenu>
      <button>Sau</button>
    </>
  )
}

describe('MoreMenu', () => {
  it('opens with Enter and closes with Escape, returning focus to the button', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const button = screen.getByRole('button', { name: 'Thêm' })
    expect(button).toHaveAttribute('aria-haspopup', 'menu')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    button.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: 'Một' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })

  it('closes when Tab leaves it, and when clicking outside', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Thêm' }))
    await user.tab()
    expect(screen.getByRole('menuitem')).toHaveFocus()
    await user.tab()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thêm' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.click(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('stays open when focus is lost with no target (a mouse press on an item)', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const button = screen.getByRole('button', { name: 'Thêm' })
    await user.click(button)
    fireEvent.focusOut(button, { relatedTarget: null })
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })
})
