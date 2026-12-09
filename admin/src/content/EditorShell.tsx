import { useState, type ReactNode } from 'react'
import type { ContentStatus } from '../../../src/features/content/types.ts'
import { t } from '../../../src/i18n/index.ts'
import { Tabs } from '../components/Tabs.tsx'
import { text } from '../text.ts'
import { StatusBadge } from './StatusBadge.tsx'

type EditorShellProps = {
  title: string
  status: ContentStatus
  slug: string
  /** Save, submit, review and back: the right side of the sticky header. */
  actions: ReactNode
  /** Save notices, conflicts, errors and review notes, under the header. */
  messages?: ReactNode
  /** Left column (the course outline); left out by editors without one. */
  outline?: ReactNode
  outlineLabel?: string
  check: ReactNode
  preview: ReactNode
  children: ReactNode
}

/** The frame every content editor shares (spec 2026-12-09-admin-ui-design §5). */
export function EditorShell({ title, status, slug, actions, messages, outline, outlineLabel, check, preview, children }: EditorShellProps) {
  const [side, setSide] = useState('check')
  return (
    <div className="flex flex-col gap-4">
      {/* React 19 hoists this into <head>, like PageHeader does for other pages */}
      <title>{`${title} · ${t('app.name')}`}</title>
      <header className="sticky top-0 z-10 -mx-8 -mt-8 flex flex-wrap items-center gap-3 border-b border-line bg-paper px-8 py-4">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <StatusBadge status={status} />
        <span className="font-mono text-sm text-ink-muted">{slug}</span>
        <div className="ml-auto flex flex-wrap items-center gap-3">{actions}</div>
      </header>
      {messages}
      {/* Three columns only on wide screens; below that the check/preview column goes under the editor */}
      <div
        className={`grid gap-6 ${
          outline
            ? 'lg:grid-cols-[15rem_minmax(0,1fr)] 2xl:grid-cols-[15rem_minmax(0,1fr)_22rem]'
            : 'xl:grid-cols-[minmax(0,1fr)_22rem]'
        }`}
      >
        {outline && (
          <nav aria-label={outlineLabel} className="self-start rounded-xl border border-line bg-surface p-3">
            {outline}
          </nav>
        )}
        <section aria-label={title} className="flex min-w-0 flex-col gap-6">
          {children}
        </section>
        <aside
          className={`self-start rounded-xl border border-line bg-surface p-4 ${outline ? 'lg:col-start-2 2xl:col-start-3 2xl:row-start-1' : ''}`}
        >
          <Tabs
            label={text.editor.sideTabs}
            selected={side}
            onSelect={setSide}
            tabs={[
              { id: 'check', label: text.editor.check, panel: <div className="flex flex-col gap-4">{check}</div> },
              { id: 'preview', label: text.editor.preview, panel: preview },
            ]}
          />
        </aside>
      </div>
    </div>
  )
}
