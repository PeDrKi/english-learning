# Tính năng Cộng đồng

Trạng thái: **đủ 4 giai đoạn**, đã test (tự động + thử trên trình duyệt), **đã gộp vào `main`** (2026-10-31),
**chưa deploy**.

1. **Chia sẻ chủ đề**: bật 🌐 ở trang Chủ đề (chỉ từ vựng) — chủ đề cá nhân do chủ sở hữu, chủ đề **nhóm** do
   trưởng nhóm (Khám phá ghi "của nhóm …"; mọi trưởng nhóm cùng duyệt đề xuất, nhận thông báo; migration 027). Trang **Khám phá** (`/explore`)
   để tìm; **Lưu vào thư viện** (học thẳng, chỉ đọc, tự nhận chỉnh sửa) hoặc **Sao chép** (bản riêng).
2. **Nhận xét** cho cả chủ đề hoặc từng từ; người viết / chủ chủ đề xoá được.
3. **Đề xuất chỉnh sửa** (sửa / thêm / xoá từ) → chủ chủ đề duyệt ("N chờ duyệt" ở trang Chủ đề), có so sánh
   bản cũ/mới, cảnh báo xung đột; người đề xuất xem kết quả ở "Đề xuất của tôi".
4. **Kiểm duyệt & thông báo**: nút 🚩 Báo cáo (chủ đề, nhận xét, đề xuất); tab **Kiểm duyệt cộng đồng** trong
   trang Quản trị (super admin): ẩn/bỏ ẩn chủ đề và nhận xét, chặn/bỏ chặn người dùng khỏi cộng đồng, đóng báo
   cáo. **Thông báo**: số chưa đọc trên mục Khám phá + danh sách trong trang Khám phá; kèm **Web Push** tới các
   thiết bị đã bật nhắc học (tối đa 1 thông báo đẩy về cộng đồng / 15 phút / người).

Migration mới (chỉ THÊM cột/bảng, không xoá hay sửa dữ liệu cũ): `023_community.sql`, `024_comments.sql`,
`025_edit_suggestions.sql`, `026_moderation_notifications.sql`, `027_group_decks_public.sql` (027 chỉ BỎ ràng buộc
"chỉ chủ đề cá nhân mới công khai được", không đổi dữ liệu).

## Thử trên máy

Code đã nằm trong nhánh `main` ở thư mục `WProject` (thư mục tạm `WProject-cong-dong` đã được gỡ).

```powershell
# Cửa sổ 1 — backend (database LOCAL, không phải Neon)
cd C:\Users\admin\Downloads\WProject\tuvung-api
npm run migrate      # áp 023–027 lên database local (trên máy này đã áp sẵn)
npm run dev          # http://localhost:3000

# Cửa sổ 2 — frontend
cd C:\Users\admin\Downloads\WProject\tuvung-react
npm run dev          # http://localhost:5173
```

Dừng server bằng **Ctrl+C trong đúng cửa sổ đó**. `npm run dev` tự khởi động lại khi sửa code; đóng cửa sổ
không đúng cách có thể để lại tiến trình chiếm cổng 3000 (khi đó cổng 3000 vẫn chạy code cũ).

Kịch bản thử: tạo 2 tài khoản (VD a@tuvung.test, b@tuvung.test).
- A: trang Chủ đề → tạo chủ đề, thêm vài từ → bấm 🌐 để chia sẻ.
- B: trang **Khám phá** → mở chủ đề → Lưu vào thư viện, nhận xét, ✏️ Đề xuất sửa, 🚩 Báo cáo.
- A đăng nhập lại: mục Khám phá có số thông báo; trang Chủ đề có "N chờ duyệt" → duyệt.
- Kiểm duyệt: cần 1 tài khoản super admin (`npm run seed` có `super@tuvung.test` — **chỉ chạy seed trên database
  local**), vào Quản trị → Kiểm duyệt cộng đồng.

## Đưa lên web (khi đã sẵn sàng)

1. ~~Gộp nhánh~~ — đã xong: `main` đã chứa toàn bộ tính năng và đã chạy lại test.
2. **Sao lưu Neon** trước (xem DEPLOY.md) — có 4 migration mới.
3. Chạy **`deploy\cap-nhat.bat`**: đẩy backend lên Render trước — lúc khởi động, Render tự chạy migration
   023–027 — rồi build và đưa frontend lên Cloudflare Pages. Frontend cũ vẫn chạy được với backend mới nên thứ
   tự này an toàn.
4. Kiểm tra: mở Khám phá, chia sẻ thử 1 chủ đề bằng tài khoản phụ, nhận xét, đề xuất, báo cáo.

Cài đặt liên quan (tuỳ chọn, đặt trong Environment của Render):
- `QUOTA_FOLLOWS` — số chủ đề 1 người lưu được (mặc định 200).
- `COMMUNITY_REQUIRE_VERIFIED_EMAIL` — chỉ tài khoản đã xác nhận email mới chia sẻ/nhận xét/đề xuất/báo cáo.
  Mặc định theo `EMAIL_VERIFICATION`; production hiện **tắt** xác nhận email nên ai đăng nhập cũng làm được.
- Web Push cho thông báo cộng đồng dùng chung khoá VAPID với tính năng nhắc học; chưa có khoá thì chỉ có thông
  báo trong app.
