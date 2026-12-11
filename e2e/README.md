# Test đầu-cuối (e2e)

Chạy **trình duyệt thật** (Chromium, qua Playwright) với **frontend + backend + PostgreSQL thật** —
không có phần nào bị giả lập. Dùng để bắt lỗi lệch giữa các phần mà test riêng của `tuvung-react`
và `tuvung-api` không thấy.

## Chạy

Cần: Node ≥ 20, PostgreSQL, và đã `npm install` trong `tuvung-api` lẫn `tuvung-react`.

```bash
# 1. Tạo MỘT database riêng cho test (chỉ làm 1 lần). Tên phải chứa "e2e" hoặc "test".
createdb tuvung_e2e

# 2. Cài (chỉ làm 1 lần)
cd e2e
npm install
npx playwright install chromium

# 3. Chạy
npm test                 # tất cả: máy tính + giả lập iPhone + giả lập Android
npm run test:desktop     # chỉ bản máy tính (nhanh nhất)
npm run test:mobile      # chỉ 2 cấu hình điện thoại
npm run test:ui          # mở giao diện Playwright để xem từng bước
npm run report           # xem báo cáo lần chạy gần nhất (kèm ảnh + trace của test lỗi)
```

Mặc định test nối tới `postgres://tuvung:tuvung@localhost:5432/tuvung_e2e`. Đổi bằng biến môi trường:

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `E2E_DATABASE_URL` | `postgres://tuvung:tuvung@localhost:5432/tuvung_e2e` | Database test |
| `E2E_API_PORT` | `3100` | Cổng backend khi test |
| `E2E_WEB_PORT` | `4273` | Cổng frontend khi test |

> **Cẩn thận:** mỗi lần chạy, bộ test **xoá sạch** database nó trỏ tới rồi chạy lại toàn bộ
> migration. Nó từ chối chạy nếu tên database không chứa `e2e` hoặc `test`, để không xoá nhầm
> database thật.

Mỗi lần chạy tự làm: xoá + migrate database → bật backend (log ở `.runtime/api.log`) → build
frontend trỏ vào backend đó → chạy test → tắt backend.

## Đang kiểm những gì

| File | Kịch bản |
| --- | --- |
| `auth.spec.js` | Đăng ký, giữ phiên khi tải lại, đăng xuất; sai mật khẩu; email trùng; quên mật khẩu qua liên kết trong email (đọc từ log backend); đổi sang tiếng Anh và lỗi máy chủ được dịch |
| `learn.spec.js` | Tạo chủ đề, thêm từ bằng form và thêm hàng loạt; học: lật thẻ, chấm điểm, tiến trình lưu trên máy chủ; học hết phiên; quiz; thống kê |
| `offline.spec.js` | Học lúc mất mạng → kết quả xếp hàng trên máy → có mạng tự đồng bộ; đóng app lúc mất mạng rồi mở lại |
| `groups.spec.js` | Hai người dùng, hai trình duyệt: tạo nhóm, tham gia bằng mã mời, chủ đề dùng chung |
| `admin.spec.js` | Người thường bị chặn; dashboard khớp số liệu trong database; khoá / mở khoá tài khoản |
| `desktop.spec.js` | (chỉ bản máy tính) ở 1366×768, 1920×1080, 1024×768: thanh điều hướng và màn Học nằm trọn màn hình không phải cuộn; thanh bên rộng có nhóm mục; Thống kê chia 2 cột; phím tắt chuyển mục |
| `mobile.spec.js` | (chỉ cấu hình điện thoại) mọi tab không tràn ngang; vuốt thẻ để chấm; vùng chạm ≥ 44px; chữ ô nhập ≥ 16px |

Mỗi test tự tạo tài khoản riêng (email ngẫu nhiên) nên chạy lẻ từng test được:
`npx playwright test learn --project=desktop`.

## Giới hạn — những gì bộ test này KHÔNG thay được

- **Safari trên iPhone thật.** Cấu hình `iphone` chỉ là Chromium với kích thước, cảm ứng và
  user-agent của iPhone. Engine của Safari (WebKit) khác: bàn phím ảo, vùng tai thỏ, cuộn đàn hồi,
  cài PWA ra màn hình chính, phát âm thanh — phải thử tay.
- **Service Worker / PWA.** Test tắt Service Worker để luôn chạy bản vừa build, nên "mở app khi
  hoàn toàn không có mạng" chưa được kiểm tự động.
- **Email thật.** Test đọc email từ log backend (`MAIL_DRIVER=console`), không gửi qua Resend/SMTP.

### Danh sách thử tay trên điện thoại thật (khoảng 10 phút)

1. Mở app trong Safari (iPhone) và Chrome (Android), đăng nhập.
2. Thêm 1 từ: bàn phím ảo không che nút "Lưu"; trang không tự phóng to khi chạm vào ô nhập.
3. Học 5 thẻ: chạm để lật, vuốt trái/phải để chấm; nút chấm không bị thanh điều hướng che.
4. Bấm 🔊: có nghe phát âm (iPhone cần tắt chế độ im lặng).
5. Bật chế độ máy bay, học tiếp 2 thẻ → thấy dải "Ngoại tuyến · 2 kết quả học chờ đồng bộ".
   Tắt chế độ máy bay → dải biến mất sau vài giây.
6. "Thêm vào màn hình chính", mở từ biểu tượng: chạy toàn màn hình, không lộ thanh địa chỉ, nội
   dung không chui dưới tai thỏ / thanh home.
7. Mở app từ biểu tượng khi đang ở chế độ máy bay: vẫn vào được và học được.
8. Đổi giao diện sáng/tối và đổi ngôn ngữ trong bảng "Khác".
