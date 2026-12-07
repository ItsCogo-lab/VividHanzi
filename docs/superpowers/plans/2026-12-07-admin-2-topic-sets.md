# Admin — Kế hoạch 2: Bộ từ chủ đề (soạn, duyệt, xuất bản, người học nhận về) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giáo viên soạn bộ từ chủ đề song ngữ trong app admin, admin duyệt và xuất bản; app người học tải bộ đã xuất bản (có cache để dùng offline) và hiện chúng trong tab Topics như bộ có sẵn; 17 bộ có sẵn được đưa vào database để sửa được.

**Architecture:** Mô hình nội dung dùng chung nằm ở `src/features/content/` (hàm TS thuần), cả app người học lẫn admin import. App người học đọc `content_published` bằng REST của PostgREST với publishable key (không nạp supabase-js cho người chưa đăng nhập), lưu vào `DictionaryCache` (IndexedDB) và gộp vào `useStudySets()`. Admin gọi các hàm SQL của kế hoạch 1 qua `rpc`; một migration mới bổ sung khoá lạc quan cho bước xuất bản và hàm lấy tên giáo viên.

**Tech Stack:** Supabase (Postgres, pgTAP), React 19, TypeScript strict, Vite 8, Tailwind v4, React Router 8, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-07-admin-design.md` (mục 5.2, 5.3, 5.4). Kế hoạch trước: `docs/superpowers/plans/2026-12-07-admin-1-foundation.md` (phần "Kết quả và việc chuyển sang kế hoạch 2" ở cuối).

## Global Constraints

- Mọi quy tắc của kế hoạch 1 vẫn áp dụng: TS strict + `noUncheckedIndexedAccess`; `npm run check` xanh sau mỗi task; `npm run db:reset && npm run db:test` xanh sau mỗi task có SQL; không thêm dependency runtime; `src/` không import `admin/`; giao diện admin tiếng Việt; hàm SQL `security definer` có `set search_path = ''`, tên bảng đầy đủ, `revoke execute … from public, anon; grant … to authenticated`.
- Mã lỗi: `42501` forbidden, `PT409` conflict, `PT422` (`invalid_status`, `source_not_confirmed`, `missing_vi`), `23505` trùng `(kind, slug)`.
- `updated_at` luôn đi nguyên chuỗi PostgREST trả về từ client tới hàm SQL; không bao giờ qua `new Date()` (mất micro giây → luôn `conflict`).
- Hợp đồng `vi` bắt buộc của `topic_set` (khớp `content_missing_vi`): `name.vi`, `description.vi` khác rỗng sau khi bỏ khoảng trắng. Nghĩa từng mục **không** bắt buộc (chỉ cảnh báo).
- Id bộ trong app người học: `topic-<slug>`. Slug bộ seed = `TopicDefinition.id` hiện có, để tiến độ và My Studies không đổi.
- App người học **không bao giờ** từ chối nội dung vì thiếu `vi`; chỉ bỏ qua mục sai cấu trúc.
- Tới khi có cài đặt "Ngôn ngữ giải nghĩa" (kế hoạch 5), app người học hiển thị `vi`, thiếu thì `en` (`pickLocalized(text, 'vi')`).
- Không có Supabase (tests, bản build không cấu hình) → app người học chỉ dùng bộ đóng gói, không gọi mạng.

## Review Focus

1. **Mất mạng / Supabase lỗi khi mở app người học**: vẫn hiện bộ đóng gói và các bộ đã cache lần trước, không lỗi, không màn hình trống. Test ở Task 3.
2. **Bộ đã xuất bản trùng id với bộ đóng gói (`topic-food`)**: chỉ hiện một bộ (bản xuất bản), tiến độ giữ nguyên. Test ở Task 4.
3. **Bộ bị gỡ xuất bản mà người học đang theo học**: biến mất khỏi tab Topics nhưng vẫn mở được từ My Studies (từ cache). Test ở Task 3 và Task 4.
4. **Admin bấm Xuất bản sau khi giáo viên vừa lưu thêm**: bị từ chối `conflict`, màn Duyệt báo tải lại. Test ở Task 1 (SQL) và Task 8 (UI).
5. **Trùng slug khi tạo bộ mới**: báo "Slug đã tồn tại", không hiện như xung đột sửa đồng thời. Test ở Task 5 và Task 7.

---

### Task 1: Migration bổ sung cho quy trình nội dung

**Files:**
- Create: `supabase/migrations/20261208000001_content_review.sql`
- Modify: `supabase/tests/content_workflow.test.sql`, `supabase/tests/content_rls.test.sql`
- Test: `supabase/tests/content_review.test.sql`

**Interfaces:**
- Consumes: bảng và hàm của `20261207000005_content.sql`.
- Produces:
  - `drop function public.publish_content(uuid)`; tạo `public.publish_content(p_id uuid, p_expected_updated_at timestamptz) returns public.content` — giống bản cũ, thêm kiểm `updated_at is distinct from p_expected_updated_at` → `conflict`/`PT409` ngay sau khi khoá dòng. Grant như quy tắc chung.
  - `public.staff_names() returns table (id uuid, name text)` — `stable security definer`; không phải teacher/admin → `forbidden`/`42501`; trả mọi profile có `role in ('teacher','admin')`, `name = coalesce(nullif(btrim(display_name), ''), email)`.
  - `revoke truncate on public.content, public.content_published, public.content_revisions, public.profiles, public.user_data from anon, authenticated;`
  - `revoke execute on function public.content_vi_ok(jsonb) from public, anon;`

- [ ] **Step 1: Viết test** `content_review.test.sql`: `publish_content(id, <updated_at đúng>)` → thành công; với `updated_at` cũ → `throws_ok(…, 'PT409', 'conflict')`; `staff_names()` là teacher → trả teacher và admin, không trả user thường; tên rỗng thì trả email; là user thường → `42501`; `has_table_privilege('anon', 'public.content', 'TRUNCATE')` → `false` (tương tự `authenticated`, `profiles`, `user_data`); `has_function_privilege('anon', 'public.content_vi_ok(jsonb)', 'EXECUTE')` → `false`.
- [ ] **Step 2:** Sửa các lời gọi `publish_content(id)` trong hai file test cũ thành hai tham số. Sửa test "restore phiên bản không tồn tại" để truyền `updated_at` đúng, kiểm `PT422 invalid_status`.
- [ ] **Step 3:** `npm run db:reset && npm run db:test` → FAIL.
- [ ] **Step 4:** Viết migration.
- [ ] **Step 5:** `npm run db:reset && npm run db:test` → PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Lock publishing against concurrent edits and list staff names"`

### Task 2: Mô hình nội dung dùng chung và bộ từ chủ đề

**Files:**
- Create: `src/features/content/types.ts`, `src/features/content/localized.ts`, `src/features/content/topicSet.ts`
- Test: `src/features/content/localized.test.ts`, `src/features/content/topicSet.test.ts`

**Interfaces:**
- Produces:
  - `type ContentLanguage = 'vi' | 'en'`; `interface LocalizedText { vi: string; en?: string }`; `type ContentKind = 'reading' | 'topic_set' | 'grammar'`; `type ContentStatus = 'draft' | 'in_review' | 'changes_requested' | 'published' | 'archived'`.
  - `interface PublishedContent { contentId: string; kind: ContentKind; slug: string; version: number; data: unknown; retired: boolean }`.
  - `pickLocalized(text: LocalizedText | undefined, language: ContentLanguage): string` — ngôn ngữ yêu cầu (sau `trim`) nếu khác rỗng, không thì ngôn ngữ còn lại, không thì `''`.
  - `parseLocalizedText(value: unknown): LocalizedText | null` — object có `vi` là chuỗi (có thể rỗng) và `en` là chuỗi hoặc thiếu.
  - `isValidSlug(slug: string): boolean` — `^[a-z0-9]+(-[a-z0-9]+)*$`.
  - `interface TopicSetContent { name: LocalizedText; description: LocalizedText; icon: string; itemIds: StudyItemId[]; meanings: Partial<Record<StudyItemId, LocalizedText>> }`.
  - `emptyTopicSet(): TopicSetContent` — chuỗi rỗng, `icon: ''`, mảng/đối tượng rỗng.
  - `parseTopicSetContent(data: unknown): TopicSetContent | null` — chỉ kiểm cấu trúc (tên, mô tả parse được; `itemIds` là mảng chuỗi dạng `word:…`/`char:…`, bỏ id sai dạng; `meanings` thiếu → `{}`; mục nghĩa sai dạng bị bỏ). Không bao giờ trả `null` vì thiếu `vi`.
  - `toTopicStudySet(slug: string, content: TopicSetContent, options: { retired: boolean }): StudySet` — `id: 'topic-' + slug`, `type: 'topic'`, `name`/`description` = `pickLocalized(…, 'vi')`, `icon` (rỗng → `'·'`), `itemIds`; `retired: true` khi được yêu cầu.
  - `validateTopicSet(content: TopicSetContent, hasItem: (id: StudyItemId) => boolean): { errors: string[]; warnings: string[] }` — lỗi (chuỗi tiếng Việt, dùng trong admin): `Thiếu tên tiếng Việt`, `Thiếu mô tả tiếng Việt`, `Thiếu biểu tượng`, `Bộ chưa có từ nào`, `Từ lặp lại: {id}`, `Không có trong từ điển: {id}`; cảnh báo: `{n} từ chưa có nghĩa tiếng Việt` khi `n > 0`.
- Modify `src/features/studySets/types.ts`: thêm `retired?: boolean` vào `StudySet` (bộ đã gỡ xuất bản: không liệt kê, vẫn mở được).

- [ ] **Step 1: Viết test** `localized.test.ts`: `pickLocalized({vi:'Ăn uống', en:'Food'}, 'vi') === 'Ăn uống'`; `pickLocalized({vi:'  ', en:'Food'}, 'vi') === 'Food'`; `pickLocalized({vi:'Ăn uống'}, 'en') === 'Ăn uống'`; `pickLocalized(undefined, 'vi') === ''`; `parseLocalizedText({vi: 1})` → `null`; `isValidSlug('food-drink')` đúng, `'Food'`, `'a--b'`, `''` sai.
- [ ] **Step 2: Viết test** `topicSet.test.ts`: parse dữ liệu hợp lệ giữ nguyên; `itemIds: ['word:你好', 'bad', 3]` → `['word:你好']`; thiếu `meanings` → `{}`; `name: 'x'` → `null`; bản thiếu hết `vi` vẫn parse được; `toTopicStudySet('food', …)` có `id: 'topic-food'`, tên lấy `en` khi `vi` rỗng; `validateTopicSet` cho từng lỗi/cảnh báo ở trên (một bộ đầy đủ → không lỗi, không cảnh báo).
- [ ] **Step 3:** `npx vitest run src/features/content` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `npx vitest run src/features/content` → PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Add the shared content model and topic set content"`

### Task 3: App người học tải và cache nội dung đã xuất bản

**Files:**
- Create: `src/features/content/publishedSource.ts`, `src/features/content/contentSync.ts`, `src/features/content/ContentProvider.tsx`, `src/features/content/contentContext.ts`
- Modify: `src/app/AppProviders.tsx` (bọc `ContentProvider` bên trong `RuntimeSourcesProvider`, nhận thêm prop tuỳ chọn `contentConfig?: SupabaseConfig | null`)
- Test: `src/features/content/publishedSource.test.ts`, `src/features/content/contentSync.test.ts`, `src/features/content/ContentProvider.test.tsx`

**Interfaces:**
- Consumes: `SupabaseConfig`, `getSupabaseConfig` (`src/features/account/supabase.ts`); `DictionaryCache`, `createMemoryCache`; `useRuntimeSources()` (có `cache`, `fetchFn`); kiểu của Task 2.
- Produces:
  - `interface PublishedIndexEntry { contentId: string; kind: ContentKind; slug: string; version: number }`.
  - `fetchPublishedIndex(config: SupabaseConfig, fetchFn: typeof fetch): Promise<PublishedIndexEntry[]>` — `GET {url}/rest/v1/content_published?select=content_id,kind,slug,version`, header `apikey` và `Authorization: Bearer {publishableKey}`; HTTP khác 2xx → ném lỗi.
  - `fetchPublishedData(config, fetchFn, contentIds: readonly string[]): Promise<Map<string, unknown>>` — `GET …?select=content_id,data&content_id=in.(id1,id2)`; mảng rỗng → không gọi mạng, trả map rỗng.
  - `syncPublishedContent(deps: { loadIndex: () => Promise<PublishedIndexEntry[]>; loadData: (ids: readonly string[]) => Promise<Map<string, unknown>>; cache: DictionaryCache; now: () => number }): Promise<PublishedContent[]>`:
    - Cache key `content:manifest` lưu `PublishedContent[]` (gồm `data`), `source: 'vividhanzi-content-v1'`.
    - Tải index được: mục mới hoặc `version` khác → tải `data`; mục giữ nguyên → dùng `data` đã cache; mục có trong cache mà không còn trong index → giữ lại với `retired: true`. Ghi manifest mới. Trả danh sách.
    - Tải index lỗi (mạng, HTTP) → trả manifest đã cache (không cache → `[]`), không ném lỗi.
    - Tải `data` lỗi → giữ bản cache cũ của các mục đó nếu có, bỏ mục mới chưa có dữ liệu.
  - `ContentProvider({ children, config }: { children: ReactNode; config?: SupabaseConfig | null })` — `config === undefined` → `getSupabaseConfig()`; `null` → không đồng bộ. Chạy `syncPublishedContent` khi mount và khi `window` phát `online`. Trước khi sync xong, đọc manifest cache ngay để không chớp.
  - `usePublishedContent(): { items: readonly PublishedContent[]; status: 'idle' | 'syncing' | 'ready' }`.

- [ ] **Step 1: Viết test** `publishedSource.test.ts` với `fetchFn` giả: URL và header đúng; ánh xạ `content_id` → `contentId`; HTTP 500 → ném lỗi; `fetchPublishedData(…, [])` không gọi fetch; URL có `content_id=in.(a,b)`.
- [ ] **Step 2: Viết test** `contentSync.test.ts` (cache bộ nhớ): lần đầu tải 2 mục → tải data cả 2; lần hai cùng version → `loadData` gọi với `[]` hoặc không gọi; version tăng → chỉ tải lại mục đó; mục biến khỏi index → còn trong kết quả với `retired: true`; `loadIndex` ném lỗi → trả đúng manifest cũ; không cache + lỗi → `[]`.
- [ ] **Step 3: Viết test** `ContentProvider.test.tsx`: `config={null}` → `items` rỗng, không gọi `fetch`; với config và fetch giả trả 1 bộ → `items` có bộ đó; manifest cache sẵn + fetch lỗi → vẫn có bộ trong cache.
- [ ] **Step 4:** `npx vitest run src/features/content` → FAIL.
- [ ] **Step 5:** Viết code; gắn vào `AppProviders`. `renderWithProviders` không cần đổi (trong test `getSupabaseConfig()` trả `null`).
- [ ] **Step 6:** `npx vitest run src/features/content` → PASS; `npm run check` → xanh.
- [ ] **Step 7: Commit** `git commit -m "Fetch and cache published content in the learner app"`

### Task 4: Bộ chủ đề đã xuất bản trong app người học

**Files:**
- Create: `src/features/studySets/mergeTopicSets.ts`
- Modify: `src/features/studySets/useStudySets.ts`, `src/pages/study/SetListPage.tsx`, `src/pages/study/SetDetailPage.tsx`
- Test: `src/features/studySets/mergeTopicSets.test.ts`, `src/pages/study/StudyPages.test.tsx` (thêm ca)

**Interfaces:**
- Consumes: `usePublishedContent()` (Task 3); `parseTopicSetContent`, `toTopicStudySet` (Task 2).
- Produces:
  - `publishedTopicSets(items: readonly PublishedContent[]): StudySet[]` — lọc `kind === 'topic_set'`, parse (bỏ mục `null`), `toTopicStudySet(slug, content, { retired })`.
  - `mergeTopicSets(appSets: readonly StudySet[], published: readonly StudySet[]): StudySet[]` — bộ xuất bản cùng `id` thay bộ trong `appSets` tại đúng vị trí; bộ mới nối sau bộ `topic` cuối cùng; HSK giữ nguyên thứ tự.
  - `useStudySets()` = `[...mergeTopicSets(appStudySets, publishedTopicSets(items)), ...customSets.map(toStudySet)]`.
  - `SetListPage` bỏ qua bộ có `retired`. `getStudySet` vẫn tìm thấy bộ `retired` (My Studies mở được).
  - `SetDetailPage`: nhánh không phải `custom` bọc danh sách từ trong `<LoadEntries itemIds={set.itemIds}>` (HSK có sẵn nên hiện ngay).

- [ ] **Step 1: Viết test** `mergeTopicSets.test.ts`: xuất bản `topic-food` thay bản đóng gói, vị trí giữ nguyên, tổng số bộ không đổi; `topic-new` nối sau bộ topic cuối; danh sách rỗng → nguyên `appSets`; `publishedTopicSets` bỏ mục `grammar` và mục data hỏng.
- [ ] **Step 2: Viết test** trong `StudyPages.test.tsx` (render qua `renderWithProviders` với `ContentProvider` nhận config + fetch giả, hoặc bọc context giả): tab Topics hiện tên tiếng Việt của bộ xuất bản; bộ `retired` không có trong tab Topics nhưng `/study/sets/topic-<slug>` vẫn mở được; trang bộ chủ đề có từ ngoài HSK hiện thông báo đang tải rồi hiện từ.
- [ ] **Step 3:** `npx vitest run src/features/studySets src/pages/study` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `npx vitest run src/features/studySets src/pages/study` → PASS; `npm run check` → xanh (test `validateStudySets` của bộ đóng gói vẫn qua).
- [ ] **Step 6: Commit** `git commit -m "Show published topic sets in the learner app"`

### Task 5: API nội dung trong admin

**Files:**
- Create: `admin/src/content/contentApi.ts`
- Modify: `admin/src/lib/apiError.ts` (thêm kind `duplicate` cho mã `23505`), `admin/src/test/fakeSupabase.ts` (nếu cần cho `from(...).select().order()/in()`)
- Test: `admin/src/content/contentApi.test.ts`, `admin/src/lib/apiError.test.ts`

**Interfaces:**
- Consumes: hàm SQL kế hoạch 1 + Task 1; kiểu Task 2.
- Produces:
  - `interface ContentRow { id: string; kind: ContentKind; slug: string; draft: unknown; status: ContentStatus; reviewNote: string | null; source: string; sourceConfirmed: boolean; authorId: string | null; updatedBy: string | null; createdAt: string; updatedAt: string }` — `updatedAt` giữ nguyên chuỗi.
  - `interface PublishedVersion { version: number; data: unknown; publishedAt: string }`; `interface Revision { version: number; data: unknown; publishedBy: string | null; publishedAt: string }`.
  - `listContent(client, filter: { kind?: ContentKind; status?: ContentStatus }): Promise<ContentRow[]>` — `from('content').select('*')`, lọc, `order('updated_at', { ascending: false })`.
  - `getContent(client, id): Promise<{ row: ContentRow; published: PublishedVersion | null; revisions: Revision[] } | null>`.
  - `countContentByStatus(client): Promise<Record<ContentStatus, number>>`.
  - `listStaffNames(client): Promise<Map<string, string>>` — rpc `staff_names`.
  - `createContent(client, kind, slug, draft, source): Promise<ContentRow>`; `saveContent(client, row: Pick<ContentRow, 'id' | 'updatedAt'>, draft, source, sourceConfirmed): Promise<ContentRow>`; `submitContent(client, row)`, `requestChanges(client, id, note)`, `publishContent(client, row)`, `unpublishContent(client, id)`, `restoreRevision(client, row, version)` — mỗi hàm trả `ContentRow` mới; tham số rpc đúng tên SQL (`p_kind`, `p_slug`, `p_draft`, `p_source`, `p_id`, `p_source_confirmed`, `p_expected_updated_at`, `p_note`, `p_version`); `p_expected_updated_at` = `row.updatedAt` nguyên chuỗi.
  - `contentTitle(kind: ContentKind, draft: unknown): string` — `topic_set` → `pickLocalized(name, 'vi')`; không đọc được → `'(chưa có tiêu đề)'`.
  - `AdminApiErrorKind` thêm `'duplicate'`; `toAdminApiError` ánh xạ `23505` → `duplicate`.

- [ ] **Step 1: Viết test** `apiError.test.ts`: `{code:'23505', message:'duplicate key…'}` → `duplicate`.
- [ ] **Step 2: Viết test** `contentApi.test.ts` (fake client): `saveContent` gửi `p_expected_updated_at` **đúng chuỗi** `'2026-12-08T10:00:00.123456+00:00'`; `publishContent` gửi `p_id` và `p_expected_updated_at`; lỗi `PT409` → `AdminApiError` kind `conflict`; `listContent({ kind: 'topic_set' })` đổi snake_case → `ContentRow`; `contentTitle('topic_set', {name:{vi:'', en:'Food'}})` → `'Food'`; dữ liệu hỏng → `'(chưa có tiêu đề)'`.
- [ ] **Step 3:** `npx vitest run admin/src/content admin/src/lib` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `npx vitest run admin/src/content admin/src/lib` → PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Admin: content API for the draft, review and publish workflow"`

### Task 6: Danh sách nội dung và số liệu tổng quan

**Files:**
- Create: `admin/src/content/ContentListPage.tsx`, `admin/src/content/StatusBadge.tsx`
- Modify: `admin/src/AdminRoutes.tsx` (route `/content`), `admin/src/layout/AdminLayout.tsx` (mục nav `Nội dung` cho mọi teacher/admin), `admin/src/pages/DashboardPage.tsx`, `admin/src/text.ts`
- Test: `admin/src/content/ContentListPage.test.tsx`, `admin/src/pages/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `listContent`, `countContentByStatus`, `listStaffNames`, `contentTitle` (Task 5).
- Produces: route `/content` (đọc `?kind=` và `?status=` từ URL); link `Tạo bộ từ mới` → `/content/new?kind=topic_set`; mỗi dòng link `/content/:id`.
- Chuỗi: `navContent: 'Nội dung'`, `statusNames: { draft: 'Nháp', in_review: 'Chờ duyệt', changes_requested: 'Cần sửa', published: 'Đã xuất bản', archived: 'Đã gỡ' }`, `kindNames: { topic_set: 'Bộ từ', grammar: 'Ngữ pháp', reading: 'Bài đọc' }`, `newTopicSet: 'Tạo bộ từ mới'`, `contentEmpty: 'Chưa có nội dung nào.'`, `contentLoadError: 'Không tải được danh sách nội dung.'`.
- Bảng: `Tiêu đề`, `Loại`, `Trạng thái`, `Người tạo`, `Sửa lần cuối` (tên từ `listStaffNames`, thiếu → `—`).
- Tổng quan: thẻ số lượng theo từng trạng thái (bấm → `/content?status=…`); admin thấy thêm dòng `Có {n} nội dung chờ duyệt`; giáo viên thấy `Có {n} nội dung của bạn cần sửa` (đếm `changes_requested` với `authorId` = mình).

- [ ] **Step 1: Viết test**: danh sách hiện tiêu đề, tên trạng thái, tên người tạo; `?status=in_review` chỉ gọi `listContent` với lọc đó; lỗi tải → chuỗi lỗi + `Thử lại`; giáo viên thấy nav `Nội dung`; tổng quan admin hiện `Có 2 nội dung chờ duyệt` với dữ liệu giả; tổng quan giáo viên hiện số bài của mình cần sửa.
- [ ] **Step 2:** `npx vitest run admin/src/content admin/src/pages` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Admin: content list and dashboard counts"`

### Task 7: Trình soạn bộ từ chủ đề

**Files:**
- Create: `admin/src/content/topicSet/TopicSetEditorPage.tsx`, `admin/src/content/topicSet/TopicSetItems.tsx`, `admin/src/content/topicSet/TopicSetPreview.tsx`, `admin/src/content/SourceFields.tsx`
- Modify: `admin/src/AdminRoutes.tsx` (`/content/new`, `/content/:id`), `admin/src/text.ts`
- Test: `admin/src/content/topicSet/TopicSetEditorPage.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`TopicSetContent`, `emptyTopicSet`, `parseTopicSetContent`, `validateTopicSet`, `isValidSlug`, `toTopicStudySet`); Task 5 (`getContent`, `createContent`, `saveContent`, `submitContent`); `useDictionarySearch`, `LoadEntries`, `useDictionary`/`getStudyItem`, `EntryLabel`, `SetCard` từ `src/`.
- Hành vi:
  - Trang mới: ô `Slug` (kiểm `isValidSlug` khi gõ: `Slug chỉ gồm chữ thường, số và dấu gạch ngang`), nút `Tạo bản nháp` → `createContent` rồi chuyển tới `/content/:id`. Lỗi `duplicate` → `Slug đã tồn tại`.
  - Trang sửa: trường `Tên (tiếng Việt)`, `Tên (tiếng Anh)`, `Mô tả (tiếng Việt)`, `Mô tả (tiếng Anh)`, `Biểu tượng` (1 ký tự); khung tìm từ (dùng `useDictionarySearch`, tối đa 20 kết quả, nút `Thêm`); danh sách từ theo thứ tự với nút `Lên`, `Xuống`, `Bỏ` và hai ô nghĩa `vi`/`en` mỗi mục; `SourceFields`: ô `Nguồn` + ô tích `Tôi có quyền đăng nội dung này`.
  - Khung bên phải: `SetCard` của `toTopicStudySet(slug, draft, { retired: false })` + danh sách lỗi/cảnh báo từ `validateTopicSet` (danh sách từ bọc `LoadEntries`; `hasItem` = có trong từ điển đã nạp).
  - Nút `Lưu nháp` → `saveContent`; nút `Gửi duyệt` → lưu rồi `submitContent`, bị vô hiệu khi còn lỗi hoặc chưa tích xác nhận nguồn.
  - Trạng thái hiện bằng `StatusBadge`; `changes_requested` hiện khung `Ghi chú của người duyệt: {reviewNote}`.
  - Lỗi `conflict` → `Nội dung vừa được người khác sửa. Tải lại để tiếp tục.` + nút `Tải lại` (đọc lại, bỏ thay đổi chưa lưu); lỗi `invalid` → hiện `message`.
  - Kéo thả: dùng nút `Lên`/`Xuống`, không thêm thư viện.

- [ ] **Step 1: Viết test** (fake client, `renderAdmin` với chunk rỗng — dùng từ HSK có sẵn như `你好`):
  - Tạo mới: nhập slug `food` → gọi `create_content` với `p_kind:'topic_set'`, `p_slug:'food'`; slug `Food` → nút tạo bị vô hiệu; rpc trả `23505` → thấy `Slug đã tồn tại`.
  - Sửa: thêm `你好` qua ô tìm → có trong danh sách; `Xuống`/`Lên` đổi thứ tự; `Lưu nháp` gửi `p_draft` có `itemIds` đúng thứ tự và `p_expected_updated_at` bằng chuỗi của dòng đã tải.
  - Thiếu tên `vi` → thấy `Thiếu tên tiếng Việt`, nút `Gửi duyệt` vô hiệu; đủ + tích nguồn → `Gửi duyệt` gọi `save_content` rồi `submit_content`.
  - rpc `save_content` trả `PT409` → thấy thông báo xung đột; bấm `Tải lại` → đọc lại.
  - Có `reviewNote` → hiện ghi chú.
- [ ] **Step 2:** `npx vitest run admin/src/content` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Admin: topic set editor"`

### Task 8: Màn duyệt và lịch sử phiên bản (admin)

**Files:**
- Create: `admin/src/content/ReviewPage.tsx`, `admin/src/content/topicSet/topicSetDiff.ts`
- Modify: `admin/src/AdminRoutes.tsx` (`/content/:id/review` trong `RequireAdmin`), `admin/src/content/topicSet/TopicSetEditorPage.tsx` (admin thấy link `Duyệt`), `admin/src/text.ts`
- Test: `admin/src/content/topicSet/topicSetDiff.test.ts`, `admin/src/content/ReviewPage.test.tsx`

**Interfaces:**
- Consumes: Task 5 (`getContent`, `publishContent`, `requestChanges`, `unpublishContent`, `restoreRevision`); Task 2 (`parseTopicSetContent`, `validateTopicSet`); `TopicSetPreview` (Task 7).
- Produces: `diffTopicSet(published: TopicSetContent | null, draft: TopicSetContent): string[]` — nhãn tiếng Việt: `Tên (vi)`, `Tên (en)`, `Mô tả (vi)`, `Mô tả (en)`, `Biểu tượng`, `Thêm {n} từ`, `Bỏ {n} từ`, `Đổi thứ tự từ`, `Nghĩa của {n} từ`; `published === null` → `['Bộ mới']`.
- Màn duyệt: hai cột `Đang xuất bản` / `Bản nháp` dùng `TopicSetPreview`; danh sách `Thay đổi`; nút `Xuất bản` (chạy `validateTopicSet` trước, còn lỗi thì vô hiệu và hiện lỗi; gọi `publishContent` với `updatedAt` của dòng đang hiện), `Yêu cầu sửa` (ô ghi chú bắt buộc), `Gỡ xuất bản` (chỉ khi có bản xuất bản); bảng `Lịch sử` (phiên bản, người xuất bản, thời gian) với nút `Khôi phục` → `restoreRevision`. Lỗi `conflict` → `Bản nháp vừa thay đổi. Tải lại để xem bản mới nhất.` + `Tải lại`.

- [ ] **Step 1: Viết test** `topicSetDiff.test.ts`: mỗi nhãn ở trên với cặp dữ liệu tối thiểu; giống hệt → `[]`; `null` → `['Bộ mới']`.
- [ ] **Step 2: Viết test** `ReviewPage.test.tsx`: giáo viên mở `/content/:id/review` → `NoAccess`; admin thấy hai cột và danh sách thay đổi; `Xuất bản` gọi `publish_content` với `p_expected_updated_at` đúng chuỗi; rpc trả `PT409` → thông báo tải lại; `Yêu cầu sửa` khi ô trống → nút vô hiệu, có ghi chú → gọi `request_changes` với `p_note`; `Khôi phục` phiên bản 1 gọi `restore_revision` với `p_version: 1`; bản nháp thiếu tên `vi` → `Xuất bản` vô hiệu.
- [ ] **Step 3:** `npx vitest run admin/src/content` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Admin: review, publish and restore topic sets"`

### Task 9: Đưa 17 bộ có sẵn vào database + tài liệu

**Files:**
- Create: `scripts/content/seedTopics.ts`, `scripts/content/seedRows.ts`
- Modify: `package.json` (script `content:seed` = `node scripts/content/seedTopics.ts`), `docs/ADMIN.md` (mục "Seed the built-in topic sets" + mục "Writing content" ngắn mô tả quy trình), `docs/ARCHITECTURE.md` (mục 4 thêm `src/features/content/`, `admin/src/content/`)
- Test: `scripts/content/seedRows.test.ts`

**Interfaces:**
- Consumes: `topicDefinitions` (`src/data/topics.ts`); `TopicSetContent` (Task 2).
- Produces:
  - `buildTopicSeedRows(topics: readonly TopicDefinition[], authorId: string): { content: object; published: object; revision: object }[]` — mỗi bộ: `content` = `{ kind: 'topic_set', slug: topic.id, draft, status: 'published', source: 'VividHanzi (bộ có sẵn)', source_confirmed: true, author_id: authorId, updated_by: authorId }`; `draft` = `{ name: { vi: '', en: topic.name }, description: { vi: '', en: topic.description }, icon: topic.icon, itemIds: topic.words.map(w => 'word:' + w), meanings: {} }`; `published`/`revision` cùng `data = draft`, `version: 1`.
  - `seedTopics.ts`: đọc `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL` từ biến môi trường (thiếu → báo lỗi và thoát mã 1); tìm `profiles.id` theo email; với mỗi bộ, nếu `(topic_set, slug)` đã có thì bỏ qua (in `skip <slug>`), không thì chèn ba bảng qua REST (`Prefer: return=representation`) và in `added <slug>`. Không xoá hay ghi đè gì. Không in key.
- Ghi chú tài liệu: chạy **một lần** sau khi có admin; chạy lại an toàn; service role key chỉ đặt trong biến môi trường của máy chạy lệnh, không commit.

- [ ] **Step 1: Viết test** `seedRows.test.ts`: 17 dòng cho `topicDefinitions`; slug bộ đầu = `topicDefinitions[0].id`; `itemIds` có tiền tố `word:`; `name.vi === ''`, `name.en` = tên gốc; `version: 1`.
- [ ] **Step 2:** `npx vitest run scripts/content` → FAIL.
- [ ] **Step 3:** Viết code + tài liệu.
- [ ] **Step 4:** `npx vitest run scripts/content` → PASS; `npm run check` → xanh.
- [ ] **Step 5:** Chạy thử local: `npm run db:reset`, tạo admin (SQL), `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… ADMIN_EMAIL=… npm run content:seed` → 17 dòng `added`; chạy lại → 17 dòng `skip`; `select count(*) from public.content_published` = 17.
- [ ] **Step 6: Commit** `git commit -m "Seed the built-in topic sets into the content tables"`

---

## Ghi chú phạm vi

- Nghĩa tiếng Việt từng mục của bộ từ được lưu và duyệt trong kế hoạch này, nhưng **chưa hiện** cho người học (danh sách từ, flashcard, trắc nghiệm): đó là kế hoạch 5 (`resolveMeaning`).
- Câu ví dụ trong bộ từ (spec 5.4 "câu ví dụ") hoãn lại; mô hình `TopicSetContent` chưa có trường `sentences`.
- Không làm: chặn số admin về 0, `is_admin()` xét tài khoản bị khoá, chạy pgTAP trong CI (để sau).

---

## Kết quả và việc chuyển sang kế hoạch sau

Đã làm xong 9 task + một lượt sửa sau review toàn nhánh. Quyết định đáng chú ý: gỡ xuất bản một bộ có sẵn của app thì người học thấy lại bản gốc (không ẩn hẳn được bộ có sẵn).

Còn lại, kế hoạch sau cần xử lý:
- Từ kế hoạch 1, chưa làm: kiểm tra TS cho ví dụ ngữ pháp miễn theo **có khoá** `tatoebaId` (kế hoạch 3); regex test ranh giới `src/`↛`admin/` chưa bắt import động; lỗi `signOut` không hiện; trang chi tiết người dùng khi thiếu profile hiện "Người học".
- Spec 5.4 chưa làm: lọc danh sách nội dung theo tác giả, tìm theo tiêu đề/slug; thông báo xung đột có tên người vừa sửa (spec 5.2).
- Trình soạn: "Tải lại" hiện dữ liệu cũ thoáng qua; mất focus khi bấm Lên/Xuống (key theo chỉ số); không giải thích vì sao "Gửi duyệt" bị khoá khi đang tải từ; "Đã lưu nháp" còn hiện sau khi sửa tiếp.
- Danh sách/Tổng quan chưa có trạng thái đang tải; `STATUSES` lặp ở hai file; `countContentByStatus` đọc hết các dòng.
- App người học: manifest cache không được kiểm tra cấu trúc và mục đã gỡ tích luỹ mãi; trang từ điển vẫn liệt kê bộ đã gỡ; chuỗi "Loading from the dictionary…" dùng chung cho đồng bộ nội dung.
- `staff_names` trả email của giáo viên chưa đặt tên hiển thị cho mọi giáo viên (chủ ý, ghi nhận).
