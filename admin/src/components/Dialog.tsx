import { useEffect, useId, useRef, type ReactNode } from 'react'

const FOCUSABLE = 'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])'

/** `wide`: for dialogs that hold a table-like editor rather than a short form. */
export function Dialog({ title, open, onClose, children, wide = false }: { title: string; open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const frame = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const downOnBackdrop = useRef(false)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    frame.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => opener?.focus()
  }, [open])

  if (!open) return null
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') return onClose()
    if (event.key !== 'Tab') return
    const items = [...frame.current!.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !(el as HTMLButtonElement).disabled)
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return event.preventDefault()
    const from = event.shiftKey ? first : last
    if (document.activeElement !== from && document.activeElement !== frame.current) return
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  }

  return (
    <div
      data-testid="dialog-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop p-4"
      onMouseDown={(event) => (downOnBackdrop.current = event.target === event.currentTarget)}
      onClick={(event) => event.target === event.currentTarget && downOnBackdrop.current && onClose()}
    >
      <div
        ref={frame}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className={`w-full ${wide ? 'max-w-5xl' : 'max-w-md'} rounded-xl border border-line bg-surface p-6 shadow-lg outline-none`}
      >
        <h2 id={titleId} className="mb-4 text-xl font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  )
}
