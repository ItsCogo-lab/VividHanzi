# Thiết kế: Trang tổng quan khoá học (hướng C)

Ngày: 2026-12-10 · Trạng thái: chờ duyệt.

Mockup đã duyệt: https://claude.ai/artifact/NVym828PXs7YX887Uy88yc

## Vì sao

Đây là trang mở ra khi bấm vào một khoá học. Hiện tại trang này mở sẵn ô "Thông tin khoá", kể cả khi khoá đã có đủ thông tin. Cây khoá học bên trái hẹp, tên bài xuống dòng nhiều lần. Cột "Kiểm tra" là một danh sách lỗi dài không gom theo bài.

Sau khi nhập một giáo trình PDF (14 bài), việc chính của giáo viên là đi qua từng bài: xem bài nào đã xong, bài nào còn lỗi, bài nào cần xem lại, rồi sửa. Trang cần trả lời ngay câu hỏi "còn bao nhiêu bài phải sửa, là những bài nào".

Danh sách cần xem của phần nhập PDF (spec `2026-12-09-pdf-course-import-design.md` mục 7) chưa có chỗ hiện. Thiết kế này dành chỗ cho nó, nên **thay luôn cho kế hoạch 3 của phần nhập PDF**.

## Mục tiêu

- Mở khoá là thấy **Tổng quan khoá** ở cột giữa (thay cho "Thông tin khoá"):
  - **Dải thông tin gọn:** tên khoá (vi · en), cấp HSK, nguồn, nút "Sửa thông tin". Bấm nút thì mở các ô sửa ngay tại chỗ.
  - Khoá chưa có tên tiếng Việt thì dải mở sẵn ở dạng ô sửa, như hiện nay.
  - **4 ô số liệu:** số bài · số chương; số bài sẵn sàng; số bài còn lỗi; số mục cần xem.
  - **Nút lọc:** Tất cả / Còn lỗi / Cần xem / Sẵn sàng, mỗi nút kèm số lượng. Các nút là nút bật/tắt (`aria-pressed`) như trang Người dùng.
  - **Danh sách chương**, mỗi bài một dòng gồm:
    - tên bài (cắt bằng "…" nếu dài)
    - số từ, số câu mẫu, số lượt thoại, số câu hỏi
    - câu đầu tiên của hội thoại bằng chữ Hán
    - nhãn tình trạng: "Sẵn sàng" xanh; "n lỗi" đỏ; "n cần xem" vàng, khi bài không còn lỗi
  - Bấm vào dòng của bài thì mở trình soạn bài, như bấm trên cây.
- **Tình trạng một bài:**
  - *còn lỗi* = có lỗi của `validateCourseLocated` thuộc bài đó;
  - *cần xem* = có mục cần xem chưa đánh dấu "đã xem";
  - *sẵn sàng* = không có cả hai.
  - Lỗi được tính trước, nên bài vừa có lỗi vừa có mục cần xem hiện nhãn đỏ.
- **Thanh đầu trang:**
  - tên khoá, nhãn trạng thái, slug, giờ lưu gần nhất
  - thanh tiến độ "x/n bài sẵn sàng"
  - các nút "Nhập từ PDF", "Lưu nháp", "Gửi duyệt"
  - nút "⋯" mở menu gồm "Duyệt" (chỉ admin) và "Về danh sách nội dung". Menu dùng cách làm của menu "+ Tạo mới" sẵn có.
- **Cây bên trái:**
  - cột rộng 18rem (đã làm)
  - mục "Tổng quan khoá" ở đầu, thay cho "Thông tin khoá"
  - mỗi bài một dòng, cắt bằng "…", kèm `title` đầy đủ
  - chấm màu tình trạng, có chữ ẩn cho trình đọc màn hình
  - nút ↑ ↓ ✕ chỉ hiện khi rê chuột vào dòng hoặc khi tiêu điểm nằm trong dòng
- **Cột "Kiểm tra":**
  - Lỗi gom theo nơi xảy ra: lỗi của khoá, rồi từng chương, rồi từng bài. Mỗi bài là một nhóm có tên bài, các lỗi trùng nhau gộp lại (đã làm: "(n chỗ)"). Bấm vào lỗi thì mở bài đó.
  - Bên dưới là mục **"Cần xem (từ PDF)"**: các mục cần xem chưa đánh dấu, gom theo bài, mỗi mục có ô "đã xem". Mặc định hiện 5 mục đầu và link "Xem cả n mục".
  - Đánh dấu "đã xem" được lưu trong hồ sơ nhập (`localStorage`, cùng chỗ với `review`), không đưa vào dữ liệu khoá học.
- **Trang khi mở một chương hoặc một bài:** giữ như hiện nay. Chỉ cột "Kiểm tra" đổi sang cách gom mới, và cột này cho thấy các mục cần xem của bài đang mở trước.
- **`docs/ADMIN.md`:** thêm phần "Nhập giáo trình PDF": cách dùng, số lượt AI (khoảng 1 lượt cho dàn ý + 1 lượt mỗi bài), các mục cần xem, và lưu ý về `deepseek` cùng `max_tokens`. Phần này lấy từ kế hoạch 3 cũ.

## Không làm

- Không đổi trình soạn bài, trình soạn chương, cách lưu, gửi duyệt, hay cách tính lỗi.
- Không làm thao tác hàng loạt (đánh dấu cả chương, xoá nhiều bài).
- Không lưu "đã xem" lên server. Đổi máy là mất; lỗi chặn thật vẫn do `validateCourse` báo.

## Ràng buộc

- Dùng các thành phần sẵn có: `EditorShell`, `Tabs`, `ValidationList`, `Button`, biến thể nút, các token màu trạng thái trong `admin/src/admin.css`. Không thêm thư viện.
- Mỗi màn hình một nút chính ("Gửi duyệt"). Chữ giao diện mới đặt trong `admin/src/text.ts`.
- Giữ các `aria-label` và tên mà test hiện có dùng; nếu phải đổi thì sửa test cho khớp.
- Mục cần xem đọc bằng `listRecords(contentId)`, và chỉ tính những mục có `lessonId` còn tồn tại trong khoá.

## Các hướng đã cân nhắc

- **A.** Mở thẳng vào bài đầu tiên còn lỗi. Nhanh, nhưng không cho thấy cả khoá còn bao nhiêu việc.
- **B.** Gộp "Thông tin khoá" thành một dải ở đầu trang, cột giữa luôn là bài học. Gọn, nhưng vẫn phải đi từng bài mới biết tình trạng.
- **C (chủ dự án chọn).** Cột giữa là trang tổng quan có tình trạng từng bài; danh sách cần xem nằm ở cột phải.

## Để builder quyết

- Tách thành phần: ví dụ `CourseOverview.tsx` và `courseStatus.ts` (hàm thuần tính tình trạng từng bài, có test).
- Cách lưu "đã xem": thêm `seen: string[]` vào `ImportRecord`, khoá của một mục là `${lessonId}:${kind}:${detail}`.
- Nút ↑ ↓ ✕ trên cây: ẩn bằng `opacity`, không bằng `display`, để Tab vẫn tới được.
