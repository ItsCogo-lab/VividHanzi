/** Plain TypeScript (no Deno APIs) so that vitest can test it. */
import { extractJson, type ChatRequest } from './provider.ts'

export type OutlineLesson = { title: string; from: number; to: number }
export type OutlineChapter = { title: string; lessons: OutlineLesson[] }
export type ImportOutline = { chapters: OutlineChapter[]; skipped: OutlineLesson[] }
export type CourseOutlineRequest =
  | { ok: true; kind: 'course_outline'; digest: string; pageCount: number }
  | { ok: false; status: 400; error: 'bad_request' }

export const OUTLINE_LIMITS = { digest: 40000, pages: 2000, title: 200 }

export function parseCourseOutlineRequest(body: unknown): CourseOutlineRequest {
  const bad = { ok: false, status: 400, error: 'bad_request' } as const
  const { digest, pageCount } = (body ?? {}) as { digest?: unknown; pageCount?: unknown }
  if (typeof digest !== 'string' || digest.trim() === '' || digest.length > OUTLINE_LIMITS.digest) return bad
  if (!Number.isInteger(pageCount) || (pageCount as number) < 1 || (pageCount as number) > OUTLINE_LIMITS.pages) return bad
  return { ok: true, kind: 'course_outline', digest, pageCount: pageCount as number }
}

const SYSTEM_PROMPT = `Bạn là trợ lý giúp giáo viên chia một giáo trình tiếng Trung (PDF) thành khoá học.
Bạn nhận bản tóm tắt các trang; số trang là số trong dấu [pN] ở đầu mỗi trang.
Hãy đề xuất dàn ý gồm các chương, mỗi chương gồm các bài. Tên chương và tên bài viết bằng tiếng Việt.
Mỗi bài là một đơn vị học có hội thoại hoặc bài khoá; nếu một bài của sách có hai hội thoại thì tách thành hai bài trong cùng một chương.
Phần không phải bài học (lời nói đầu, mục lục, phụ lục, nhập môn phát âm) đưa vào "skipped".
Mỗi bài có "from" và "to" là trang đầu và trang cuối (số nguyên, trong khoảng số trang của sách).
Các khoảng trang của bài theo đúng thứ tự trong sách, liền nhau và không chồng lên nhau; các chương theo đúng thứ tự bài/đơn vị của sách.
Khi các dòng của "Mục lục PDF" bắt đầu bằng "- " thì đó là mục con (ví dụ hội thoại) của dòng ngay phía trên; hãy dùng số trang của chúng.
Chỉ trả về JSON đúng dạng {"chapters":[{"title":"…","lessons":[{"title":"…","from":n,"to":n}]}],"skipped":[{"title":"…","from":n,"to":n}]}, không thêm chữ nào khác.`

export function buildOutlineRequest(digest: string, pageCount: number, model: string, opts: { jsonMode?: boolean } = {}): ChatRequest {
  const request = {
    model,
    messages: [
      { role: 'system' as const, content: SYSTEM_PROMPT },
      { role: 'user' as const, content: `Sách có ${pageCount} trang.\n${digest}` },
    ],
    max_tokens: 4000 as const,
  }
  // Some providers reject response_format; the caller retries with jsonMode: false.
  return opts.jsonMode === false ? request : { ...request, response_format: { type: 'json_object' as const } }
}

/** Keeps the usable lessons; anything broken is dropped rather than failing the whole outline. */
export function parseOutlineReply(body: unknown, pageCount: number): ImportOutline | null {
  const content = (body as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]?.message?.content
  if (typeof content !== 'string') return null
  const parsed = extractJson(content) as { chapters?: unknown; skipped?: unknown } | null
  if (!parsed || !Array.isArray(parsed.chapters)) return null

  const lesson = (raw: unknown): OutlineLesson | null => {
    const { title, from, to } = (raw ?? {}) as { title?: unknown; from?: unknown; to?: unknown }
    if (typeof title !== 'string' || title.trim() === '') return null
    if (!Number.isInteger(from) || !Number.isInteger(to)) return null
    const [a, b] = [from as number, to as number]
    if (a < 1 || b > pageCount || a > b) return null
    return { title: title.trim().slice(0, OUTLINE_LIMITS.title), from: a, to: b }
  }
  const lessons = (raw: unknown) => (Array.isArray(raw) ? raw.map(lesson).filter((l): l is OutlineLesson => l !== null) : [])

  const chapters: OutlineChapter[] = []
  for (const raw of parsed.chapters) {
    const { title, lessons: rawLessons } = (raw ?? {}) as { title?: unknown; lessons?: unknown }
    const kept = lessons(rawLessons)
    if (typeof title !== 'string' || title.trim() === '' || kept.length === 0) continue
    chapters.push({ title: title.trim().slice(0, OUTLINE_LIMITS.title), lessons: kept })
  }
  return chapters.length > 0 ? { chapters, skipped: lessons(parsed.skipped) } : null
}
