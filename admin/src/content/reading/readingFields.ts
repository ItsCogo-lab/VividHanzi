/** Tags typed as one comma-separated field: trimmed, lower-cased, without blanks or duplicates. */
export function parseTags(value: string): string[] {
  const tags: string[] = []
  for (const part of value.split(/[,，]/)) {
    const tag = part.trim().toLowerCase()
    if (tag !== '' && !tags.includes(tag)) tags.push(tag)
  }
  return tags
}

/** The order number from its field: absent when empty or not a whole number. */
export function parsePosition(value: string): number | undefined {
  const trimmed = value.trim()
  return /^\d+$/.test(trimmed) ? Number(trimmed) : undefined
}
