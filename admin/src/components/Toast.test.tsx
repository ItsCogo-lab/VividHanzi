import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { text } from '../text.ts'
import { ToastProvider } from './Toast.tsx'
import { useToast } from './toastContext.ts'

let n = 0
function Buttons() {
  const toast = useToast()
  return (
    <>
      <button onClick={() => toast.success('ok')}>s</button>
      <button onClick={() => toast.error('bad')}>e</button>
      <button onClick={() => toast.error(`bad ${++n}`)}>n</button>
    </>
  )
}

function setup() {
  render(
    <ToastProvider>
      <Buttons />
    </ToastProvider>,
  )
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('Toast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('shows a success toast in the status region and hides it after 4s', () => {
    setup()
    click('s')
    expect(within(screen.getByRole('status')).getByText('ok')).toBeInTheDocument()
    wait(3999)
    expect(screen.getByText('ok')).toBeInTheDocument()
    wait(1)
    expect(screen.queryByText('ok')).toBeNull()
  })

  it('keeps a hovered toast and restarts the 4s timer on leave', () => {
    setup()
    click('s')
    const toast = screen.getByText('ok').closest('div')!
    fireEvent.mouseEnter(toast)
    wait(5000)
    expect(screen.getByText('ok')).toBeInTheDocument()
    fireEvent.mouseLeave(toast)
    wait(3999)
    expect(screen.getByText('ok')).toBeInTheDocument()
    wait(1)
    expect(screen.queryByText('ok')).toBeNull()
  })

  it('pauses on focus inside the toast', () => {
    setup()
    click('s')
    const toast = screen.getByText('ok').closest('div')!
    fireEvent.focusIn(toast)
    wait(5000)
    expect(screen.getByText('ok')).toBeInTheDocument()
    fireEvent.focusOut(toast)
    wait(4000)
    expect(screen.queryByText('ok')).toBeNull()
  })

  it('keeps an error toast in the alert region until closed', () => {
    setup()
    click('e')
    expect(within(screen.getByRole('alert')).getByText('bad')).toBeInTheDocument()
    wait(10000)
    expect(screen.getByText('bad')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: text.toast.close }))
    expect(screen.queryByText('bad')).toBeNull()
  })

  it('does not take focus when shown', () => {
    setup()
    const trigger = screen.getByRole('button', { name: 's' })
    trigger.focus()
    fireEvent.click(trigger)
    expect(trigger).toHaveFocus()
  })

  it('keeps at most 3 toasts, dropping the oldest', () => {
    setup()
    for (let i = 0; i < 4; i++) {
      click('n')
    }
    expect(screen.getAllByText(/^bad \d$/)).toHaveLength(3)
    expect(screen.queryByText('bad 1')).toBeNull()
    expect(screen.getByText('bad 4')).toBeInTheDocument()
  })

  it('throws outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Buttons />)).toThrow(/ToastProvider/)
  })
})
