import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface TabItem {
  id: string
  label: ReactNode
  panel: ReactNode
}

type TabsProps = {
  /** Accessible name of the tab list. */
  label: string
  tabs: TabItem[]
  selected: string
  onSelect: (id: string) => void
  /** Long panels scroll inside themselves (focusable, so the keyboard can scroll them) instead of the whole page */
  scroll?: boolean
}

/**
 * WAI-ARIA tabs. Every panel stays mounted and the others are only `hidden`,
 * so text typed in a tab that isn't saved yet survives switching tabs.
 */
export function Tabs({ label, tabs, selected, onSelect, scroll = false }: TabsProps) {
  const baseId = useId()
  const buttons = useRef(new Map<string, HTMLButtonElement>())

  const moveTo = (index: number) => {
    const tab = tabs[(index + tabs.length) % tabs.length]!
    onSelect(tab.id)
    buttons.current.get(tab.id)?.focus()
  }

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    moveTo(target)
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 border-b border-line">
        {tabs.map((tab, index) => {
          const isSelected = tab.id === selected
          return (
            <button
              key={tab.id}
              ref={(element) => {
                if (element) buttons.current.set(tab.id, element)
                else buttons.current.delete(tab.id)
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                isSelected ? 'border-accent font-semibold text-accent-strong' : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== selected}
          {...(scroll && { tabIndex: 0, className: 'max-h-[calc(100dvh-14rem)] overflow-y-auto overscroll-contain pt-2 pr-1' })}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  )
}
