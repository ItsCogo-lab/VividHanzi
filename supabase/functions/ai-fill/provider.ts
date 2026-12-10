/** Plain TypeScript (no Deno APIs) so that vitest can test it. */
import type { AiFillItem, AiFillKind } from './request.ts'

const SYSTEM_PROMPT = `Bạn là trợ lý dịch tiếng Trung sang tiếng Việt cho giáo viên.
Với mỗi mục có "pinyin" (là từ): viết nghĩa tiếng Việt ngắn gọn, đúng với câu trong "context" nếu có.
Với mỗi mục không có "pinyin" (là câu): viết bản dịch tiếng Việt tự nhiên.
Với mỗi mục có "en": dịch đoạn tiếng Anh trong "en" sang tiếng Việt ("zh" là chữ Hán đang được giải thích, giữ nguyên chữ Hán nếu có trong đoạn).
Chỉ trả về JSON đúng dạng {"items":[{"id":"…","vi":"…"}]}, mỗi id được cho đúng một mục, không thêm chữ nào khác.`

/** Items per provider call: 200 items would overflow max_tokens. */
export const PROVIDER_BATCH = 50

export function splitForProvider<T>(items: T[]): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += PROVIDER_BATCH) out.push(items.slice(i, i + PROVIDER_BATCH))
  return out
}

export function buildChatRequest(kind: AiFillKind, items: AiFillItem[], model: string, opts: { jsonMode?: boolean } = {}) {
  const request = {
    model,
    messages: [
      { role: 'system' as const, content: `${SYSTEM_PROMPT}\nLoại nội dung: ${kind}.` },
      { role: 'user' as const, content: JSON.stringify({ items }) },
    ],
    max_tokens: 4000 as number,
  }
  // Some providers reject response_format; the caller retries with jsonMode: false.
  return opts.jsonMode === false ? request : { ...request, response_format: { type: 'json_object' as const } }
}

export function extractJson(text: string): unknown {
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

export type ChatRequest = ReturnType<typeof buildChatRequest>

/**
 * Provider-specific fields added to every request. DeepSeek models think by
 * default and their thinking counts against max_tokens: a long extraction then
 * ends with finish_reason "length" and no answer, so thinking is turned off.
 */
export function providerExtras(baseUrl: string): Record<string, unknown> {
  let host = ''
  try {
    host = new URL(baseUrl).hostname
  } catch {
    return {}
  }
  return host === 'api.deepseek.com' ? { thinking: { type: 'disabled' } } : {}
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
