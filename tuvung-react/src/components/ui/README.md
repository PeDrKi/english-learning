# `components/ui` — bộ component shadcn/ui của app

Các file trong thư mục này theo đúng quy ước shadcn/ui (style `new-york`, Tailwind v4, `data-slot`,
`cva` cho biến thể, gộp class bằng `cn()`), viết bằng JavaScript. `components.json` ở gốc dự án đã
cấu hình sẵn, nên thêm component mới bằng `npx shadcn@latest add <tên>` sẽ rơi đúng vào đây.

## Quy ước khi viết màn hình

- **Điều khiển chuẩn luôn lấy từ đây**: `Button`, `Input`, `Textarea`, `Label`, `NativeSelect`,
  `Card`, `Badge`, `Tabs`, `Dialog`, `AlertDialog`, `Progress`, `Skeleton`, `Separator`, `Table`,
  `Alert`, `Empty`, `Field`. Không viết `<button className="btn …">` hay `<input>` trần nữa.
- **Bố cục bằng class Tailwind** ngay trên phần tử (`flex`, `grid`, `gap-*`…); không thêm class mới
  vào `styles/custom.css`.
- **Màu chỉ dùng token**: `bg-background`, `bg-card`, `bg-muted`, `bg-accent`, `text-foreground`,
  `text-muted-foreground`, `bg-primary text-primary-foreground`, `text-gold-text` (chữ vàng),
  `text-success-text` (chữ xanh), `text-destructive-foreground` (chữ đỏ), `border-border`. Không
  ghi mã màu trực tiếp — token tự đổi theo giao diện sáng/tối (`data-theme` trên `<html>`).
- **Biến thể nút**: `default` (vàng — hành động chính, mỗi vùng 1 nút), `outline` (hành động
  thường), `ghost` (phụ/Huỷ), `destructive` (nút xác nhận xoá trong hộp thoại),
  `outline-destructive` (nút "Xoá" trên 1 dòng), `link`. Cỡ: `default` (40px), `sm` (32px), `lg`
  (48px), `icon`, `icon-sm`. Trên màn cảm ứng mọi nút tự cao tối thiểu 44px (xem `globals.css`).
  `Button` mặc định `type="button"`; nút gửi form phải ghi `type="submit"`. Đang chờ: `loading`.
- **Đầu trang**: `<PageHeader title description>…hành động…</PageHeader>`; các thẻ bên dưới xếp
  trong `<div className="grid gap-4">`.
- **Form**: mỗi ô là `<Field><Label htmlFor/>…<FieldDescription/></Field>`; các ô xếp trong
  `grid gap-4`.
- **Hộp thoại**: `Dialog` cho form/nội dung; xác nhận thì gọi `useConfirm()` (dựng trên
  `AlertDialog`). Thông báo nhanh: `useToast()` (dựng trên Sonner). Không tự dựng lớp phủ.
- **Icon**: `lucide-react`. Emoji chỉ giữ ở nội dung mang tính minh hoạ.
- **Chữ**: tiêu đề `font-serif`; phiên âm/mã `font-mono`; cỡ chữ ô nhập ≥ 16px trên di động (đã có
  sẵn trong `Input`/`Textarea`/`NativeSelect`).

## Phần giữ riêng của app

Một số thành phần là đặc thù của app, không có trong shadcn/ui — vẫn dùng token và Tailwind nhưng
tự dựng: tấm flashcard lật, thanh điều hướng (rail/bottom nav), bảng IPA, thanh hoàn tác.

## Chữ và chuyển động

- **Không viết chữ cứng trong JSX.** Mọi chữ người dùng thấy/nghe (kể cả `aria-label`, `title`,
  `placeholder`, toast) lấy qua `t('namespace:khoá')` và có mặt ở cả `src/locales/vi` lẫn
  `src/locales/en`. Ngày/số qua `src/lib/format.js`; lỗi backend qua `apiErrorMessage()`.
- **Chuyển động** lấy từ `MOTION` (`src/lib/motion.js`): `MOTION.enter` cho khối mới xuất hiện,
  `MOTION.stagger` đặt trên phần tử cha của danh sách, `MOTION.correct` / `MOTION.shake` cho phản
  hồi đúng/sai. Không tự viết `@keyframes` trong component.
