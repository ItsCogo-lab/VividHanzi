import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../src/components/ui/Button.tsx'
import { text } from '../text.ts'

const ITEMS = [
  { kind: 'course', label: text.newCourse },
  { kind: 'topic_set', label: text.newTopicSet },
  { kind: 'grammar', label: text.newGrammar },
  { kind: 'reading', label: text.newReading },
] as const

/** "+ Tạo mới": a button that shows the links to create each kind of content (disclosure pattern). */
export function CreateMenu() {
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
    <div ref={rootRef} className="relative">
      <Button
        ref={buttonRef}
        aria-label={text.createNew}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">+</span> {text.createNew}
      </Button>
      {open && (
        <ul
          id={listId}
          className="absolute right-0 z-10 mt-2 flex min-w-56 flex-col rounded-xl border border-line bg-surface py-1 shadow-lg"
        >
          {ITEMS.map((item) => (
            <li key={item.kind}>
              <Link
                to={`/content/new?kind=${item.kind}`}
                onClick={() => setOpen(false)}
                className="block px-4 py-2 hover:bg-paper focus:bg-paper"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
