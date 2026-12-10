# AI Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the course editor, the AI fixes "Cần kiểm tra pinyin" items and writes draft grammar notes for "Ngữ pháp chưa có ghi chú".

**Architecture:**
- `ai-fill` gets two request kinds, `pinyin` and `grammar_note`. Their pure parsers and builders live in `supabase/functions/ai-fill/reviewFixes.ts`.
- On the admin side, pure helpers in `admin/src/content/course/reviewFixes.ts` work out what to ask and apply the replies.
- `CourseChecks` shows the buttons, and `CourseEditorPage` runs them. It saves with the existing `saveNow` and marks items seen with `markSeen`.

**Tech Stack:** Deno Edge Function (pure TS tested by vitest), React 19, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-ai-review-fixes-design.md`

## Global Constraints

- Code style: single quotes, no semicolons. Admin strings go in `admin/src/text.ts`, in Vietnamese.
- Pinyin request: at most 200 items. `zh` (the word) is at most 100 chars, `context` (the sentence) at most 300 chars, and the total is at most 40000 chars.
- A pinyin reply item is kept only when its tone-marked, space-separated syllable count equals the number of Han characters of the word. A lone `儿` may be `r`.
- Grammar request:
  - `point` is 1–200 chars.
  - `level` is an integer 1–9 or `null`.
  - `examples` holds 0–6 items `{ zh ≤100, vi ≤300 }`.
- Grammar reply:
  - `slug` matches `^[a-z0-9]+(-[a-z0-9]+)*$` and is at most 60 chars.
  - `word`, `pinyin`, `title`, `pattern` and `explanation` are non-empty strings.
  - `examples` holds 1–4 items `{ zh, vi }`.
  - If any of these fail, the whole reply is unusable.
- A duplicate grammar slug is retried with `-2` … `-5`, then that point fails.
- The tests run from the repo root with `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>`. Lint must stay at 7 warning lines.

## Review Focus

- The same word appears in a sentence, the dialogue title and a speaker: every occurrence gets its own id, and each is applied at its own spot.
- A reply arrives after the teacher edited that word's text: the word is skipped (its text no longer equals the asked `zh`).
- A sentence-level pinyin item (`detail` is a whole sentence) asks only for the words that lack pinyin.
- A point's notes run stops on `daily_limit` or a save failure. Other failures skip the point and continue.
- The grammar reply's pinyin may come with tone marks. It is stored without tone marks, in lower case: run it through `normalizePinyin` from `src/features/content/grammar.ts` or the same helper `validateGrammar` uses.

---

### Task 1: ai-fill handles `pinyin` and `grammar_note`

**Files:**
- Create: `supabase/functions/ai-fill/reviewFixes.ts` and `reviewFixes.test.ts`
- Modify: `supabase/functions/ai-fill/index.ts` (dispatch, the same way as `course_lesson`)

**Interfaces (Produces):**
- `export type PinyinItem = { id: string; zh: string; context: string }`
- `export function parsePinyinRequest(body: unknown): { ok: true; kind: 'pinyin'; items: PinyinItem[] } | { ok: false; status: 400; error: 'bad_request' }`
- `export function buildPinyinRequest(items: PinyinItem[], model: string, opts?: { jsonMode?: boolean }): ChatRequest`. The system prompt is in Vietnamese and asks for `{"items":[{"id","pinyin"}]}`.
- `export function parsePinyinReply(body: unknown, asked: Map<string, string>): { id: string; pinyin: string }[] | null`. `asked` maps id → zh. It returns null when nothing is usable.
- `export type GrammarNoteRequest = { point: string; level: number | null; examples: { zh: string; vi: string }[] }`
- `export type GrammarNoteReply = { slug: string; word: string; pinyin: string; title: string; pattern: string; explanation: string; examples: { zh: string; vi: string }[] }`
- `export function parseGrammarNoteRequest(body: unknown): ({ ok: true; kind: 'grammar_note' } & GrammarNoteRequest) | { ok: false; status: 400; error: 'bad_request' }`
- `export function buildGrammarNoteRequest(req: GrammarNoteRequest, model: string, opts?: { jsonMode?: boolean }): ChatRequest`
- `export function parseGrammarNoteReply(body: unknown): GrammarNoteReply | null`
- HTTP responses: `{ items: [...] }` for `pinyin` and `{ note: GrammarNoteReply }` for `grammar_note`. Failures go through the existing `failWith`.

- [ ] Write tests for each parser: valid input, every bound above, a reply with a wrong syllable count dropped while the others are kept, `儿`→`r` accepted, a grammar reply with a bad slug or 0/5 examples giving null, and JSON wrapped in prose or code fences accepted (use the existing `extractJson`).
- [ ] Run them and see them fail. Implement. Run them and see them pass.
- [ ] Wire `index.ts`. Use `IMPORT_MAX_TOKENS` for `grammar_note` and the existing chat max tokens for `pinyin`.
- [ ] Commit: "ai-fill: pinyin and grammar note requests"

### Task 2: Admin, AI fixes pinyin

**Files:**
- Create: `admin/src/content/course/reviewFixes.ts` and `reviewFixes.test.ts`
- Modify:
  - `admin/src/ai/aiApi.ts`: add `callPinyin(client, items: PinyinItem[]): Promise<{ id: string; pinyin: string }[]>`.
  - `admin/src/content/course/CourseChecks.tsx`: add the button.
  - `admin/src/content/course/CourseEditorPage.tsx`: run it.
  - `admin/src/text.ts`
  - The tests of those components.

**Interfaces (Produces):**
- `export function pinyinTargets(course: CourseContent, items: ReviewItem[]): { asks: PinyinItem[]; byItem: Map<string, string[]> }`. `items` are the unseen `uncertain_pinyin` items. `byItem` maps `reviewKey(item)` → the ask ids it covers.
  - Ask id format: `${lessonId}|${place}|${wordIndex}`. `place` is `s<i>` (example sentence) or a reading `SentenceKey` of the dialogue (`title`, `p<i>-speaker`, `p<i>-<j>`).
  - Matching rule: when `detail` is the text of a whole sentence or speaker in the lesson, ask for its words lacking pinyin. Otherwise ask for every word whose `text === detail` in that lesson.
- `export function applyPinyin(course: CourseContent, results: { id: string; pinyin: string }[], asked: Map<string, string>): { course: CourseContent; done: Set<string> }`. It sets `pinyin` with `setWord` only where the word's text still equals `asked.get(id)`, and returns the applied ids.
- UI:
  - At the top of the "Cần xem" block, a button `text.course.checks.aiPinyin(n)` = `AI sửa pinyin (${n} chỗ)`. It shows only when n > 0 and is disabled while running. The progress line reads `AI đang sửa pinyin… ${done}/${n}`.
  - Batches go through `chunkItems`. After each batch, the page calls `saveNow` with `applyPinyin`, then `markSeen` the items whose ask ids are all done.
  - At the end, the toast reads `Đã sửa pinyin ${done}/${n} chỗ.` Errors are toasted with the existing AI error messages.
  - While running, `beforeunload` is guarded the same way as in `AiFillButton`.

- [ ] Tests:
  - `pinyinTargets` covers word items, sentence items, the speaker/title/sentence places, and a lesson no longer in the course.
  - `applyPinyin` skips a changed word.
  - On the page (with a fake `functions.invoke`), clicking the button saves the pinyin and hides the item.
- [ ] Implement, run the course tests plus tsc and lint, then commit: "Admin: AI fixes uncertain pinyin across the course".

### Task 3: Admin, AI writes grammar notes

**Files:**
- Modify:
  - `admin/src/ai/aiApi.ts`: add `callGrammarNote(client, req: GrammarNoteRequest): Promise<GrammarNoteReply>`.
  - `admin/src/content/course/reviewFixes.ts`: add the helpers below.
  - `CourseChecks.tsx`, `CourseEditorPage.tsx`, `text.ts` and their tests.

**Interfaces (Produces):**
- `export function grammarNoteRequest(course: CourseContent, items: ReviewItem[]): GrammarNoteRequest`.
  - `point` is the items' detail and `level` is the course level.
  - `examples` are up to 6 example sentences from the items' lessons, as `{ zh: sentence text, vi: translation.vi }`. Sentences without vi are skipped.
- `export function grammarDraft(reply: GrammarNoteReply): GrammarContent`
- UI:
  - Each grammar row gets the button `AI viết ghi chú`. The section header gets `AI viết cả ${n} ghi chú (${n} lượt AI)`.
  - Per point, the page:
    1. calls `callGrammarNote`;
    2. calls `createContent(client, 'grammar', slug, grammarDraft(reply), '')`, retrying `-2`..`-5` on `AdminApiError` kind `duplicate`;
    3. attaches the slug to the point's lessons with the existing attach logic (`saveNow`);
    4. calls `markSeen`.
  - The all-points run goes one point at a time. It stops on `daily_limit` or a save failure and skips the point on other errors.
  - The final toast reads `AI đã viết ${n} ghi chú nháp. Mở mục Ngữ pháp để xem và gửi duyệt.`
- `grammarNotes` (the list from the attach feature) gets the new slug.

- [ ] Tests:
  - `grammarNoteRequest` caps examples at 6 and skips sentences without vi.
  - `grammarDraft` maps the fields.
  - On the page, one point creates a grammar draft (`create_content` with `p_kind: 'grammar'`), saves the lessons' grammar and hides the point.
  - A duplicate slug retries with `-2`.
  - The all-points run stops on `daily_limit`.
- [ ] Implement, run the full suite, tsc, lint and `npm run build:admin`, then commit: "Admin: AI writes draft grammar notes for points without one".
