# Từ Vựng — Hướng dẫn cài đặt, chạy local và deploy

Gói này chứa toàn bộ mã nguồn của app Từ Vựng, tách riêng khỏi máy đang phát triển. Trong gói
không có `node_modules`, `.env` hay bản build (`dist`); các mục dưới đây sẽ tạo lại chúng.

```
tuvung/
  HUONG-DAN.md      ← file này
  DEPLOY.md         ← deploy chi tiết từng bước (Render + Neon + Resend), sao lưu, khôi phục
  SCALING.md        ← khi cần chịu tải lớn hơn
  PHUONG-PHAP.md    ← cách làm việc khi sửa lỗi / thêm tính năng
  render.yaml       ← cấu hình Render dựng cả backend lẫn frontend
  tuvung-api/       ← backend: Node.js (Express) + PostgreSQL. Tài liệu API: docs/API.md
  tuvung-react/     ← frontend: React + Vite (PWA, chạy tốt trên điện thoại)
  e2e/              ← test đầu-cuối bằng Playwright (tuỳ chọn)
```

## 1. Cần cài trước

| Phần mềm           | Phiên bản         | Ghi chú                                                                          |
| ------------------ | ----------------- | -------------------------------------------------------------------------------- |
| **Node.js**        | 22 (tối thiểu 20) | https://nodejs.org, chọn bản LTS. Kiểm tra: `node -v`                            |
| **PostgreSQL**     | 14 trở lên        | Cài lên máy, dùng Neon trên mạng, hoặc Docker. Xem mục 2.1 |

Các lệnh dưới đây chạy được trong PowerShell (Windows), Terminal (macOS) hay bash (Linux). Chỗ nào
khác nhau giữa các hệ điều hành thì có ghi riêng.

## 2. Chạy ở máy local

Cần mở **hai cửa sổ terminal**: một cho backend, một cho frontend.

### 2.1. Database

App cần một PostgreSQL. Chọn **một** trong ba cách dưới đây.

#### Cách A — Cài PostgreSQL lên Windows (khuyên dùng, chạy được cả khi không có mạng)

1. Tải bộ cài tại https://www.postgresql.org/download/windows/ → **Download the installer** →
   chọn bản mới nhất cho Windows x86-64.
2. Chạy bộ cài, cứ bấm **Next** với các lựa chọn mặc định, chỉ lưu ý:
   - Đặt **mật khẩu cho tài khoản `postgres`** và ghi lại (chỉ dùng ở bước 3 bên dưới).
   - Giữ cổng **5432**.
   - Màn cuối bỏ chọn **Stack Builder** (không cần).
3. Mở menu Start, tìm **SQL Shell (psql)**. Nó hỏi Server, Database, Port, Username: bấm
   **Enter** 4 lần để giữ mặc định, rồi gõ mật khẩu ở bước 2 (khi gõ không hiện ký tự, cứ gõ rồi
   Enter). Thấy dấu nhắc `postgres=#` thì dán 3 dòng sau và Enter:

   ```sql
   create user tuvung with password 'tuvung';
   create database tuvung_dev owner tuvung;
   create database tuvung_test owner tuvung;
   ```

   Mỗi dòng phải trả `CREATE ROLE` / `CREATE DATABASE`. Gõ `\q` để thoát.

PostgreSQL tự chạy nền mỗi khi bật máy, không phải mở gì thêm. `DATABASE_URL` mặc định trong
`.env.example` đã khớp với cách này, không cần sửa.

#### Cách B — Dùng database trên mạng của Neon (không cài gì)

Hợp khi chỉ muốn xem app chạy, hoặc máy không cài được phần mềm. Cần có mạng mỗi lần chạy.

1. Đăng ký https://neon.tech, tạo project **riêng cho máy local** (VD `tuvung-dev`), **không dùng
   chung** với database thật sau này khi deploy.
2. Ở màn **Connect**, copy connection string (dạng
   `postgresql://...neon.tech/neondb?sslmode=require`).
3. Ở bước 2.2, dán chuỗi đó vào `DATABASE_URL` trong `tuvung-api/.env`.
4. Lệnh đổ dữ liệu mẫu tự từ chối database không nằm trên máy mình (để không lỡ tay đổ vào dữ
   liệu thật). Với project `tuvung-dev` này thì cho phép, trong PowerShell:

   ```powershell
   $env:SEED_ALLOW_REMOTE="toi-chac-chan"; npm run seed
   ```

5. Chạy test backend (tuỳ chọn): trên Neon tạo thêm database `tuvung_test` (**Databases → New
   Database**), lấy connection string của nó, rồi
   `$env:TEST_DATABASE_URL="<chuỗi đó>"; npm test`. Database này bị xoá sạch mỗi lần chạy test,
   nên tuyệt đối không trỏ vào `neondb` đang dùng.

#### Cách C — Docker

Nếu đã có Docker Desktop:

```bash
cd tuvung-api
docker compose up -d
```

Lệnh này tạo Postgres giống hệt cách A (cổng 5432, tài khoản `tuvung` / `tuvung`, hai database
`tuvung_dev` và `tuvung_test`).

### 2.2. Backend (cửa sổ 1)

```bash
cd tuvung-api
npm install
cp .env.example .env
```

Mở file `.env` vừa tạo và điền `JWT_ACCESS_SECRET`. Tạo giá trị bằng lệnh sau rồi dán vào:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Các giá trị còn lại trong `.env` đã đúng cho máy local. Sau đó:

```bash
npm run migrate     # tạo bảng (chạy lại bao nhiêu lần cũng an toàn)
npm run seed        # đổ dữ liệu mẫu — tuỳ chọn nhưng nên làm
npm run dev         # backend chạy ở http://localhost:3000
```

Kiểm tra: mở http://localhost:3000/health/db, phải thấy `"database":"ok"`.

### 2.3. Frontend (cửa sổ 2)

```bash
cd tuvung-react
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000, không cần sửa
npm run dev              # mở http://localhost:5173
```

### 2.4. Đăng nhập thử

Nếu đã chạy `npm run seed`, mọi tài khoản mẫu dùng chung mật khẩu **`MatKhau123!`**:

| Email               | Dùng để xem                                                     |
| ------------------- | --------------------------------------------------------------- |
| `hoc@tuvung.test`   | Người học có sẵn 60 từ, thẻ đến hạn, chuỗi ngày học             |
| `moi@tuvung.test`   | Tài khoản mới tinh: màn chào và bộ từ mẫu                       |
| `super@tuvung.test` | Super admin: tab Quản trị, quản lý tài khoản                    |
| `admin@tuvung.test` | Admin: quản lý nhóm học                                          |

Danh sách đầy đủ ở `tuvung-api/README.md`, mục "Dữ liệu mẫu". Lệnh seed chỉ chạy trên database ở
máy mình và chỉ đụng tới tài khoản `@tuvung.test`.

**Mở trên điện thoại cùng mạng Wi-Fi:** chạy `npm run dev -- --host` ở frontend, mở địa chỉ
`http://<IP-máy-tính>:5173` trên điện thoại. Khi đó phải thêm địa chỉ này vào `CORS_ORIGINS`
trong `tuvung-api/.env` (cách nhau bằng dấu phẩy), đổi `VITE_API_URL` trong `tuvung-react/.env`
thành `http://<IP-máy-tính>:3000`, rồi khởi động lại cả hai.

### 2.5. Chạy test (tuỳ chọn)

```bash
cd tuvung-api   && npm test     # cần database tuvung_test ở mục 2.1
cd tuvung-react && npm test
```

Test backend xoá sạch và dựng lại `tuvung_test` mỗi lần chạy, không đụng tới `tuvung_dev`. Lint và
định dạng: `npm run lint`, `npm run format:check` ở từng thư mục. Test đầu-cuối: xem `e2e/README.md`.

### 2.6. Build bản production ở máy

```bash
cd tuvung-react
npm run build      # ra thư mục dist/
npm run preview    # xem thử bản build ở http://localhost:4173
```

Muốn xem bản build gọi được backend thì thêm `http://localhost:4173` vào `CORS_ORIGINS` của backend.

## 3. Deploy lên internet

Cách đã chuẩn bị sẵn là **Render** (chạy backend + frontend) cộng **Neon** (database) và **Resend**
(gửi email quên mật khẩu). Gói miễn phí đủ dùng để bắt đầu. **Làm theo `DEPLOY.md`**, tóm tắt:

1. Đưa thư mục `tuvung/` lên một repo git riêng tư (GitHub, GitLab hoặc Bitbucket). Render chỉ
   deploy được từ repo git.
2. Tạo database trên Neon, vùng Singapore, **tắt connection pooling** (chuỗi kết nối không có
   chữ `-pooler`).
3. Lấy API key của Resend.
4. Render → **New → Blueprint** → chọn repo. Render đọc `render.yaml`, tạo `tuvung-api` và
   `tuvung-web`, rồi hỏi các biến: `DATABASE_URL`, `CORS_ORIGINS`, `APP_URL`, `RESEND_API_KEY`,
   `MAIL_FROM` (backend) và `VITE_API_URL` (frontend). `JWT_ACCESS_SECRET` được tự sinh.
5. Kiểm tra `https://<backend>/health/db`, rồi đăng ký một tài khoản trên frontend.

Những điều cần biết:

- **Migration tự chạy** mỗi lần backend khởi động (`npm run start:render`), gồm cả các migration
  mới nhất (tới `010_default_new_cards.sql`). Không cần chạy SQL bằng tay.
- **Không có khối `cron` thì vẫn deploy được.** `render.yaml` có dịch vụ `tuvung-reminders` (nhắc
  học), mà cron trên Render là dịch vụ trả phí. Chưa bật nhắc học thì xoá khối `type: cron` trước
  khi tạo Blueprint. Cách bật nhắc học (khoá VAPID) ở `DEPLOY.md`, mục "Bật nhắc học".
- **Nên gắn tên miền riêng** (`app.tenmien.com` + `api.tenmien.com`). Hai địa chỉ
  `*.onrender.com` khác nhau làm Safari trên iPhone chặn cookie đăng nhập. Xem `DEPLOY.md` Bước 7.
- **Bật sao lưu Neon ngay sau khi lên mạng.** Đây là việc duy nhất không làm lại được nếu quên.
  Xem `DEPLOY.md`, mục "Sao lưu database".
- **Cấp quyền super admin cho bạn:** đăng ký tài khoản trên app, rồi chạy trong SQL Editor của Neon:
  `update users set role = 'super_admin' where lower(email) = 'email-cua-ban@vidu.com';`
- **Không chạy `npm run seed` trên database thật.** Lệnh này tự từ chối khi `DATABASE_URL` không
  phải localhost.

**Deploy nơi khác:** frontend sau khi build chỉ là file tĩnh, host ở đâu cũng được (Vercel,
Netlify, Cloudflare Pages) với build command `npm run build`, thư mục `dist`, biến `VITE_API_URL`,
và quy tắc chuyển mọi đường dẫn về `/index.html`. Backend chạy được ở bất kỳ nơi nào có Node 20+
với lệnh `npm ci --omit=dev && npm run start:render` và các biến môi trường như trong
`tuvung-api/.env.example`.

## 4. Gặp lỗi thường gặp

| Hiện tượng                                          | Nguyên nhân thường gặp                                               |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| Backend báo thiếu biến khi khởi động                | Chưa tạo `.env` hoặc chưa điền `JWT_ACCESS_SECRET` (tối thiểu 32 ký tự) |
| `npm install` ở frontend in dòng `.git can't be found` | Bình thường: công cụ kiểm tra trước khi commit chỉ chạy khi có git. Cài vẫn thành công |
| `ECONNREFUSED 127.0.0.1:5432`                       | Postgres chưa chạy. Cách A: mở **Services** của Windows, bật dịch vụ `postgresql-x64-…`. Cách C: `docker compose up -d` |
| `password authentication failed for user "tuvung"`  | Chưa chạy 3 dòng SQL ở mục 2.1 cách A, hoặc gõ sai mật khẩu `tuvung` |
| Màn đăng nhập báo "Không kết nối được máy chủ"      | Backend chưa chạy, hoặc `VITE_API_URL` sai. Sửa `.env` xong phải khởi động lại `npm run dev` |
| Đăng nhập được nhưng gọi API bị chặn (lỗi CORS)     | Địa chỉ frontend chưa có trong `CORS_ORIGINS` của backend            |
| Trên Render: bị đăng xuất sau khi tải lại (Safari)  | FE và BE khác site. Gắn tên miền riêng, đặt `COOKIE_SAMESITE=lax`    |
| Lần mở đầu tiên trên Render chờ khoảng 1 phút       | Gói miễn phí "ngủ" sau 15 phút không dùng. Gói Starter thì hết        |
| Trang trắng sau khi deploy                          | Mở Console của trình duyệt. Thường là `VITE_API_URL` sai hoặc chặn CSP |
