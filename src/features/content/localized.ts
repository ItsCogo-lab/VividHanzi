import { isRecord } from '../../lib/guards.ts'
import type { ContentLanguage, LocalizedText } from './types.ts'

/** The text in the requested language if it has content, else the other language (and which one it was), else null. */
export function pickLocalizedWithLanguage(
  text: LocalizedText | undefined,
  language: ContentLanguage,
): { text: string; language: ContentLanguage } | null {
  if (!text) return null
  const other: ContentLanguage = language === 'vi' ? 'en' : 'vi'
  const wanted = text[language]
  if (wanted !== undefined && wanted.trim() !== '') return { text: wanted, language }
  const fallback = text[other]
  if (fallback !== undefined && fallback.trim() !== '') return { text: fallback, language: other }
  return null
}

/** The text in the requested language if it has content, else the other language, else ''. */
export function pickLocalized(text: LocalizedText | undefined, language: ContentLanguage): string {
  return pickLocalizedWithLanguage(text, language)?.text ?? ''
}

/** `vi` must be a string (it may be empty); `en` a string or missing. */
export function parseLocalizedText(value: unknown): LocalizedText | null {
  if (!isRecord(value) || typeof value.vi !== 'string') return null
  if (value.en === undefined) return { vi: value.vi }
  if (typeof value.en !== 'string') return null
  return { vi: value.vi, en: value.en }
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
}
