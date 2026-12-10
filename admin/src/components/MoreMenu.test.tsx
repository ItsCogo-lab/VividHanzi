import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { Dialog } from './Dialog.tsx'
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

  it('returns focus to the button when a dialog opened from an item closes', async () => {
    function WithDialog() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <MoreMenu label="Thêm">
            <button type="button" role="menuitem" onClick={() => setOpen(true)}>
              Xoá
            </button>
          </MoreMenu>
          <Dialog title="Xác nhận" open={open} onClose={() => setOpen(false)}>
            <button type="button" onClick={() => setOpen(false)}>
              Huỷ
            </button>
          </Dialog>
        </>
      )
    }
    const user = userEvent.setup()
    render(<WithDialog />)
    const button = screen.getByRole('button', { name: 'Thêm' })
    await user.click(button)
    await user.click(screen.getByRole('menuitem', { name: 'Xoá' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(button).toHaveFocus()
  })
})
