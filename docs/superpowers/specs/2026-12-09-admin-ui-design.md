# Thiết kế: Làm lại giao diện admin

Ngày: 2026-12-09 · Trạng thái: đã duyệt (2026-12-09)

## 1. Mục đích và lý do

Chủ dự án thấy giao diện và trải nghiệm admin "đang không tốt". Lần soạn khoá thử ngày 2026-12-09 (xem `docs/journal/2026-12-09.md`) cho thấy những chỗ cụ thể:
- Trình soạn khoá học là một trang rất dài: thông tin khoá, cây chương/bài, rồi toàn bộ nội dung một bài, phải cuộn nhiều và khó biết đang ở đâu. Trình soạn bài đọc cũng vậy.
- Quá nhiều nút đỏ đậm cùng mức nổi bật ("Thêm chương", "Thêm bài", "Xoá"...), khó biết đâu là việc chính.
- Bốn đường link tạo nội dung mới nằm sát mép phải trang "Nội dung", dễ bị khuất.
- Nhiều ô nhập giống hệt nhau, chỉ có chữ mờ bên trong để phân biệt.

Dự án này làm **trước** dự án nhập giáo trình PDF (`2026-12-09-pdf-course-import-design.md`), để các màn hình nhập PDF được làm trên nền giao diện mới. Cột "Kiểm tra" của trình soạn là chỗ đặt danh sách "cần xem" của dự án đó.

Thành công nghĩa là: soạn một bài trong khoá học không phải cuộn để tìm bài hay tìm lỗi; nhìn vào màn hình nào cũng thấy ngay một nút chính; trạng thái nội dung đọc được bằng màu.

## 2. Mục tiêu / Không làm / Tuyệt đối tránh

**Mục tiêu**
- Một phong cách chung cho mọi trang admin (mục 4).
- Bốn trình soạn (khoá học, bài đọc, bộ chủ đề, ghi chú ngữ pháp) dùng chung một khung trình soạn (mục 5); trình soạn khoá học có thêm cây chương/bài (mục 6).
- Các trang còn lại (Tổng quan, Nội dung, Duyệt, Người dùng, Chi tiết người dùng, AI, Đăng nhập, Không có quyền, Lỗi tải, Không tìm thấy) đổi theo phong cách mới.

**Không làm**
- Đổi logic soạn, lưu, duyệt, xuất bản, AI hoàn thiện, hay luật kiểm tra nội dung. Chỉ đổi cách bày ra. (Được phép **bổ sung** dữ liệu vị trí cho lỗi, xem mục 6.)
- Giao diện điện thoại cho admin (admin vẫn dành cho máy tính, như `docs/ADMIN.md`).
- Chế độ tối cho admin (app học có; admin chưa cần).
- Thêm thư viện giao diện (chủ dự án chọn cách 1: làm trên code hiện có).

**Tuyệt đối tránh**
- Làm thay đổi giao diện app người học. `src/components/ui` dùng chung: chỉ được **thêm** (biến thể nút mới, thành phần mới), không đổi kiểu đang có.
- Làm mất khả năng dùng bàn phím và trình đọc màn hình đang có (nhãn `aria-label`, tiêu đề, thứ tự tab). Tab và menu mới phải dùng được bằng bàn phím.
- Làm mất dữ liệu đang soạn khi chuyển giữa các bài hoặc giữa các tab (mọi thay đổi vẫn nằm trong trạng thái của trình soạn cho tới khi lưu, như hiện nay).

## 3. Cách làm đã chọn và các cách đã cân nhắc

Chủ dự án chọn **cách 1**.

1. **Làm lại dần trên code hiện có (đã chọn).** Thêm vài thành phần dùng chung trong `admin/` (khung trình soạn, tab, menu "Tạo mới", huy hiệu trạng thái) và biến thể nút; áp cho từng màn hình. Logic giữ nguyên, phần lớn test (tìm theo tên nút, nhãn ô) vẫn chạy. Màn nào xong dùng được màn đó.
2. **Thêm thư viện giao diện** (shadcn/ui + Radix). Có sẵn menu, tab, hộp thoại chuẩn bàn phím; nhưng thêm phụ thuộc, viết lại nhiều markup và tách khỏi `src/components/ui` dùng chung với app học. Loại.
3. **Viết lại admin từ đầu.** Rủi ro lớn, mất phần lớn test, lâu mới dùng được. Loại.

## 4. Phong cách chung (phương án 1: "giữ màu VividHanzi, tiết chế lại")

Chủ dự án chọn phương án 1 trong ba phương án đã xem dạng phác hoạ (`.superpowers/brainstorm/`, không đưa vào git).

- **Màu:** giữ bảng màu hiện có trong `src/index.css` (nền `paper` kem, `surface` trắng, `accent` đỏ, `line`, `ink`, `ink-muted`). Không thêm màu thương hiệu mới.
- **Cấp độ nút:**
  - *Chính* (một mỗi vùng: "Gửi duyệt", "+ Tạo mới", "Xuất bản"...): nền đỏ, như `primary` hiện có.
  - *Phụ* ("Lưu nháp", "Thêm bài", "Mở", "Xem thử"...): viền nhạt, nền trắng, như `secondary` hiện có.
  - *Xoá/huỷ:* chữ đỏ, không tô nền (biến thể mới, ví dụ `danger-quiet`, thêm vào `buttonStyles.ts`; `danger` hiện có giữ nguyên cho app học).
  - Nút chỉ có biểu tượng (lên/xuống) dùng kiểu phụ cỡ nhỏ, có `aria-label`.
- **Trạng thái nội dung có màu riêng** (`StatusBadge`): nháp xám, chờ duyệt vàng, cần sửa đỏ, đã xuất bản xanh, đã gỡ xám đậm/gạch. Chữ trạng thái giữ nguyên.
- **Trang "Nội dung":** một nút **"+ Tạo mới"** có menu (Khoá học / Bộ chủ đề / Ghi chú ngữ pháp / Bài đọc) ở đầu trang, thay bốn đường link.
- **Ô nhập:** mọi ô có nhãn hiện trên ô (không chỉ chữ mờ). Cặp ô tiếng Việt / tiếng Anh đặt cạnh nhau, nhãn ghi rõ ngôn ngữ; ô tiếng Anh nhìn nhạt hơn (không bắt buộc).
- **Khoảng cách và nhóm:** các phần của một trang nằm trong thẻ (`Card`) có tiêu đề; bớt đường kẻ và nền tô.

## 5. Khung trình soạn (dùng chung cho cả bốn trình soạn)

```
┌──────────────────────────────────────────────────────────────────────┐
│ Tên nội dung  [Nháp]   slug             [Lưu nháp] [Gửi duyệt]│  ← thanh trên, cố định khi cuộn
├──────────────┬────────────────────────────────────────┬──────────────┤
│ (chỉ khoá học│  Vùng soạn                              │[Kiểm tra|Xem]│
│  : cây bài)  │                                        │ ● lỗi        │
│              │                                        │ cần xem      │
│              │                                        │ AI hoàn thiện│
└──────────────┴────────────────────────────────────────┴──────────────┘
```

- **Thanh trên cố định:** tên (hoặc "(chưa có tiêu đề)"), huy hiệu trạng thái, slug, các nút hành động của trình soạn hiện có ("Lưu nháp", "Gửi duyệt", đường tới trang "Duyệt" cho người có quyền). Thông báo lưu/gửi ("Đã gửi duyệt", xung đột, lỗi) hiện ngay dưới thanh này.
- **Cột phải có hai tab "Kiểm tra" và "Xem trước"** (chủ dự án chọn). Tab "Xem trước" là bản xem trước trực tiếp đang có của từng trình soạn (`TopicSetPreview`, `GrammarPreview`, `ReadingPreview`; với khoá học là bài đang chọn chạy bằng `LessonPreview`, dàn ý `CoursePreview` được thay bằng cây bên trái). Danh sách lỗi được đưa ra khỏi các thành phần xem trước, sang tab "Kiểm tra". Mở trình soạn thì tab "Kiểm tra" được chọn sẵn.
- **Tab "Kiểm tra":** lỗi chặn (`validate` của từng loại, như `ValidationList` hiện nay), cảnh báo, nút "AI hoàn thiện nội dung" và dòng tình trạng ô trống, phần "Nguồn" + ô "Tôi có quyền đăng nội dung này". Bấm một lỗi thì nhảy tới chỗ liên quan **nếu** xác định được (không bắt buộc cho mọi lỗi; với khoá học: ít nhất chọn đúng bài).
- **Vùng soạn:** nội dung của từng trình soạn, chia phần bằng thẻ có tiêu đề. Trình soạn bài đọc chia tab: *Thông tin chung · Đoạn văn · Từ vựng · Câu hỏi · Nhập văn bản* (giữ đủ các phần hiện có; cách chia cuối cùng do builder chốt theo nội dung thật). Bộ chủ đề và ghi chú ngữ pháp ngắn hơn: không bắt buộc chia tab.
- Trình soạn đang ở trạng thái không sửa được (chờ duyệt, đã xuất bản...) hiện như hiện nay; khung không đổi điều đó.

## 6. Trình soạn khoá học (bố cục A, ba cột)

Chủ dự án chọn bố cục A.

- **Cột trái (cây):** "⚙ Thông tin khoá" ở đầu, rồi các chương, mỗi chương các bài ("Bài 1 · Xin chào"). Mục đang chọn tô nền nhạt. Mỗi bài có dấu chấm đỏ nếu có lỗi chặn. Thêm/xoá/đổi thứ tự chương và bài làm ngay trong cây (nút nhỏ hiện khi rê chuột hoặc khi mục được chọn, vẫn dùng được bằng bàn phím). Cây chỉ hiện tên tiếng Việt. *(Quyết định của Claude:)* chương cũng là mục chọn được; chọn chương thì cột giữa hiện tên chương tiếng Việt / tiếng Anh, như "Thông tin khoá".
- **Cột giữa:**
  - Chọn "Thông tin khoá": tên khoá (vi/en), mô tả (vi/en), cấp HSK.
  - Chọn một bài: tên bài (vi/en), rồi tab *Từ mới (n) · Câu mẫu (n) · Hội thoại · Câu hỏi (n) · Ngữ pháp*, số mục cạnh tên tab. Nội dung mỗi tab là phần tương ứng của `LessonEditor` hiện có.
- **Cột phải:** như mục 5; tab "Xem trước" chạy thử bài đang chọn (`LessonPreview`), khi đang chọn "Thông tin khoá" hoặc một chương thì hiện gợi ý chọn một bài.
- Chuyển bài hoặc tab không làm mất thay đổi chưa lưu và không cần lưu trước. Kể cả chữ đang dán dở chưa bấm thêm (ô nhập câu mẫu, hội thoại): tab ẩn vẫn giữ trạng thái (ví dụ vẫn gắn nhưng ẩn đi).
- **Lỗi gắn với bài** *(quyết định của Claude)*: để có dấu chấm đỏ và "bấm lỗi → chọn bài", `validateCourse` (và phần kiểm tra của `courseKind`) **bổ sung** id bài/chương cho mỗi lỗi bên cạnh chuỗi hiện có. Chuỗi lỗi, luật kiểm tra và cách app người học, trang Duyệt dùng kết quả không đổi. Không phân tích chuỗi lỗi để đoán vị trí.

## 7. Các trang khác

- **Tổng quan:** giữ các con số; dùng thẻ và huy hiệu trạng thái mới, mỗi con số bấm được để lọc trang "Nội dung".
- **Nội dung:** nút "+ Tạo mới" có menu; bảng có cột tên + loại + slug, trạng thái (huy hiệu màu), người tạo, cập nhật lúc nào, nút "Mở". Bộ lọc trạng thái và ô tìm giữ nguyên chức năng.
- **Duyệt:** hai cột "Đang xuất bản" / "Bản nháp" giữ nguyên ý; nút "Xuất bản" là nút chính, "Yêu cầu sửa" và "Gỡ xuất bản" là nút phụ / xoá.
- **Người dùng, Chi tiết người dùng, AI, Đăng nhập, các trang lỗi:** đổi theo phong cách mục 4, không đổi bố cục lớn.

## 7b. Điều hướng chia theo loại việc (bổ sung 2026-12-09, chủ dự án yêu cầu)

Mục "Nội dung" gộp chung được tách ra. Thanh bên trái:

```
Tổng quan
NỘI DUNG
  Khoá học          /courses
  Bộ chủ đề         /topic-sets
  Ngữ pháp          /grammar
  Bài đọc           /readings
  Chờ duyệt (n)     /review-queue   (chỉ admin; n = số nội dung đang chờ duyệt)
HỆ THỐNG
  Người dùng        /users          (chỉ admin)
  AI                /ai             (chỉ admin)
```

- Mỗi trang loại nội dung là trang danh sách sẵn có, khoá cứng bộ lọc loại; nút chính tạo thẳng loại đó ("+ Khoá học mới"...), không cần menu. Trang "Chờ duyệt" khoá cứng trạng thái chờ duyệt và hiện mọi loại.
- `/content` (danh sách gộp, có menu "+ Tạo mới") vẫn mở được cho link cũ và các thẻ số ở Tổng quan, nhưng không còn trên thanh bên.
- Trình soạn và trang duyệt vẫn ở `/content/:id`, `/content/:id/review`. Link "Về danh sách nội dung" của trình soạn dẫn về trang của loại đó (`/courses`...).

## 7c. Người dùng và AI (bổ sung 2026-12-09, chủ dự án chọn phương án A cho cả hai)

**Người dùng** (`/users`):
- Bảng trong khung, đủ khoảng đệm. Cột đầu gộp tên (đậm, "—" nếu không có) và dòng phụ email · ngày tạo; tài khoản đang đăng nhập ghi "(bạn)".
- Vai trò hiện như nhãn màu (Quản trị đỏ nhạt, Giáo viên xanh dương nhạt, Học viên xám) và vẫn đổi được tại chỗ như ô chọn hiện nay; tài khoản của chính mình không đổi được.
- Hàng nút lọc: Tất cả / Quản trị / Giáo viên / Học viên / Bị khoá, cạnh ô tìm; số tài khoản hiện ở đầu trang.
- Mỗi dòng: "Xem" (phụ, mở trang chi tiết hiện có) và "Khoá"/"Mở khoá" (`danger-quiet` cho khoá, phụ cho mở khoá).
- Trang chi tiết người dùng giữ nội dung, đổi theo phong cách chung.

**AI** (`/ai`, đổi tiêu đề thành "Nhà cung cấp AI"):
- Mỗi nhà cung cấp một thẻ: tên, model · địa chỉ API · tên secret. Thẻ đang dùng có viền đỏ và nhãn "Đang dùng". Nút trên thẻ: "Dùng nhà cung cấp này" (phụ, không có trên thẻ đang dùng), "Sửa" (phụ), "Xoá" (`danger-quiet`).
- Nút chính "+ Thêm nhà cung cấp" ở đầu trang. Thêm và sửa mở form (4 ô như hiện nay, cùng kiểm tra) trong hộp thoại; đóng bằng "Huỷ" hoặc Escape.
- Chưa có nhà cung cấp nào: một đoạn giải thích AI dùng để làm gì và nút thêm.
- Hướng dẫn đặt khoá API (`npx supabase secrets set AI_KEY_…`), các địa chỉ mẫu và giới hạn lượt gọi mỗi ngày gom vào một ô ghi chú gọn dưới danh sách.

## 7d. Thu gọn thanh bên (bổ sung 2026-12-09, chủ dự án chọn phương án A)

- Nút "☰" ẩn/hiện toàn bộ thanh bên trái. Khi hiện: nút nằm ở đầu thanh bên, bên phải tên app (chủ dự án yêu cầu, cho dễ bấm), nhãn "Ẩn thanh bên". Khi ẩn: nút nổi ở góc trên bên trái màn hình, nhãn "Hiện thanh bên"; vùng nội dung chiếm toàn bộ chiều ngang (chừa chỗ cho nút).
- Lựa chọn nhớ trong trình duyệt (localStorage). Mặc định: hiện.
- Khi ẩn, email và nút "Đăng xuất" ẩn theo. Nút dùng được bằng bàn phím; đổi trạng thái thì tiêu điểm chuyển sang nút còn lại.
- Đã cân nhắc thu thành dải hẹp có biểu tượng (B): cần bộ biểu tượng cho 8 mục mà admin chưa có. Không chọn.

## 8. Phần do chủ dự án quyết



- Làm lại giao diện admin trước dự án nhập PDF.
- Bố cục A cho trình soạn khoá học.
- Phong cách 1: giữ màu VividHanzi, tiết chế lại.
- Cả bốn trình soạn dùng chung khung.
- Cột phải có hai tab "Kiểm tra" / "Xem trước".
- Thanh bên chia theo loại việc (mục 7b).
- Người dùng: bảng gọn lọc theo vai trò; AI: thẻ nhà cung cấp + hộp thoại thêm/sửa (mục 7c).
- Thanh bên ẩn/hiện bằng nút "☰" (mục 7d).
- Cách 1: làm trên code hiện có, không thêm thư viện giao diện.

## 9. Để lại cho builder quyết định

- Tên và vị trí các thành phần dùng chung (khung trình soạn, tab, menu, cây). Thành phần chỉ admin dùng nằm trong `admin/`; chỉ thêm vào `src/components/ui` khi đó là phần bổ sung không đổi gì cho app học.
- Chiều rộng các cột, điểm gãy khi cửa sổ hẹp (ví dụ cột phải xuống dưới khi màn hình hẹp hơn khoảng 1200px).
- Cách chia tab cuối cùng của trình soạn bài đọc; bộ chủ đề và ngữ pháp có cần tab không.
- Thứ tự làm và chia kế hoạch (gợi ý: phong cách chung + thành phần dùng chung + trang Nội dung → khung trình soạn + trình soạn khoá học → ba trình soạn còn lại + các trang khác).
- Cập nhật test: test tìm theo tên nút/nhãn ô nên vẫn chạy; test phụ thuộc vào việc mọi phần của bài cùng hiện trên một trang (ví dụ phải bấm tab trước) được sửa cho khớp.
