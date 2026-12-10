import { useId, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button } from '../../../src/components/ui/Button.tsx'
import { useToast } from '../components/toastContext.ts'
import { Dialog } from '../components/Dialog.tsx'
import { AdminApiError } from '../lib/apiError.ts'
import { text } from '../text.ts'
import { deleteContent, type ContentRow } from './contentApi.ts'
import { removeRecords } from './course/pdfImport/importRecord.ts'

/** Deletes a never-published content row after the slug is typed back. */
export function DeleteContentDialog({
  client,
  row,
  open,
  onClose,
  onDeleted,
}: {
  client: SupabaseClient
  row: ContentRow
  open: boolean
  onClose: () => void
  onDeleted: () => void
}) {
  const inputId = useId()
  const toast = useToast()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  // A destructive confirmation never comes back pre-filled
  const close = () => {
    if (busy) return
    setTyped('')
    setFailure(null)
    onClose()
  }

  const remove = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await deleteContent(client, row)
      removeRecords(row.id)
      toast.success(text.deleteContent.deleted(row.slug))
      onDeleted()
    } catch (error) {
      setFailure(error instanceof AdminApiError && error.kind === 'conflict' ? text.deleteContent.conflict : text.deleteContent.failed)
      setBusy(false)
    }
  }

  return (
    <Dialog title={text.deleteContent.title} open={open} onClose={close}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (typed === row.slug && !busy) void remove()
        }}
      >
        <p>{text.deleteContent.warning(row.slug)}</p>
        <label htmlFor={inputId} className="font-medium">
          {text.deleteContent.typeSlug(row.slug)}
        </label>
        <input
          id={inputId}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          className="w-full rounded-xl border border-line bg-surface px-3 py-2"
        />
        {failure && (
          <p role="alert" className="text-danger">
            {failure}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={close}>
            {text.deleteContent.cancel}
          </Button>
          <Button type="submit" variant="danger" disabled={busy || typed !== row.slug}>
            {text.deleteContent.confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
