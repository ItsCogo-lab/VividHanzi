# Thiết kế: Khu quản trị (admin) cho VividHanzi

Ngày: 2026-12-07 · Trạng thái: đã duyệt

## 1. Mục đích và lý do

VividHanzi được fork để phát triển thành sản phẩm riêng (web + app mobile, có AI
và cá nhân hóa). Hiện app không có khái niệm quản trị: mọi nội dung học (17 bộ
chủ đề, 31 điểm ngữ pháp) nằm cứng trong code, bài đọc chỉ hiện cho một email
hard-code của tác giả gốc, và không có cách nào quản lý người dùng.

Người vận hành: **một admin duy nhất** (chủ dự án). **Giáo viên** được mời vào
để soạn nội dung tiếng Trung cho người học, có giải nghĩa **tiếng Việt** (bắt
buộc) và tiếng Anh (tuỳ chọn).

Thành công nghĩa là: giáo viên soạn được bài đọc, bộ từ và ghi chú ngữ pháp
mà không cần đụng vào code; admin duyệt rồi xuất bản; người học (web và mobile)
nhận nội dung mới mà không cần phát hành lại app, kể cả khi offline sau lần
tải đầu.

## 2. Mục tiêu / Không làm / Tuyệt đối tránh

**Mục tiêu (bản này)**
- Phân quyền 3 vai trò: `user`, `teacher`, `admin`.
- Giáo viên soạn 3 loại nội dung: bài đọc (kiểu Du Chinese), bộ từ vựng chủ đề,
  ghi chú ngữ pháp. Nghĩa/bản dịch song ngữ vi (bắt buộc) + en (tuỳ chọn).
- Quy trình: nháp → gửi duyệt → admin xuất bản hoặc yêu cầu sửa. Sửa nội dung
  đã xuất bản không ảnh hưởng người học cho tới khi được duyệt lại.
- Admin quản lý người dùng: xem danh sách, đổi vai trò, khoá/mở khoá, xem tóm
  tắt tiến độ của một người học.
- App người học hiển thị nội dung đã xuất bản, cache để đọc offline, nội dung
  đóng gói sẵn trong code vẫn là dự phòng.
- Giao diện soạn bài đọc có bản nháp tự động (tách từ + pinyin) không cần AI.
- Người học thấy nghĩa tiếng Việt cả trong **flashcard và bài trắc nghiệm**,
  không chỉ ở danh sách từ (mục 5.3).

**Không làm trong bản này**
- Lớp học, ghi danh, giao bài cho học viên riêng (giai đoạn sau).
- Bài học/khoá học nhiều phần; giáo viên tự soạn bài tập.
- Trợ lý AI điền nghĩa/bản dịch (giai đoạn 2, khi lớp AI có Edge Function proxy;
  thiết kế chừa sẵn chỗ gắn nút).
- Thống kê tổng hợp (DAU, retention…) và theo dõi chi phí AI: cần bảng sự kiện
  riêng, làm sau.
- Dịch giao diện app sang tiếng Việt; dịch từ điển CC-CEDICT sang tiếng Việt.
- Thông báo push, thanh toán.

**Tuyệt đối tránh** (dù chạy được vẫn coi là hỏng)
- Giáo viên xem được email, tiến độ hay dữ liệu cá nhân của người học.
- Người học thấy nội dung chưa được admin duyệt, hoặc thấy nội dung đã xuất bản
  thay đổi khi giáo viên mới chỉ sửa nháp.
- Sửa/xoá nội dung làm mất tiến độ học của người dùng (id bộ từ hay id từ thay
  đổi sau khi đã xuất bản).
- Service role key hoặc bất kỳ bí mật nào nằm trong code trình duyệt.
- Code admin bị đóng gói vào app người học (web/iOS/Android).
- App người học ngừng chạy khi không có Supabase hoặc không có mạng.
- Xuất bản công khai văn bản giáo trình có bản quyền.

## 3. Ràng buộc từ dự án hiện tại

- Stack: React 19, TypeScript strict (`noUncheckedIndexedAccess`), Vite
  (rolldown), Tailwind v4, React Router, Supabase JS (nạp động), Vitest +
  Testing Library, oxlint. Admin dùng đúng stack này.
- Quy tắc import `pages → features → lib/data`; logic là hàm TS thuần có test.
- Tiến độ dùng `StudyItemId` (`word:<id>`, `char:<id>`); id bộ từ dạng
  `topic-<slug>`, `custom-<id>`. My Studies và tiến độ tham chiếu theo id này.
- Bộ từ chỉ lưu id mục từ điển, không chép hanzi/pinyin/nghĩa (xem
  `CustomSet`). Mục ngoài HSK 1–4 nạp qua `useLoadItems`/`<LoadEntries>`.
- Dữ liệu người học: một dòng JSON mỗi người trong `user_data`, RLS chỉ cho
  chủ sở hữu.
- App là trang tĩnh (GitHub Pages hiện tại). Không có server riêng; việc cần
  quyền cao chạy trên Supabase (RLS, hàm SQL `security definer`, Edge Functions).
- Tiên quyết: dự án đã chuyển sang project Supabase của chủ fork (env, OAuth
  redirect). Không thuộc thiết kế này nhưng phải xong trước.

## 4. Các phương án đã cân nhắc

| | Mô tả | Đánh đổi |
|---|---|---|
| **A. App admin riêng trong cùng repo** ✅ | Thư mục `admin/`, entry Vite riêng, import thẳng `src/features/*`, deploy địa chỉ riêng | Thêm một cấu hình build/deploy; đổi lại app người học sạch, admin thiết kế cho desktop, xem trước bằng chính component người học |
| B. Route `/admin/*` lazy-load trong app | Nhanh nhất | Code admin vào bundle mobile, layout mobile chật cho màn hình quản trị, lẫn lộn hai phía |
| C. Refine / react-admin trên Supabase | CRUD có sẵn | Phần khó nhất (soạn bài đọc tách từ + xem trước) vẫn phải tự viết và gò theo khung thư viện |

**Chủ dự án chọn A.**

## 5. Thiết kế

### 5.1 Vai trò và phân quyền (Supabase)

Bảng `profiles`, một dòng mỗi tài khoản, tạo tự động bằng trigger khi
`auth.users` có dòng mới:

```
profiles(
  id uuid pk → auth.users on delete cascade,
  email text,            -- chép từ auth.users để admin tìm kiếm
  display_name text,
  role text not null default 'user' check (role in ('user','teacher','admin')),
  created_at timestamptz default now()
)
```

- Hàm SQL `security definer`: `public.is_admin()`, `public.is_teacher_or_admin()`
  đọc `profiles` theo `auth.uid()`. RLS dùng các hàm này. Đọc từ bảng (không
  dùng claim JWT) để đổi vai trò có hiệu lực ngay. *(Quyết định của mình.)*
- RLS `profiles`: người dùng đọc dòng của mình; admin đọc/sửa mọi dòng. Người
  dùng **không** tự sửa được `role` (chặn bằng trigger hoặc column grant).
  Giáo viên không đọc được `profiles` của người khác, trừ `display_name` của
  tác giả nội dung (qua view `content_authors`).
- Admin đầu tiên gán thủ công bằng SQL trong tài liệu setup.
- RLS `user_data` thêm policy: admin được `select` (để xem tiến độ).
- Khoá/mở khoá và xoá tài khoản cần Auth Admin API → Edge Function
  `admin-users` (dùng service role ở server), kiểm tra người gọi là admin.
- Mục Bài đọc riêng tư hiện có (`supabase/readings.sql`, `readingsStore.ts`,
  nhập JSON, `isReadingsOwner`) **bị gỡ bỏ**: project Supabase mới không có
  dữ liệu đó, và bài đọc chỉ để dùng riêng giờ là một bản nháp không xuất bản
  trong admin (nháp chỉ giáo viên/admin thấy). Định dạng JSON hiện tại được
  giữ làm đường **nhập vào bản nháp** trong trình soạn bài đọc. *(Quyết định
  của mình.)*
- Mời giáo viên: giáo viên tự đăng nhập bằng Google/email như người dùng
  thường, admin vào màn Người dùng đổi vai trò thành `teacher`. Không làm
  luồng mời qua email. *(Quyết định của mình.)*

### 5.2 Mô hình nội dung

Hai bảng: bản đang soạn và bản đã xuất bản tách riêng, nên người học chỉ đọc
được bảng xuất bản.

```
content(
  id uuid pk,
  kind text check (kind in ('reading','topic_set','grammar')),
  slug text not null,                 -- bất biến sau lần xuất bản đầu
  draft jsonb not null,               -- nội dung đang soạn
  status text check (status in ('draft','in_review','changes_requested','published','archived')),
  review_note text,                   -- lời nhắn khi admin yêu cầu sửa
  source text not null,               -- nguồn: "tự viết", tên sách được phép…
  source_confirmed boolean not null,  -- giáo viên xác nhận có quyền đăng
  author_id uuid → profiles,
  updated_by uuid → profiles,
  created_at, updated_at timestamptz,
  unique (kind, slug)
)

content_published(
  content_id uuid pk → content,
  kind text, slug text,
  data jsonb not null,                -- bản người học thấy
  version int not null,               -- tăng mỗi lần xuất bản
  published_at timestamptz
)

content_revisions(
  id, content_id, version, data jsonb, published_by, published_at
)                                     -- lịch sử để khôi phục
```

- `status = 'published'` nghĩa là bản nháp trùng bản xuất bản. Giáo viên sửa
  nội dung đã xuất bản thì `draft` đổi, `status` về `draft`; người học vẫn
  thấy `content_published` cũ cho tới khi duyệt lại.
- **Xuất bản** là hàm SQL `publish_content(id)` (`security definer`, chỉ admin):
  chạy kiểm tra hợp lệ tối thiểu, chép `draft` vào `content_published`, tăng
  `version`, ghi `content_revisions`, đặt `status = 'published'`.
  `unpublish_content(id)` xoá khỏi `content_published`, đặt `archived`.
- RLS `content` (**chủ dự án chọn: giáo viên sửa được mọi nội dung**):
  giáo viên đọc và sửa `draft` của **mọi** nội dung (kể cả của giáo viên khác,
  kể cả đã xuất bản và nội dung seed), tạo mới với `author_id = auth.uid()`,
  chuyển trạng thái `draft`/`changes_requested`/`published` → `draft` khi sửa
  và `draft` → `in_review` khi gửi duyệt. Giáo viên không xuất bản, không gỡ
  xuất bản, không xoá. Admin làm mọi thứ. Người học không đọc được.
  `author_id` giữ người tạo; `updated_by` là người sửa cuối.
- Sửa đồng thời: mỗi lần lưu gửi kèm `updated_at` đã đọc; nếu dòng đã đổi thì
  từ chối và trình soạn báo "Nội dung vừa được <tên> sửa, tải lại để tiếp
  tục" (khoá lạc quan, không gộp tự động).
- Nội dung đang `in_review` vẫn sửa được; sửa thì quay về `draft` (phải gửi
  duyệt lại), để admin không duyệt một bản đang thay đổi.
- RLS `content_published`: ai cũng đọc được (kể cả khách chưa đăng nhập).
  Chỉ ghi qua hàm xuất bản.

**Kiểu dữ liệu song ngữ** (TS, dùng chung app và admin):

```ts
type LocalizedText = { vi: string; en?: string }
```

**`data` theo từng loại:**

- `reading`: mở rộng `Reading` hiện có (`src/features/readings/types.ts`,
  đã có `title` và `level?`). Thay đổi: `ReadingWord.meaning` và
  `ReadingSentence.translation` thành `LocalizedText`; `book`/`unit` thành tuỳ
  chọn (bài tự viết không có sách); thêm `tags?`. Khi nhập JSON dạng cũ, chuỗi
  được coi là `en`.
- `topic_set`: `{ name: LocalizedText, description: LocalizedText, icon,
  itemIds: StudyItemId[], meanings?: Record<StudyItemId, LocalizedText>,
  sentences?: ... }`. Mục từ lấy từ **toàn bộ từ điển** (không chỉ HSK 1–4),
  giống bộ từ tự tạo. Id bộ trong app: `topic-<slug>`. Lưu ý: hiện bộ chủ đề
  chỉ chứa từ HSK 1–4 và chỉ bộ tự tạo mới nạp thêm mục qua `LoadEntries`
  (`SetDetailPage`, phiên học); mọi màn hình dùng bộ chủ đề phải nạp mục như
  bộ tự tạo.
- `grammar`: `GrammarPoint` với `title`, `explanation` là `LocalizedText`;
  ví dụ có thể là ví dụ Tatoeba (như hiện nay) hoặc ví dụ giáo viên tự viết
  `{ zh, translation: LocalizedText, tokens }` (pinyin sinh bằng
  `pinyinEngine`, không gõ tay).

**Chỗ bắt buộc có `vi`** (chặn gửi duyệt và xuất bản nội dung mới): tiêu đề
và bản dịch từng câu của bài đọc; tên và mô tả bộ từ; tiêu đề và giải thích
ngữ pháp; bản dịch ví dụ ngữ pháp tự viết. **Không bắt buộc** (chỉ cảnh báo
số chỗ còn thiếu): nghĩa từng từ trong bài đọc, nghĩa từng mục trong bộ từ,
bản dịch ví dụ Tatoeba (đã có `en`). Thiếu `vi` thì hiển thị `en`, hoặc nghĩa
từ điển. *(Quyết định của mình: nghĩa từng từ là phần tốn công nhất, để không
chặn cho tới khi có AI giúp ở giai đoạn 2.)*

Kiểm tra hợp lệ (hàm TS thuần, có test): `itemIds` tồn tại trong từ điển;
pinyin mỗi từ khớp số âm tiết; slug đúng định dạng; các chỗ bắt buộc ở trên.
Trình soạn và `publish_content` chạy bản đầy đủ. **App người học chỉ kiểm tra
cấu trúc** (bỏ qua mục hỏng, không bao giờ từ chối vì thiếu `vi`).

### 5.3 App người học nhận nội dung

- Module mới `src/features/content/`: tải danh sách
  `content_published` (`content_id, kind, slug, version`), so với cache,
  chỉ tải `data` của mục thay đổi, lưu IndexedDB (theo mẫu
  `src/features/dictionary/runtime/dictionaryCache.ts`). Chạy khi mở app và khi có mạng trở lại.
  Không cần đăng nhập. Không có Supabase → chỉ dùng nội dung đóng gói.
- **Bộ chủ đề**: `useStudySets()` gộp bộ đã xuất bản vào. Bộ xuất bản cùng
  slug với bộ đóng gói thì **thay thế** bộ đóng gói (id `topic-<slug>` giữ
  nguyên nên tiến độ và My Studies không mất). Bộ bị gỡ xuất bản: ẩn khỏi
  danh sách, nhưng My Studies vẫn mở được nếu còn trong cache.
- **Ngữ pháp**: `getGrammarPoints` nhận danh sách đóng gói + đã xuất bản (cùng
  `id` thì bản xuất bản thắng).
- **Bài đọc**: mục Bài đọc mở cho mọi người, liệt kê bài đã xuất bản theo cấp
  HSK/tag; dùng `ReadingView` hiện có. Nút "Learn" thêm từ vào bộ từ tự tạo
  theo cấp như hiện nay, nghĩa lưu theo ngôn ngữ đang chọn.
- **Ngôn ngữ nghĩa**: thêm cài đặt "Ngôn ngữ giải nghĩa" (`vi` | `en`), mặc
  định `vi` nếu trình duyệt là tiếng Việt, ngược lại `en`. Hiển thị ngôn ngữ
  đã chọn, thiếu thì dùng ngôn ngữ còn lại. Từ điển CC-CEDICT vẫn tiếng Anh.
  *(Quyết định của mình.)*
- **Nghĩa tiếng Việt trong bài tập** (chủ dự án chọn đưa vào flashcard và
  trắc nghiệm). Một hàm thuần `resolveMeaning(itemId, context)` quyết định
  nghĩa hiển thị, dùng chung cho flashcard, bài chọn nghĩa, ghép nghĩa và mọi
  chỗ hiện nghĩa trong phiên học:
  1. Phiên học của một bộ (đã xuất bản hoặc tự tạo) → nghĩa của bộ đó theo
     ngôn ngữ đã chọn (với bộ tự tạo: ghi chú nghĩa của người dùng, như hiện
     nay ở trang ghi chú).
  2. Phiên trộn/ôn chung → nghĩa tiếng Việt đầu tiên tìm thấy theo thứ tự cố
     định: bộ đã xuất bản theo thứ tự hiển thị trong tab Topics, rồi bộ tự tạo.
  3. Không có → nghĩa CC-CEDICT (tiếng Anh), như hiện nay.
  - Phương án nhiễu trong trắc nghiệm phải lấy nghĩa **cùng ngôn ngữ** với đáp
    án đúng (không trộn một đáp án tiếng Việt giữa ba đáp án tiếng Anh, vì như
    vậy lộ đáp án). Nếu không đủ nhiễu tiếng Việt thì cả câu hỏi dùng tiếng
    Anh. Logic chống trùng/đồng nghĩa hiện có (`choiceExercises.ts`) áp dụng
    trên nghĩa đã chọn.
  - Tiến độ vẫn theo từng mục (`StudyItemId`), không theo nghĩa: đổi ngôn ngữ
    hay đổi bộ không ảnh hưởng lịch SRS.

### 5.4 App admin

**Cấu trúc**

```
admin/
  index.html
  src/
    main.tsx, App.tsx, routes
    pages/          Dashboard, ContentList, ReadingEditor, TopicSetEditor,
                    GrammarEditor, Review, Users, UserDetail, NoAccess
    features/       logic riêng admin (contentApi, editors, validation dùng chung lấy từ src/)
vite.admin.config.ts   root: admin/, build ra dist-admin/
```

- Import thẳng từ `src/features/*` và `src/lib/*` (ReadingView, segmentation,
  pinyinEngine, DictionaryProvider, tones…) và dùng chung `src/index.css`
  (theme Tailwind). Quy tắc: `src/` **không bao giờ** import từ `admin/`.
- Script npm: `dev:admin`, `build:admin`; `npm run check` kiểm tra cả admin.
- Đăng nhập: cùng project Supabase, Google hoặc link email; thêm URL admin vào
  danh sách redirect. Đăng nhập xong đọc `profiles.role`: `user` → màn hình
  "Không có quyền truy cập".
- Giao diện tiếng Việt, thiết kế cho desktop (vẫn dùng được trên tablet).

**Màn hình**

| Màn hình | Ai | Nội dung |
|---|---|---|
| Tổng quan | GV, admin | Số nội dung theo trạng thái; GV: nội dung của tôi cần sửa; admin: hàng chờ duyệt |
| Danh sách nội dung | GV, admin | Lọc theo loại, trạng thái, tác giả; tìm theo tiêu đề/slug |
| Soạn bài đọc | GV, admin | Thông tin chung (tiêu đề vi/en, cấp HSK, tag, nguồn) → dán văn bản tiếng Trung → bản nháp tự động: tách câu, tách từ (`segmentation`), pinyin (`pinyinEngine`, chọn khi có nhiều cách đọc), nghĩa tiếng Anh từ từ điển làm gợi ý → bảng chỉnh từng câu: gộp/tách từ, sửa pinyin, nhập nghĩa vi/en, dịch câu; người nói (hội thoại); từ mới; câu hỏi → xem trước bằng `ReadingView` bên cạnh. Chỗ trống cho nút "AI điền giúp" (giai đoạn 2) |
| Soạn bộ từ | GV, admin | Tên, mô tả vi/en, icon; tìm từ trong toàn bộ từ điển để thêm; kéo thả thứ tự; nghĩa vi cho từng mục (không bắt buộc: thiếu thì app hiện nghĩa tiếng Anh của từ điển; trình soạn cảnh báo số mục còn thiếu — *quyết định của mình*); câu ví dụ; xem trước thẻ bộ |
| Soạn ngữ pháp | GV, admin | Từ, pinyin, tiêu đề, mẫu câu, giải thích vi/en, ví dụ (chọn từ Tatoeba hoặc tự viết) |
| Duyệt | admin | Bản nháp đặt cạnh bản đang xuất bản (xem trước dạng người học thấy + danh sách trường thay đổi); Xuất bản / Yêu cầu sửa (kèm ghi chú) / Gỡ xuất bản; lịch sử phiên bản và khôi phục |
| Người dùng | admin | Danh sách (email, tên, vai trò, ngày tạo, lần đồng bộ cuối), tìm kiếm, đổi vai trò, khoá/mở khoá |
| Chi tiết người dùng | admin | Tóm tắt tiến độ (dùng lại `features/export` bản tóm tắt), chỉ đọc |

Khi gửi duyệt, giáo viên phải ghi nguồn và tích "Tôi có quyền đăng nội dung
này"; không tích thì không gửi được.

**Nhập dữ liệu ban đầu**: script `scripts/content/seed.ts` đưa 17 bộ chủ đề và
31 điểm ngữ pháp hiện có vào `content` và `content_published` (chạy bằng
service role, bỏ qua kiểm tra `vi`; `author_id` là admin; nghĩa hiện có vào
`en`, `vi` để trống). Lần xuất bản sau của các mục này phải đủ `vi` bắt buộc.

### 5.5 Triển khai

- SQL chuyển sang `supabase/migrations/` (đánh số), kèm hướng dẫn trong
  `docs/ACCOUNTS.md` (hoặc `docs/ADMIN.md` mới).
- Admin deploy riêng khỏi GitHub Pages của app (Pages chỉ một site mỗi repo):
  Cloudflare Pages hoặc Netlify, build `npm run build:admin`. Thêm
  `<meta name="robots" content="noindex">`. Bảo mật dựa vào RLS, không dựa
  vào việc giấu địa chỉ.

## 6. Để lại cho người làm (builder) quyết định

- Thư viện kéo thả, bảng, form (ưu tiên ít phụ thuộc).
- Cách khoá cột `role` (trigger hay column privileges).
- Thuật toán tách câu; giao diện gộp/tách từ cụ thể.
- Dạng hiển thị "trường thay đổi" ở màn Duyệt.
- Kiểm thử RLS (script SQL hoặc pgTAP) — bắt buộc có cho các policy chính.
- Chia giai đoạn triển khai (gợi ý: phân quyền + khung admin → bộ từ →
  ngữ pháp → bài đọc → người dùng → nghĩa tiếng Việt trong bài tập).
- Nhà cung cấp deploy admin trong hai lựa chọn trên.
