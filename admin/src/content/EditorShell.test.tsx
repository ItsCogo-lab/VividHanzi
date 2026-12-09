import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { text } from '../text.ts'
import { EditorShell } from './EditorShell.tsx'

const shell = (outline?: boolean) => (
  <EditorShell
    title="Khoá một"
    status="draft"
    slug="khoa-mot"
    actions={<button type="button">Gửi duyệt</button>}
    outline={outline ? <a href="#a">Bài 1</a> : undefined}
    outlineLabel="Chương và bài"
    check={<p>các lỗi</p>}
    preview={<p>bản xem trước</p>}
  >
    <p>vùng soạn</p>
  </EditorShell>
)

describe('EditorShell', () => {
  it('shows the title, status and actions in the header', () => {
    render(shell())
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('heading', { level: 1, name: 'Khoá một' })).toBeInTheDocument()
    expect(within(header).getByText(text.statusNames.draft)).toBeInTheDocument()
    expect(within(header).getByText('khoa-mot')).toBeInTheDocument()
    expect(within(header).getByRole('button', { name: 'Gửi duyệt' })).toBeInTheDocument()
  })

  it('opens on the check tab and switches to preview', async () => {
    const user = userEvent.setup()
    render(shell())
    expect(screen.getByRole('tab', { name: text.editor.check })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('các lỗi')).toBeVisible()
    await user.click(screen.getByRole('tab', { name: text.editor.preview }))
    expect(screen.getByText('bản xem trước')).toBeVisible()
    expect(screen.getByText('các lỗi')).not.toBeVisible()
  })

  it('puts the outline in a navigation landmark only when given', () => {
    const { unmount } = render(shell(true))
    expect(screen.getByRole('navigation', { name: 'Chương và bài' })).toBeInTheDocument()
    unmount()
    render(shell(false))
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.getByText('vùng soạn')).toBeVisible()
  })
})
