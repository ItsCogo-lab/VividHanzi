import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../../src/components/ui/Button.tsx'

/** "⋯": a button that opens a menu of rarely used actions. Children are the items (role="menuitem"). */
export function MoreMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        // Tab out only: a mouse press on an item can blur with no target in Safari/Firefox, and clicks outside are handled by pointerdown
        const next = event.relatedTarget as Node | null
        if (next && !rootRef.current?.contains(next)) setOpen(false)
      }}
    >
      <Button
        ref={buttonRef}
        variant="secondary"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">⋯</span>
      </Button>
      {open && (
        <div
          id={listId}
          role="menu"
          // After the item has handled the click (bubble, not capture: focusing in capture makes React unmount the
          // menu before the item's own onClick runs, in real browsers), close and park focus on "⋯" so a dialog the
          // item opens returns focus there
          onClick={() => {
            setOpen(false)
            buttonRef.current?.focus()
          }}
          className="absolute right-0 z-10 mt-2 flex min-w-56 flex-col rounded-xl border border-line bg-surface py-1 shadow-lg"
        >
          {children}
        </div>
      )}
    </div>
  )
}
