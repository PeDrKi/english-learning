# Phương pháp giải quyết vấn đề trong dự án Từ Vựng

Tài liệu này không mô tả tính năng. Nó mô tả **cách làm việc** khi gặp một vấn đề trong dự án
này — để lần sau ai sửa cũng ra cùng một kết quả, và để không ai phải tin vào cảm giác.

Nguyên tắc gốc: **không sửa cái chưa đo được, không tin cái chưa kiểm được.**

---

## Sáu bước

### 1. Phát biểu lại vấn đề thành một câu có thể sai

"Trang Quiz trên máy tính nhìn lệch" → không kiểm được.
"Tiêu đề h1 của Quiz ở x=278 còn khung nhập ở x=618, lệch 340px" → kiểm được, và sai được.

Nếu chưa viết được câu dạng thứ hai thì chưa được sửa code. Bước này một mình đã loại bỏ
phần lớn những lần sửa vòng quanh.

### 2. Dựng lại được lỗi, bằng máy, không bằng mắt

Thứ tự ưu tiên khi dựng lại:

| Loại vấn đề | Dùng cái này |
| --- | --- |
| Logic, hàm thuần, state | unit test (`vitest`) — nhanh nhất, viết trước khi sửa |
| Luồng người dùng thật (đăng nhập, học, offline) | `e2e/` (Playwright + FE build + BE + PostgreSQL thật) |
| Bố cục, khoảng trắng, tràn ngang | `fe/ux/*.mjs` — chụp mọi màn + mọi trạng thái con |
| Lệch, chật, cao quá | `measure.mjs` — đọc số px thật, không nhìn ảnh |
| Hiệu năng truy vấn | sinh dữ liệu lớn rồi `EXPLAIN ANALYZE`, không đoán |

Lỗi chỉ xuất hiện trên thiết bị thật (Safari iOS, bàn phím ảo, cài PWA, mở offline hoàn toàn)
thì không có cách nào tự động hoá ở đây — làm theo danh sách 8 bước trong `e2e/README.md`
và ghi lại kết quả, chứ đừng kết luận là "chắc chạy được".

### 3. Đo trước khi sửa

Ghi lại con số **trước**: 340px lệch, 6.4 giây một truy vấn, 347 dòng CSS chết, dialog cao
870px. Không có số trước thì sau khi sửa không biết đã tốt lên hay chỉ khác đi.

### 4. Sửa ở chỗ đúng tầng

Dự án có thứ tự tầng rõ: `src/api/*` → `src/contexts/*` → component; `src/lib/*` là hàm thuần.
Sửa đúng tầng nghĩa là:

- Lỗi lặp lại ở 3 màn → sửa ở `src/lib` hoặc một component dùng chung
  (ví dụ `FocusColumn`, `OptionKey`, `HOVER_ROW`), không vá từng màn.
- Lỗi CSS → sửa ở đúng layer (`theme, base, custom, components, utilities`), không `!important`.
- Lỗi do dữ liệu → sửa ở service/SQL, không che ở giao diện.

Mỗi lần sửa chỉ giải quyết **một** câu phát biểu ở bước 1. Gộp nhiều thứ vào một lần sửa là
cách chắc chắn nhất để không biết cái nào đã hiệu quả.

### 5. Kiểm chứng bằng cái khác với cái đã dùng để sửa

Đây là bước hay bị bỏ, và là bước đáng giá nhất.

- Sửa bố cục → thêm một assert trong e2e (`|title.x - card.x| <= 2`), không chỉ xem lại ảnh.
  Ảnh chỉ chứng minh hôm nay đúng; assert chứng minh ngày mai vẫn đúng.
- Sửa hiệu năng → chạy lại trên bộ dữ liệu lớn đúng như lần đo trước.
- Sửa logic → unit test đỏ trước khi sửa, xanh sau khi sửa.
- Thay đổi lớn → nhờ một lượt rà độc lập, rồi **chỉ** nhận những điểm kiểm chứng được;
  điểm nào không dựng lại được thì bỏ, đừng sửa theo cho yên tâm.

Hàng rào tối thiểu trước khi coi là xong: `vitest` (FE + BE), `e2e`, `oxlint`, `prettier`,
`vite build`, quét tràn ngang trên điện thoại, xem cả nền sáng và nền tối.

### 6. Ghi lại, để vấn đề không quay lại

- Quy ước mới → `tuvung-react/README.md`.
- Số đo hiệu năng và ngưỡng phải đổi kiến trúc → `SCALING.md`.
- Việc phải làm tay → `e2e/README.md`.
- Trạng thái dự án, điều người dùng chưa quyết → tài liệu trạng thái trong Project.

Một lỗi đã sửa mà không ghi gì lại thì chỉ là hoãn nó.

---

## Những điều không làm

- **Không đoán rồi sửa thử.** Nếu phải đoán, dừng lại ở bước 2 và dựng lại cho được trước.
- **Không "sửa cho chắc".** Thay đổi không gắn với một câu phát biểu kiểm được là thêm rủi ro, không bớt.
- **Không đổi dữ liệu/nội dung gốc của người dùng** (ví dụ tên các thì) khi họ chưa đồng ý.
- **Không lách giới hạn môi trường.** Registry shadcn chặn mạng → viết tay component và nói rõ,
  không tìm đường vòng.
- **Không tự làm những việc đã đề xuất mà người dùng chưa quyết.** Danh sách đó nằm trong
  tài liệu trạng thái; nó là danh sách chờ, không phải danh sách việc.
- **Không chạm vào thư mục của người dùng ngoài phần đang sửa**, và luôn kiểm tra xem họ có
  thay đổi file nào trước khi đồng bộ (vòng `cmp` in `USER-CHANGED`).

---

## Bằng chứng: phương pháp này đã bắt được gì

| Vấn đề | Bước nào bắt được |
| --- | --- |
| Quiz lệch 340px trên máy tính | (3) đo px, không phải xem ảnh |
| Đếm sai số bản ghi chờ đồng bộ | (2) e2e với database thật — unit test không thấy |
| Bảng IPA đọc giọng Mỹ thay vì Anh | (2) e2e — cùng lý do |
| Dashboard 6.4 giây với 6 triệu lượt ôn | (3) sinh dữ liệu lớn rồi đo |
| Index phủ + 2 cách viết lại SQL đều vô ích | (5) đo lại thay vì tin vào lý thuyết |
| Tràn ngang màn Chủ đề | (2) quét tràn tự động |
| Tailwind preflight đổi line-height toàn app | (5) so ảnh trước/sau, không chỉ xem màn đang sửa |
| Test Tenses đỏ sau khi thêm phím 1–4 | (5) hàng rào test, và sửa assert cho đúng ý nghĩa |
| "Dashboard trắng trang" | (2) dựng lại với thời gian chờ đủ → hoá ra không có lỗi, không sửa gì |

Dòng cuối cũng quan trọng như các dòng trên: phương pháp này còn dùng để **không sửa** thứ
không hỏng.
