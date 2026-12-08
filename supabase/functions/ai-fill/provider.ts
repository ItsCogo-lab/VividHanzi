/** Plain TypeScript (no Deno APIs) so that vitest can test it. */
import type { AiFillItem, AiFillKind } from './request.ts'

const SYSTEM_PROMPT = `Bạn là trợ lý dịch tiếng Trung sang tiếng Việt cho giáo viên.
Với mỗi mục có "pinyin" (là từ): viết nghĩa tiếng Việt ngắn gọn, đúng với câu trong "context" nếu có.
Với mỗi mục không có "pinyin" (là câu): viết bản dịch tiếng Việt tự nhiên.
Chỉ trả về JSON đúng dạng {"items":[{"id":"…","vi":"…"}]}, mỗi id được cho đúng một mục, không thêm chữ nào khác.`

export function buildChatRequest(kind: AiFillKind, items: AiFillItem[], model: string) {
  return {
    model,
    messages: [
      { role: 'system' as const, content: `${SYSTEM_PROMPT}\nLoại nội dung: ${kind}.` },
      { role: 'user' as const, content: JSON.stringify({ items }) },
    ],
    max_tokens: 4000 as const,
    response_format: { type: 'json_object' as const },
  }
}

function extractJson(text: string): unknown {
  const candidates = [text, text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1], text.match(/\{[\s\S]*\}/)?.[0]]
  for (const c of candidates) {
    if (!c) continue
    try {
      return JSON.parse(c)
    } catch {
      // try the next candidate
    }
  }
  return null
}

export function parseChatReply(body: unknown, askedIds: ReadonlySet<string>): { id: string; vi: string }[] | null {
  const content = (body as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]?.message?.content
  if (typeof content !== 'string') return null
  const items = (extractJson(content) as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return null
  const out: { id: string; vi: string }[] = []
  for (const it of items) {
    const { id, vi } = (it ?? {}) as { id?: unknown; vi?: unknown }
    if (typeof id !== 'string' || !askedIds.has(id) || typeof vi !== 'string' || vi.trim() === '') continue
    out.push({ id, vi: vi.trim().slice(0, 500) })
  }
  return out
}
