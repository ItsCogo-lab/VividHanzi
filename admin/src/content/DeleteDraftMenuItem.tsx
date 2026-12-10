import { text } from '../text.ts'

export function DeleteDraftMenuItem({ onSelect }: { onSelect: () => void }) {
  return (
    <button type="button" role="menuitem" className="px-4 py-2 text-left text-danger hover:bg-paper" onClick={onSelect}>
      {text.deleteContent.menuItem}
    </button>
  )
}
