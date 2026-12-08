import { useId } from 'react'
import type { ReadingContent } from '../../../../src/features/content/reading.ts'
import { text } from '../../text.ts'

const inputClasses = 'w-full rounded-xl border border-line bg-surface px-3 py-2'

type Props = {
  fields: ReadingContent
  tags: string
  position: string
  onFields: (fields: ReadingContent) => void
  onTags: (tags: string) => void
  onPosition: (position: string) => void
}

/** What a reading carries besides its text: title translations, level, tags and where it sits in a book. */
export function ReadingGeneralFields({ fields, tags, position, onFields, onTags, onPosition }: Props) {
  const id = useId()

  const setTitle = (language: 'vi' | 'en', value: string) => {
    const translation = { ...fields.title.translation, [language]: value }
    if (language === 'en' && value === '') delete translation.en
    onFields({ ...fields, title: { ...fields.title, translation } })
  }
  const setOptional = (key: 'book' | 'unit', value: string) => {
    const next = { ...fields }
    if (value.trim() === '') delete next[key]
    else next[key] = value
    onFields(next)
  }

  const field = (key: string, label: string, value: string, onValue: (value: string) => void) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${key}`} className="font-medium">
        {label}
      </label>
      <input id={`${id}-${key}`} value={value} onChange={(event) => onValue(event.target.value)} className={inputClasses} />
    </div>
  )

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {field('title-vi', text.reading.titleVi, fields.title.translation.vi, (value) => setTitle('vi', value))}
      {field('title-en', text.reading.titleEn, fields.title.translation.en ?? '', (value) => setTitle('en', value))}
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-level`} className="font-medium">
          {text.reading.level}
        </label>
        <select
          id={`${id}-level`}
          value={fields.level === null ? '' : String(fields.level)}
          onChange={(event) => onFields({ ...fields, level: event.target.value === '' ? null : Number(event.target.value) })}
          className={inputClasses}
        >
          <option value="">{text.reading.noLevel}</option>
          {[1, 2, 3, 4, 5, 6].map((level) => (
            <option key={level} value={level}>
              {text.reading.levelName(level)}
            </option>
          ))}
        </select>
      </div>
      {field('tags', text.reading.tags, tags, onTags)}
      {field('book', text.reading.book, fields.book ?? '', (value) => setOptional('book', value))}
      {field('unit', text.reading.unit, fields.unit ?? '', (value) => setOptional('unit', value))}
      {field('position', text.reading.position, position, onPosition)}
    </div>
  )
}
