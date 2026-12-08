# Admin — Kế hoạch 3: Ghi chú ngữ pháp (soạn, duyệt, xuất bản, người học nhận về) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giáo viên soạn ghi chú ngữ pháp song ngữ (giải thích, mẫu câu, ví dụ Tatoeba hoặc tự viết) trong admin, admin duyệt và xuất bản bằng cùng quy trình với bộ từ; trang mục từ của app người học hiện ghi chú đã xuất bản thay/cạnh 31 ghi chú đóng gói; 31 ghi chú có sẵn được seed vào database.

**Architecture:** Mô hình `GrammarContent` thuần TS ở `src/features/content/grammar.ts` (parse/validate/chuyển sang kiểu hiển thị). App người học đổi `GrammarNotes` sang kiểu hiển thị chung `GrammarNote`, gộp ghi chú đóng gói với ghi chú đã xuất bản từ `usePublishedContent()` (kế hoạch 2). Admin tách phần riêng từng loại nội dung thành "bộ điều hợp" (`contentKinds`) để màn Duyệt và điều hướng dùng chung cho bộ từ và ngữ pháp. Không có thay đổi SQL: `content_missing_vi` đã có hợp đồng cho `grammar`.

**Tech Stack:** React 19, TypeScript strict, Vite 8, Tailwind v4, React Router 8, Vitest + Testing Library, Supabase (REST cho seed).

**Spec:** `docs/superpowers/specs/2026-12-07-admin-design.md` (mục 5.2 kiểu `grammar`, 5.3 "Ngữ pháp", 5.4 "Soạn ngữ pháp"). Kế hoạch trước: `docs/superpowers/plans/2026-12-07-admin-2-topic-sets.md` (mục cuối).

## Global Constraints

- Mọi quy tắc kế hoạch 1–2 vẫn áp dụng (TS strict, `npm run check` xanh mỗi task, không thêm dependency runtime, `src/` không import `admin/`, UI admin tiếng Việt, `updatedAt` luôn là chuỗi nguyên gốc khi gửi lại server, không gọi mạng tới Supabase thật trong test hay khi kiểm tra).
- Hợp đồng `vi` bắt buộc của `grammar` (khớp `content_missing_vi`): `title.vi`, `explanation.vi`, và `examples[*].translation.vi` của mọi ví dụ **không có khoá** `tatoebaId` — xét theo **sự có mặt của khoá**, không theo giá trị. Kiểm tra TS có thể chặt hơn SQL (bỏ mọi khoảng trắng bằng `trim()`), không bao giờ lỏng hơn.
- Id ghi chú = slug nội dung = `GrammarPoint.id` hiện có (đều khớp `^[a-z0-9]+(-[a-z0-9]+)*$`).
- Ví dụ Tatoeba giữ nguyên `tatoebaId`, `zh`, `author` và bản dịch tiếng Anh gốc (giấy phép CC BY 2.0 FR yêu cầu ghi công); giáo viên chỉ thêm bản dịch tiếng Việt.
- Ghi chú đã gỡ xuất bản mà trùng id với ghi chú đóng gói → người học thấy lại bản đóng gói (giống quy tắc bộ từ của kế hoạch 2). Ghi chú đã gỡ không có bản đóng gói → không hiện.
- App người học hiển thị `pickLocalized(…, 'vi')` cho tới khi có cài đặt ngôn ngữ (kế hoạch 5).

## Review Focus

1. **Ghi chú đã xuất bản trùng id với ghi chú đóng gói**: trang mục từ chỉ hiện một ghi chú (bản xuất bản). Test ở Task 2.
2. **Ví dụ giáo viên tự viết (không có Tatoeba)**: hiện câu và bản dịch, không có dòng ghi công Tatoeba và không có link hỏng. Ghi chú không có `reference`: không có dòng "Learn more". Test ở Task 2.
3. **Ví dụ Tatoeba có `tatoebaId` nhưng chưa có `vi`**: được gửi duyệt và xuất bản (miễn theo khoá), admin chỉ thấy cảnh báo. Test ở Task 1 và Task 5.
4. **Mở `/content/:id` của một ghi chú ngữ pháp**: ra trình soạn ngữ pháp, không phải trình soạn bộ từ; màn Duyệt hiện xem trước ngữ pháp. Test ở Task 3.
5. **Không có Supabase / mất mạng**: trang mục từ vẫn hiện 31 ghi chú đóng gói như trước. Test ở Task 2.

---

### Task 1: Mô hình nội dung ngữ pháp và kiểu hiển thị chung

**Files:**
- Create: `src/features/content/grammar.ts`
- Modify: `src/features/grammar/types.ts`, `src/features/grammar/grammar.ts`
- Test: `src/features/content/grammar.test.ts`, `src/features/grammar/grammar.test.ts` (thêm ca)

**Interfaces:**
- Consumes: `LocalizedText`, `parseLocalizedText`, `pickLocalized` (`src/features/content/localized.ts`); `isRecord` (`src/lib/guards.ts`).
- Produces trong `src/features/content/grammar.ts`:
  - `type GrammarContentExample = { tatoebaId: number; zh: string; author: string; translation: LocalizedText } | { zh: string; translation: LocalizedText }` — biến thể Tatoeba nhận biết bằng `'tatoebaId' in example`.
  - `interface GrammarContent { word: string; pinyin: string; alsoShownOn: string[]; title: LocalizedText; pattern: string; explanation: LocalizedText; examples: GrammarContentExample[]; reference: { title: string; url: string } | null }`.
  - `emptyGrammar(): GrammarContent` (chuỗi rỗng, mảng rỗng, `reference: null`).
  - `parseGrammarContent(data: unknown): GrammarContent | null` — chỉ kiểm cấu trúc; `null` khi `word`/`pinyin`/`pattern` không phải chuỗi hoặc `title`/`explanation` không parse được; ví dụ sai dạng bị bỏ; `alsoShownOn` thiếu → `[]`; `reference` thiếu/sai → `null`. Không bao giờ `null` vì thiếu `vi`.
  - `validateGrammar(content: GrammarContent): { errors: string[]; warnings: string[] }` — lỗi (đúng chuỗi): `Thiếu từ`, `Thiếu pinyin`, `Thiếu tiêu đề tiếng Việt`, `Thiếu mẫu câu`, `Thiếu giải thích tiếng Việt`, `Cần ít nhất một ví dụ`, `Ví dụ {n} thiếu bản dịch tiếng Việt` (chỉ ví dụ không có khoá `tatoebaId`; `n` đếm từ 1), `Ví dụ {n} không chứa "{word}"` (câu `zh` không chứa `word` lẫn từ nào trong `alsoShownOn`); cảnh báo: `{n} ví dụ Tatoeba chưa có bản dịch tiếng Việt` khi `n > 0`. So sánh rỗng dùng `trim()`.
  - `toGrammarNote(slug: string, content: GrammarContent): GrammarNote`.
- Produces trong `src/features/grammar/types.ts` (giữ nguyên `GrammarPoint`, `GrammarExample` của dữ liệu đóng gói):
  - `interface GrammarNoteExample { zh: string; translation: string; tatoeba: { id: number; author: string } | null }`.
  - `interface GrammarNote { id: string; word: string; pinyin: string; alsoShownOn?: readonly string[]; title: string; pattern: string; explanation: string; examples: readonly GrammarNoteExample[]; reference: { title: string; url: string } | null }`.
- Produces trong `src/features/grammar/grammar.ts`:
  - `fromBundledPoint(point: GrammarPoint): GrammarNote` (`translation = example.en`, `tatoeba = { id, author }`).
  - `getGrammarPoints` trở thành generic: `getGrammarPoints<T extends { word: string; pinyin: string; alsoShownOn?: readonly string[] }>(item: StudyItem, points: readonly T[]): T[]` — cùng quy tắc lọc như hiện nay; tham số `points` thành bắt buộc (cập nhật các lời gọi và test hiện có, truyền `grammarPoints`).
- `toGrammarNote`: `title`/`explanation` = `pickLocalized(…, 'vi')`; ví dụ: `translation` = `pickLocalized(translation, 'vi')`, `tatoeba` = `{ id, author }` cho biến thể Tatoeba, `null` cho ví dụ tự viết; `alsoShownOn` rỗng → bỏ trường.

- [ ] **Step 1: Viết test** `grammar.test.ts` (content): parse bản đủ giữ nguyên; ví dụ sai dạng bị bỏ; thiếu `vi` vẫn parse; `reference` sai → `null`; mỗi lỗi/cảnh báo của `validateGrammar` với dữ liệu tối thiểu; ví dụ Tatoeba thiếu `vi` → chỉ cảnh báo; ví dụ tự viết thiếu `vi` → lỗi `Ví dụ 2 thiếu bản dịch tiếng Việt` khi là ví dụ thứ hai; câu chỉ chứa từ trong `alsoShownOn` → hợp lệ; `toGrammarNote` lấy `en` khi `vi` rỗng, ví dụ tự viết có `tatoeba: null`.
- [ ] **Step 2: Viết test** trong `src/features/grammar/grammar.test.ts`: `fromBundledPoint` giữ id, ánh xạ `en` → `translation` và `tatoeba`; `getGrammarPoints(item, notes)` hoạt động với mảng `GrammarNote`.
- [ ] **Step 3:** `npx vitest run src/features/content src/features/grammar` → FAIL.
- [ ] **Step 4:** Viết code; sửa lời gọi `getGrammarPoints` hiện có cho khớp chữ ký mới.
- [ ] **Step 5:** PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Add grammar content and a shared grammar note shape"`

### Task 2: App người học hiện ghi chú ngữ pháp đã xuất bản

**Files:**
- Create: `src/features/grammar/useGrammarNotes.ts`, `src/features/grammar/mergeGrammarNotes.ts`
- Modify: `src/features/grammar/components/GrammarNotes.tsx`, `src/i18n/en.ts`, `src/i18n/es.ts` (nếu cần chuỗi mới)
- Test: `src/features/grammar/mergeGrammarNotes.test.ts`, `src/features/grammar/components/GrammarNotes.test.tsx` (mới hoặc thêm vào test trang mục từ hiện có)

**Interfaces:**
- Consumes: `usePublishedContent()` (kế hoạch 2); `parseGrammarContent`, `toGrammarNote`, `fromBundledPoint`, `getGrammarPoints` (Task 1); `grammarPoints` (`src/data/grammar.ts`).
- Produces:
  - `mergeGrammarNotes(bundled: readonly GrammarNote[], published: readonly PublishedContent[]): GrammarNote[]` — lấy mục `kind === 'grammar'` parse được; mục **không** `retired` cùng `id` thay bản đóng gói tại chỗ; mục không `retired` id mới nối cuối; mục `retired` bị bỏ qua (bản đóng gói cùng id, nếu có, giữ nguyên).
  - `useGrammarNotes(): readonly GrammarNote[]` — `useMemo` trên `items` của `usePublishedContent()`, bản đóng gói = `grammarPoints.map(fromBundledPoint)` (tính một lần ở cấp module).
  - `GrammarNotes` dùng `getGrammarPoints(item, useGrammarNotes())` và render `GrammarNote`: dòng dịch = `example.translation`; dòng ghi công Tatoeba chỉ khi `example.tatoeba !== null`; khối "Learn more" chỉ khi `reference !== null`; khoá React của ví dụ = `tatoeba?.id ?? 'own-' + index`.

- [ ] **Step 1: Viết test** `mergeGrammarNotes.test.ts`: bản xuất bản `de-possession` thay bản đóng gói, tổng số không đổi; id mới nối cuối; bản `retired` trùng id → giữ bản đóng gói; bản `retired` id mới → không có; dữ liệu hỏng → bỏ qua.
- [ ] **Step 2: Viết test** component (dùng `renderWithProviders` + `contentConfig` + `fetchFn` giả như các test trang study của kế hoạch 2): mục từ `的` hiện tiêu đề tiếng Việt của ghi chú xuất bản thay cho tiêu đề tiếng Anh đóng gói; ghi chú có ví dụ tự viết không có link `tatoeba.org` cho ví dụ đó; ghi chú `reference: null` không có chữ "Learn more"; không cấu hình Supabase → vẫn hiện ghi chú đóng gói.
- [ ] **Step 3:** `npx vitest run src/features/grammar` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** PASS; `npm run check` → xanh (test hiện có của `grammar.test.ts` kiểm ví dụ Tatoeba trong `public/examples` vẫn qua).
- [ ] **Step 6: Commit** `git commit -m "Show published grammar notes in the learner app"`

### Task 3: Admin dùng chung màn Duyệt và điều hướng cho nhiều loại nội dung

**Files:**
- Create: `admin/src/content/kinds.tsx`, `admin/src/content/ContentEditorRoute.tsx`, `admin/src/content/grammar/GrammarPreview.tsx`, `admin/src/content/grammar/grammarDiff.ts`
- Modify: `admin/src/content/ReviewPage.tsx`, `admin/src/AdminRoutes.tsx`, `admin/src/content/contentApi.ts` (`contentTitle` cho `grammar`), `admin/src/content/ContentListPage.tsx` (link `Tạo ghi chú ngữ pháp mới` → `/content/new?kind=grammar`), `admin/src/text.ts`
- Test: `admin/src/content/grammar/grammarDiff.test.ts`, `admin/src/content/ContentEditorRoute.test.tsx`, `admin/src/content/ReviewPage.test.tsx` (thêm ca ngữ pháp), `admin/src/content/contentApi.test.ts` (thêm ca `contentTitle`)

**Interfaces:**
- Produces:
  - Trong `kinds.tsx`: `interface ContentKindAdapter<T> { kind: ContentKind; parse(data: unknown): T | null; empty(): T; itemIds(content: T): StudyItemId[]; validate(content: T, hasItem: (id: StudyItemId) => boolean): { errors: string[]; warnings: string[] }; diff(published: T | null, draft: T): string[]; Preview: ComponentType<{ slug: string; content: T }> }`; `topicSetKind` (bọc các hàm hiện có của kế hoạch 2) và `grammarKind` (`itemIds` → `[]`, `validate` bỏ qua `hasItem`); `getKindAdapter(kind: ContentKind): ContentKindAdapter<unknown> | null` (`reading` → `null`).
  - `diffGrammar(published: GrammarContent | null, draft: GrammarContent): string[]` — nhãn: `Từ`, `Pinyin`, `Từ liên quan`, `Tiêu đề (vi)`, `Tiêu đề (en)`, `Mẫu câu`, `Giải thích (vi)`, `Giải thích (en)`, `Thêm {n} ví dụ`, `Bỏ {n} ví dụ`, `Sửa ví dụ`, `Liên kết tham khảo`; `null` → `['Ghi chú mới']`. Ví dụ so khớp theo `tatoebaId` nếu có, không thì theo `zh`.
  - `GrammarPreview({ slug, content })` — hiện từ + pinyin, tiêu đề, mẫu câu, giải thích, danh sách ví dụ (câu, bản dịch, nhãn `Tatoeba #{id} · {author}` hoặc `Tự viết`), liên kết tham khảo nếu có. Không dùng component cần provider của app người học.
  - `ContentEditorRoute` cho `/content/:id`: đọc `kind` của dòng (`from('content').select('kind').eq('id', id).maybeSingle()`), render `TopicSetEditorPage` hoặc `GrammarEditorPage` (Task 5; trong task này dùng chỗ giữ tạm `GrammarEditorPlaceholder` hiện `Trình soạn ngữ pháp` để test điều hướng); `/content/new?kind=grammar` cũng đi qua đây.
  - `ReviewPage` dùng `getKindAdapter(row.kind)`: xem trước bằng `adapter.Preview`, thay đổi bằng `adapter.diff`, kiểm hợp lệ bằng `adapter.validate` (chờ `useLoadItems(adapter.itemIds(draft))`); loại không có adapter → `Chưa hỗ trợ loại nội dung này.`
  - `contentTitle('grammar', draft)` → `{word} · {pickLocalized(title, 'vi')}`; hỏng → `(chưa có tiêu đề)`.

- [ ] **Step 1: Viết test** `grammarDiff.test.ts` cho từng nhãn, `[]` khi giống, `['Ghi chú mới']` khi `null`.
- [ ] **Step 2: Viết test** `ContentEditorRoute.test.tsx`: dòng `topic_set` → thấy trình soạn bộ từ; dòng `grammar` → thấy `Trình soạn ngữ pháp`; không tìm thấy → trang không tìm thấy.
- [ ] **Step 3: Viết test** thêm vào `ReviewPage.test.tsx`: dòng `grammar` hiện xem trước ngữ pháp (tiêu đề, mẫu câu) và danh sách thay đổi ngữ pháp; `Xuất bản` bị khoá khi thiếu tiêu đề `vi`. Các test bộ từ hiện có vẫn qua.
- [ ] **Step 4:** `npx vitest run admin/src/content` → FAIL.
- [ ] **Step 5:** Viết code.
- [ ] **Step 6:** PASS; `npm run check` → xanh.
- [ ] **Step 7: Commit** `git commit -m "Admin: per-kind content adapters for review and editing routes"`

### Task 4: Nguồn ví dụ Tatoeba cho trình soạn ngữ pháp

**Files:**
- Create: `admin/src/content/grammar/tatoebaExamples.ts`, `admin/src/content/grammar/useTatoebaExamples.ts`
- Test: `admin/src/content/grammar/tatoebaExamples.test.ts`

**Interfaces:**
- Consumes: `loadExampleSet(level, fetchFn)` (`src/features/dictionary/examples.ts`), kiểu `ExampleSet` (`src/features/dictionary/types.ts`); `useRuntimeSources()` (lấy `fetchFn`).
- Produces:
  - `interface TatoebaCandidate { tatoebaId: number; zh: string; en: string; author: string }`.
  - `findTatoebaExamples(sets: readonly ExampleSet[], words: readonly string[], limit: number): TatoebaCandidate[]` — câu có `zh` chứa ít nhất một chuỗi trong `words` (bỏ chuỗi rỗng); bỏ trùng `tatoebaId`; câu ngắn trước (theo độ dài `zh`), rồi `tatoebaId` tăng dần; tối đa `limit`.
  - `useTatoebaExamples(words: readonly string[]): { status: 'idle' | 'loading' | 'ready' | 'error'; candidates: TatoebaCandidate[] }` — nạp 4 bộ HSK 1–4 một lần cho mỗi lần mount (song song), lọc với `limit = 20`; `words` rỗng → `idle`.

- [ ] **Step 1: Viết test** `findTatoebaExamples`: lọc theo từ chính và từ trong danh sách; bỏ trùng giữa các cấp; thứ tự ngắn trước; giới hạn; danh sách từ rỗng → `[]`.
- [ ] **Step 2:** `npx vitest run admin/src/content/grammar` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Admin: find Tatoeba example sentences for a grammar note"`

### Task 5: Trình soạn ghi chú ngữ pháp

**Files:**
- Create: `admin/src/content/grammar/GrammarEditorPage.tsx`, `admin/src/content/grammar/GrammarExamples.tsx`
- Modify: `admin/src/content/ContentEditorRoute.tsx` (thay chỗ giữ tạm), `admin/src/text.ts`
- Test: `admin/src/content/grammar/GrammarEditorPage.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`GrammarContent`, `emptyGrammar`, `parseGrammarContent`, `validateGrammar`); Task 3 (`GrammarPreview`); Task 4 (`useTatoebaExamples`); `getContent`, `createContent`, `saveContent`, `submitContent` (kế hoạch 2); `SourceFields`, `StatusBadge`, `toFailure` (`admin/src/content/contentFailure.ts`) đã có.
- Hành vi (theo khuôn `TopicSetEditorPage`: tạo mới bằng slug, lưu nháp, gửi duyệt, xung đột → tải lại, ghi chú người duyệt, link `Duyệt` chỉ cho admin, `Tải lại` đặt trạng thái đang tải trước):
  - Trường: `Từ`, `Pinyin (không dấu, vd. "de", "sui ran")`, `Từ liên quan (cách nhau bằng dấu phẩy)`, `Tiêu đề (tiếng Việt)`, `Tiêu đề (tiếng Anh)`, `Mẫu câu (các phần cách nhau bằng " + ")`, `Giải thích (tiếng Việt)` (textarea), `Giải thích (tiếng Anh)` (textarea), `Liên kết tham khảo — tiêu đề`, `Liên kết tham khảo — URL` (cả hai trống → `reference: null`; một trống → lỗi `Liên kết tham khảo cần cả tiêu đề và URL`, thêm vào lỗi hiện trong editor, chặn gửi duyệt).
  - `GrammarExamples`: danh sách ví dụ có `Lên`/`Xuống`/`Bỏ`; mỗi ví dụ Tatoeba hiện câu, bản dịch tiếng Anh (chỉ đọc), `Tatoeba #{id} · {author}` và ô `Bản dịch tiếng Việt`; mỗi ví dụ tự viết có ô `Câu tiếng Trung`, `Bản dịch tiếng Việt`, `Bản dịch tiếng Anh`. Khung `Thêm ví dụ Tatoeba` liệt kê `useTatoebaExamples([word, ...alsoShownOn])` với nút `Thêm` (đã có → `Đã có`); nút `Thêm ví dụ tự viết`.
  - Khung phải: `GrammarPreview` + lỗi/cảnh báo của `validateGrammar` (cộng lỗi liên kết tham khảo).
  - `Gửi duyệt` khoá khi còn lỗi, chưa tích xác nhận nguồn, hoặc nguồn trống.

- [ ] **Step 1: Viết test** (fake client; `fetchFn` giả trả `public/examples/hsk1.json` thu nhỏ cho `loadExampleSet`):
  - Tạo mới slug `ba-disposal` → `create_content` với `p_kind: 'grammar'`.
  - Nhập từ `的` → khung Tatoeba liệt kê câu chứa `的`; `Thêm` → ví dụ xuất hiện với nhãn Tatoeba; lưu → `p_draft.examples[0]` có `tatoebaId`, `author`, `translation.en`.
  - `Thêm ví dụ tự viết` để trống bản dịch `vi` → thấy `Ví dụ 1 thiếu bản dịch tiếng Việt`, `Gửi duyệt` khoá.
  - Ví dụ Tatoeba không có `vi` → chỉ cảnh báo `1 ví dụ Tatoeba chưa có bản dịch tiếng Việt`, gửi duyệt được khi đủ phần còn lại.
  - Chỉ điền tiêu đề liên kết → thấy `Liên kết tham khảo cần cả tiêu đề và URL`.
  - Lưu gửi `p_expected_updated_at` đúng chuỗi; rpc trả `PT409` → thông báo xung đột + `Tải lại`.
- [ ] **Step 2:** `npx vitest run admin/src/content/grammar` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Admin: grammar note editor"`

### Task 6: Seed 31 ghi chú có sẵn + tài liệu

**Files:**
- Modify: `scripts/content/seedRows.ts` (thêm `buildGrammarSeedRows`), `scripts/content/seedTopics.ts` (seed cả ngữ pháp; giữ tên lệnh `content:seed`), `docs/ADMIN.md`, `docs/ARCHITECTURE.md`
- Test: `scripts/content/seedRows.test.ts`

**Interfaces:**
- Consumes: `grammarPoints` (`src/data/grammar.ts`), `GrammarContent` (Task 1), `planSeedAction`, `SEED_SOURCE` (đã có).
- Produces: `buildGrammarSeedRows(points: readonly GrammarPoint[], authorId: string)` — cùng dạng kết quả với `buildTopicSeedRows` nhưng `kind: 'grammar'`, `slug: point.id`, `draft` = `{ word, pinyin, alsoShownOn: point.alsoShownOn ?? [], title: { vi: '', en: point.title }, pattern, explanation: { vi: '', en: point.explanation }, examples: point.examples.map(e => ({ tatoebaId: e.tatoebaId, zh: e.zh, author: e.author, translation: { vi: '', en: e.en } })), reference: point.reference }`.
- Script in `added`/`repaired`/`skip` kèm tiền tố loại: `topic_set <slug>` / `grammar <slug>`.
- Tài liệu: `docs/ADMIN.md` cập nhật mục seed (31 ghi chú ngữ pháp, chạy lại an toàn) và mục "Writing content" (ghi chú ngữ pháp, ví dụ Tatoeba cần giữ ghi công). `docs/ARCHITECTURE.md` thêm `admin/src/content/grammar/`.

- [ ] **Step 1: Viết test**: 31 dòng; slug dòng đầu = `grammarPoints[0].id`; ví dụ giữ `tatoebaId` và `author`; `title.vi === ''`; `parseGrammarContent(draft)` không trả `null` cho mọi dòng.
- [ ] **Step 2:** `npx vitest run scripts/content` → FAIL.
- [ ] **Step 3:** Viết code + tài liệu.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5:** Chạy thử local (như kế hoạch 2): `npm run db:reset`, tạo admin, seed → 17 `added topic_set …` + 31 `added grammar …`; chạy lại → 48 `skip`; `select kind, count(*) from public.content_published group by kind` → 17/31; cuối cùng `npm run db:reset`.
- [ ] **Step 6: Commit** `git commit -m "Seed the built-in grammar notes"`

---

## Ghi chú phạm vi

- Ví dụ tự viết không lưu `tokens` (spec 5.2): app người học đã tự sinh pinyin cho câu ví dụ lúc hiển thị (`ExampleText`), nên chưa cần lưu sẵn; giáo viên chưa chọn được cách đọc cho chữ đa âm trong ví dụ của mình.
- Tên tiếng Việt / giải thích tiếng Việt hiện cho người học ngay (ưu tiên `vi`), nhưng chuỗi giao diện "Grammar", "Learn more…" vẫn tiếng Anh cho tới khi dịch giao diện.
- Không làm trong kế hoạch này: các mục còn lại ở cuối kế hoạch 2 (lọc theo tác giả, tìm kiếm, trạng thái đang tải…).

---

## Kết quả và việc chuyển sang kế hoạch sau

Đã làm xong 6 task + một lượt sửa sau review toàn nhánh (chuẩn hoá pinyin khi hiển thị, kiểm tra liên kết tham khảo trong `validateGrammar`, nhãn "Learn more" trung tính, bản nháp hỏng không mở thành trống).

Từ danh sách cuối kế hoạch 2: đã xong kiểm tra TS theo khoá `tatoebaId`; trình soạn ngữ pháp không mắc lỗi "Tải lại hiện dữ liệu cũ" và "mất focus khi Lên/Xuống", nhưng **trình soạn bộ từ vẫn còn**; các mục khác chưa đụng tới.

Còn lại, thêm vào danh sách:
- Dòng ghi công cuối mục ngữ pháp vẫn nhắc Grammar Wiki và Tatoeba cả khi ghi chú do giáo viên viết hoàn toàn.
- `validateGrammar` kiểm `word`/`alsoShownOn` chưa trim (chỉ chặt hơn, không lộ lỗi).
- Bộ điều hợp (`kinds.tsx`) ép kiểu làm mất kiểm tra kiểu lúc biên dịch; `?kind=reading` mở trình tạo bộ từ; mở nội dung đọc dữ liệu hai lần.
- So sánh ví dụ trong màn Duyệt gộp các ví dụ tự viết trùng câu (kể cả hai ví dụ mới còn trống).
- Tìm câu Tatoeba: một cấp tải lỗi là cả danh sách lỗi, không có nút thử lại.
- Bản build admin chép toàn bộ `public/` (khoảng 5 MB, gồm cả file xác minh Google của tác giả gốc).

### Đã xử lý sau kế hoạch 3 (nhánh `fix/admin-leftovers`)

- Trình soạn bộ từ: "Tải lại" hiện trạng thái đang tải thay vì dữ liệu cũ; key danh sách theo từ nên Lên/Xuống giữ focus.
- Tìm câu Tatoeba: mỗi cấp HSK tải riêng; cấp lỗi được nêu tên và có nút "Thử lại" (chỉ tải lại các cấp lỗi).
- Danh sách nội dung: trạng thái đang tải, ô tìm theo tiêu đề/slug (không phân biệt hoa thường, dấu tiếng Việt), lọc theo người tạo (`?author=`).
- Bản build admin chỉ chép `public/examples/` (dev vẫn phục vụ cả `public/`).
