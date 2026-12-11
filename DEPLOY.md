# Đưa Từ Vựng lên internet

> Khi đã chạy ổn và cần chịu tải lớn hơn (gói trả phí, nhiều instance, tối ưu database), xem `SCALING.md`.

Repo này gồm 2 dự án: `tuvung-api` (backend) và `tuvung-react` (frontend), cùng file
`render.yaml` để Render dựng cả hai trong một lần.

| Thành phần | Nơi chạy                           | Chi phí                                       |
| ---------- | ---------------------------------- | --------------------------------------------- |
| Frontend   | Render Static Site (CDN)           | Miễn phí                                      |
| Backend    | Render Web Service, vùng Singapore | Miễn phí (hoặc 7 USD/tháng để không bị "ngủ") |
| Database   | Neon Postgres, vùng AWS Singapore  | Miễn phí                                      |
| Gửi email  | Resend                             | Miễn phí (100 email/ngày)                     |

Làm lần lượt các bước dưới đây. Tổng thời gian khoảng 30–45 phút.

## Cách A — Không cần GitHub (Fly.io + Cloudflare Pages)

Code được tải thẳng từ máy bạn lên, không qua kho Git nào.

| Thành phần | Nơi chạy                          | Chi phí                                                        |
| ---------- | --------------------------------- | -------------------------------------------------------------- |
| Frontend   | Cloudflare Pages (CDN)            | Miễn phí                                                       |
| Backend    | Fly.io, vùng Singapore            | Cần thẻ thanh toán; máy tự tắt khi không ai dùng nên gần như 0 |
| Database   | Neon Postgres, vùng AWS Singapore | Miễn phí                                                       |

**Lần đầu:** chạy `deploy\lan-dau.bat` (bấm đúp). Script hỏi từng bước và tự làm phần còn lại:

1. Cài `flyctl` nếu chưa có, mở trình duyệt để bạn đăng nhập/đăng ký Fly.io.
2. Hỏi tên app backend (phải là tên chưa ai dùng trên Fly) → địa chỉ backend `https://<tên>.fly.dev`.
3. Hỏi chuỗi kết nối Neon. Tạo project Neon ở vùng **AWS Asia Pacific (Singapore)**, ở nút
   **Connect** tắt **Connection pooling** rồi copy (chuỗi không được có chữ `-pooler`, xem lý do ở
   Bước 2 bên dưới).
4. Mở trình duyệt để bạn đăng nhập Cloudflare, tạo project Pages → địa chỉ frontend
   `https://<tên>.pages.dev`.
5. Lưu các biến bí mật lên Fly (chuỗi Neon, khoá JWT tự sinh ngẫu nhiên, địa chỉ frontend). Bí
   mật không nằm trong code hay file nào trên máy.
6. Deploy backend (migration chạy trước; lỗi thì Fly giữ bản cũ), build và deploy frontend, rồi tự
   kiểm tra `/health/db` và trang chủ.

**Các lần sau:** sửa code xong thì chạy `deploy\cap-nhat.bat`. Địa chỉ đã lưu trong
`deploy\cau-hinh.json`.

Lưu ý:

- **Lần mở đầu tiên sau một lúc không ai dùng** chậm 1–3 giây vì máy backend tự bật lại. Muốn luôn
  sẵn sàng: sửa `min_machines_running = 1` trong `tuvung-api/fly.toml` (tốn vài USD/tháng).
- **Email (quên mật khẩu, xác nhận đăng ký)** chưa gửi thật cho tới khi cấu hình. Dễ nhất: gửi qua
  Gmail bằng `deploy\bat-email.bat` (mục "Xác nhận email khi đăng ký"). Có tên miền riêng thì dùng
  Resend: tạo key ở Bước 3 rồi chạy trong `tuvung-api`:
  `fly secrets set MAIL_DRIVER=resend RESEND_API_KEY=re_... "MAIL_FROM=Từ Vựng <no-reply@tenmien.com>"`.
- **Safari (iPhone/Mac)** có thể đăng xuất người dùng khi tải lại trang, vì frontend `*.pages.dev`
  và backend `*.fly.dev` là hai site khác nhau. Cách xử lý giống Bước 7: gắn tên miền riêng
  (`app.tenmien.com` trên Pages, `api.tenmien.com` bằng `fly certs add`), rồi đổi
  `COOKIE_SAMESITE` trong `fly.toml` thành `lax`.
- Xem log backend: `fly logs` (trong thư mục `tuvung-api`). Sao lưu database: như mục "Sao lưu
  database" bên dưới, chỉ khác là đổi `DATABASE_URL` bằng `fly secrets set` thay vì trên Render.
- Bật quyền super admin: như Bước 6.
- **Xác nhận email khi đăng ký (gửi email thật qua Gmail):** tạo mật khẩu ứng dụng Gmail theo mục
  "Xác nhận email khi đăng ký" bên dưới, rồi chạy `deploy\bat-email.bat`.
- **Tách quyền database (nên làm 1 lần):** chạy `deploy\tach-quyen-db.bat`, dán chuỗi kết nối của
  `neondb_owner`. Script tạo tài khoản `tuvung_app` chỉ đọc/ghi dữ liệu (không tạo/xoá bảng được)
  cho app chạy hằng ngày; tài khoản chủ chỉ còn dùng cho migration lúc deploy (`DATABASE_URL_DIRECT`).
  Chạy lại script = đổi mật khẩu tài khoản app.

## Cách C — Render miễn phí, code qua repo private (đang dùng)

Dùng khi gói dùng thử Fly.io hết hạn. Chạy `deploy\chuyen-render.bat` một lần, script hỏi lần lượt:

1. **Repo private trên GitHub** (tạo ở https://github.com/new, không thêm README). Script chép
   `tuvung-api` (bỏ `node_modules`, `.env`) sang `%LOCALAPPDATA%\TuVung\render-repo` rồi đẩy lên
   từ đó: thư mục WProject không bị `git init`. Lần đầu Git mở trình duyệt để đăng nhập GitHub.
2. **Chuỗi kết nối `neondb_owner`** của Neon (tắt Connection pooling). Script đặt mật khẩu mới
   cho tài khoản `tuvung_app` và dùng nó cho app; tài khoản chủ chỉ dùng cho migration.
3. **Brevo** (gửi email, miễn phí 300 thư/ngày): gói free của Render chặn SMTP nên không gửi
   thẳng qua Gmail được. Xác minh Gmail của bạn làm người gửi, tạo API key; script gửi thử 1 thư.
   Nếu Brevo báo IP lạ: tắt chặn ở https://app.brevo.com/security/authorised_ips.
4. **API key Render** (Account Settings → API Keys), sau khi cho Render quyền đọc repo. Khoá được
   lưu trong `deploy\cau-hinh.json` dạng mã hoá theo tài khoản Windows của bạn.

Script tạo service `tuvung-api` (gói free, Singapore), chờ deploy xong, rồi build lại frontend
trỏ sang địa chỉ `*.onrender.com` mới. Về sau chỉ cần `deploy\cap-nhat.bat`: đẩy code lên repo,
Render tự build. Lưu ý gói free: sau 15 phút không ai dùng server "ngủ", lần mở kế tiếp chờ
khoảng 30–60 giây. `bat-email.bat` và `tach-quyen-db.bat` chỉ dành cho Fly.io.

## Cách B — Qua GitHub + Render

## Bước 1 — Đưa code lên GitHub

Tạo một repo mới (có thể để private) và đẩy toàn bộ thư mục này lên. Thư mục gốc của repo phải
chứa `render.yaml`, `tuvung-api/` và `tuvung-react/`.

```bash
git init && git add . && git commit -m "Từ Vựng: FE + BE"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/tuvung.git
git push -u origin main
```

File `.env` đã được `.gitignore` loại ra. Không bao giờ commit mật khẩu hay API key.

## Bước 2 — Tạo database trên Neon

1. Đăng ký tại https://neon.tech và tạo project mới. Chọn vùng **AWS Asia Pacific (Singapore)**,
   gần server Render nhất.
2. Ở màn **Connect**, **tắt tuỳ chọn "Connection pooling"**, rồi copy connection string. Chuỗi
   đúng có dạng `postgresql://...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`,
   **không** có chữ `-pooler`.

   Cần kết nối trực tiếp vì bước migration dùng khoá (advisory lock) theo phiên kết nối, mà
   khoá này không hoạt động qua connection pooler.

Bảng sẽ được tạo tự động ở lần khởi động đầu tiên của backend. Bạn không cần chạy SQL nào.

## Bước 3 — Lấy API key gửi email (Resend)

1. Đăng ký tại https://resend.com, vào **API Keys** và tạo một key (bắt đầu bằng `re_`).
2. Về địa chỉ gửi (`MAIL_FROM`):
   - **Chưa có tên miền:** dùng `Từ Vựng <onboarding@resend.dev>`. Ở chế độ này Resend **chỉ gửi
     tới email của chính tài khoản Resend**, nên tính năng quên mật khẩu chỉ thử được với email
     của bạn.
   - **Có tên miền:** vào **Domains**, thêm tên miền và khai báo các bản ghi DNS Resend đưa ra.
     Khi đã xác minh xong, dùng `Từ Vựng <no-reply@tenmien.com>` để gửi được tới mọi người.

## Bước 4 — Tạo dịch vụ trên Render

1. Đăng ký tại https://render.com và kết nối tài khoản GitHub.
2. Chọn **New → Blueprint**, chọn repo vừa tạo. Render đọc `render.yaml` và hiện 2 dịch vụ:
   `tuvung-api` và `tuvung-web`.
3. Render hỏi các biến bí mật. Điền như sau:

   | Biến             | Dịch vụ    | Giá trị                           |
   | ---------------- | ---------- | --------------------------------- |
   | `DATABASE_URL`   | tuvung-api | Connection string Neon ở Bước 2   |
   | `CORS_ORIGINS`   | tuvung-api | `https://tuvung-web.onrender.com` |
   | `APP_URL`        | tuvung-api | `https://tuvung-web.onrender.com` |
   | `RESEND_API_KEY` | tuvung-api | Key ở Bước 3                      |
   | `MAIL_FROM`      | tuvung-api | Địa chỉ gửi ở Bước 3              |
   | `VITE_API_URL`   | tuvung-web | `https://tuvung-api.onrender.com` |

   `JWT_ACCESS_SECRET` được Render tự sinh ngẫu nhiên, không cần điền.

4. Bấm **Apply** và chờ cả hai dịch vụ deploy xong (vài phút).

**Kiểm tra lại địa chỉ thật:** nếu tên `tuvung-api` hoặc `tuvung-web` đã có người dùng, Render
sẽ thêm hậu tố (ví dụ `tuvung-web-x7k2.onrender.com`). Mở từng dịch vụ để xem URL thật. Nếu khác
với bảng trên:

- sửa `CORS_ORIGINS` và `APP_URL` của **tuvung-api**, rồi lưu (Render tự khởi động lại);
- sửa `VITE_API_URL` của **tuvung-web**, rồi bấm **Manual Deploy**. FE đọc biến này lúc build,
  nên phải build lại mới có hiệu lực.

## Bước 5 — Kiểm tra

1. Mở `https://<url-backend>/health`: phải thấy `{"status":"ok"}`.
2. Mở `https://<url-backend>/health/db`: phải thấy `"database":"ok"`. Nếu không, kiểm tra lại
   `DATABASE_URL`.
3. Mở URL frontend, bấm **Đăng ký**, tạo tài khoản, thêm vài từ, rồi tải lại trang: vẫn phải đang
   đăng nhập.
4. Thử **Quên mật khẩu** với email của chính bạn và kiểm tra hộp thư (kể cả mục spam).

Nếu có lỗi, xem tab **Logs** của `tuvung-api` trên Render. Lỗi cấu hình được báo rõ ngay lúc
khởi động (ví dụ thiếu biến nào).

## Bước 6 — Bật quyền super admin cho bạn (tuỳ chọn)

Vào Neon, mở **SQL Editor** và chạy (sau khi đã đăng ký tài khoản trên app):

```sql
update users set role = 'super_admin' where lower(email) = 'email-cua-ban@vidu.com';
```

## Bước 7 — Gắn tên miền riêng (nên làm)

Khi FE và BE nằm ở hai địa chỉ `*.onrender.com` khác nhau, trình duyệt coi đó là **hai site
khác nhau**. Cookie giữ phiên đăng nhập khi đó là cookie "bên thứ ba", và **Safari (iPhone, Mac)
chặn loại cookie này**: người dùng Safari sẽ bị đăng xuất mỗi lần tải lại trang, hoặc sau 15
phút. Chrome hiện vẫn cho phép.

Gắn tên miền riêng cho cả hai sẽ giải quyết triệt để:

1. Mua một tên miền (ví dụ `tenmien.com`).
2. Trên Render:
   - `tuvung-web` → **Settings → Custom Domains** → thêm `app.tenmien.com`;
   - `tuvung-api` → thêm `api.tenmien.com`.

   Khai báo bản ghi CNAME ở nhà cung cấp tên miền theo hướng dẫn Render hiện ra. Chứng chỉ
   HTTPS được cấp tự động.

3. Cập nhật biến môi trường:
   - **tuvung-api:** `CORS_ORIGINS` và `APP_URL` = `https://app.tenmien.com`.
   - **tuvung-api:** `COOKIE_SAMESITE` = `lax`. Sửa trong `render.yaml` rồi commit, vì biến này
     được khai báo sẵn giá trị trong file.
   - **tuvung-web:** `VITE_API_URL` = `https://api.tenmien.com`, rồi **Manual Deploy**.
4. Tên miền này cũng dùng luôn để xác minh trên Resend (Bước 3).

## Xác nhận email khi đăng ký — tuỳ chọn

Người đăng ký bằng email + mật khẩu nhận một email "Xác nhận email đăng ký" có link; bấm link mới
dùng được tài khoản (bấm là vào app luôn). Chặn được việc đăng ký bằng email của người khác, và gửi
được email "Quên mật khẩu" thật. Tài khoản đã có từ trước được coi như đã xác nhận. Miễn phí, gửi bằng chính Gmail của bạn (giới hạn khoảng 500 email/ngày).

1. Nên dùng một Gmail riêng cho app (VD `tuvung.app@gmail.com`): người nhận sẽ thấy địa chỉ này.
2. Vào https://myaccount.google.com/security bằng Gmail đó → bật **Xác minh 2 bước** (2-Step
   Verification). Google chỉ cho tạo mật khẩu ứng dụng khi đã bật.
3. Vào https://myaccount.google.com/apppasswords → đặt tên (VD `Tu Vung`) → **Create**. Google hiện
   một mật khẩu 16 chữ cái: đó là mật khẩu ứng dụng, chỉ dùng để app gửi email (không đăng nhập Gmail
   được). Đừng gửi nó cho ai, kể cả dán vào chat.
4. Cách A: chạy `deploy\bat-email.bat`, nhập địa chỉ Gmail và mật khẩu ứng dụng (gõ không hiện ra).
   Script gửi thử 1 email tới chính Gmail đó, lưu cấu hình vào kho bí mật của Fly (`MAIL_DRIVER=smtp`,
   `SMTP_URL`, `MAIL_FROM`, `EMAIL_VERIFICATION=required`), rồi deploy lại frontend và backend.
   Cách B (Render gói miễn phí chặn cổng SMTP): dùng Resend như Bước 3, rồi đặt thêm
   `EMAIL_VERIFICATION=required` cho tuvung-api.
5. Thử: đăng ký bằng một email khác → nhận email (xem cả mục Spam) → bấm link → vào app.

Tắt lại: `fly secrets set EMAIL_VERIFICATION=off` trong thư mục `tuvung-api` (email "Quên mật khẩu"
vẫn gửi thật). Đổi Gmail hoặc mật khẩu ứng dụng: chạy lại `deploy\bat-email.bat`. Thu hồi: xoá mật
khẩu ứng dụng ở trang apppasswords (app sẽ không gửi được email nữa).

## Bật nhắc học (thông báo đẩy) — tuỳ chọn

Lịch ôn chỉ có tác dụng nếu người học quay lại đúng ngày, nên đây là tính năng đáng bật. Thiếu
cấu hình thì app vẫn chạy bình thường, chỉ là phần "Nhắc học hằng ngày" không hiện ra.

1. **Tạo cặp khoá VAPID** (một lần duy nhất, trên máy mình):

   ```bash
   cd tuvung-api
   node -e "console.log(require('web-push').generateVAPIDKeys())"
   ```

   Giữ `privateKey` như một mật khẩu. **Đừng đổi khoá sau khi đã có người bật nhắc** — mọi đăng ký
   cũ sẽ chết và họ phải tự vào bật lại.

2. **Đặt biến môi trường cho `tuvung-api`** (Render → Environment): `VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY`, và `VAPID_SUBJECT` (VD `mailto:ban@tenmien.com` — địa chỉ để dịch vụ push
   của trình duyệt liên hệ khi có sự cố).

3. **Bật dịch vụ cron `tuvung-reminders`** (đã khai trong `render.yaml`): chạy đầu mỗi giờ, đặt
   cùng 3 biến VAPID + `DATABASE_URL`. Lưu ý **cron là dịch vụ trả phí** trên Render. Chưa muốn
   trả tiền thì bỏ khối `type: cron` trong `render.yaml` và chạy `npm run reminders` theo giờ từ
   bất kỳ máy nào có `DATABASE_URL` và khoá VAPID.

4. **Kiểm tra trên máy tính** (nhanh nhất, không phải đợi tới giờ): mở app → ⚙️ → "Nhắc học hằng
   ngày" → chọn giờ → "Bật trên máy này" → bấm **"Gửi thử"**. Thấy thông báo hiện ra là cả chuỗi
   (máy chủ → dịch vụ push → trình duyệt) đang chạy.

   Không thấy gì thì xét theo thứ tự: báo lỗi ngay trong app (đăng ký chết — tắt rồi bật lại) →
   Windows Focus Assist / macOS Không làm phiền → cài đặt thông báo của trình duyệt cho trang này
   → trình duyệt có được phép chạy nền không.

   Muốn kiểm luôn việc nhắc thật (cron) thì chạy tay một lần:

   ```bash
   cd tuvung-api && npm run reminders
   # [reminders] {"users":1,"sent":1,"failed":0,"removed":0,"skippedNothingDue":0}
   ```

   `users: 0` không phải là lỗi — nghĩa là chưa tới giờ ai chọn, hoặc họ đã học hôm nay, hoặc
   không còn thẻ đến hạn.

**App chỉ nhắc khi hôm đó người học CHƯA học và CÒN thẻ đến hạn** — nhắc người đã học xong, hoặc
nhắc khi không có gì để ôn, là cách nhanh nhất khiến họ tắt thông báo vĩnh viễn.

Giới hạn theo thiết bị: Android/Chrome và máy tính nhận được bình thường; **iPhone chỉ nhận khi app
đã được cài vào màn hình chính** (Chia sẻ → Thêm vào MH chính, cần iOS 16.4 trở lên).

Trên máy tính, **trình duyệt phải đang chạy** (kể cả chỉ chạy nền) mới nhận được thông báo — đây là
giới hạn của Web Push, không có cách nào vòng qua. Chrome/Edge trên Windows thường vẫn chạy nền sau
khi đóng cửa sổ; nếu người dùng tắt tuỳ chọn đó thì lời nhắc tới khi họ mở lại trình duyệt.

Mỗi thiết bị **đăng ký** riêng (bật trên điện thoại không tự bật trên máy tính), nhưng công tắc
bật/tắt là của **tài khoản**: tắt ở một máy là tắt nhắc trên mọi máy.

## Sao lưu database — việc quan trọng nhất sau khi lên internet

Toàn bộ từ vựng, tiến độ ôn và lịch sử học của mọi người nằm trong **một** database. Mất nó là
mất hết, và không có cách nào dựng lại từ code. Mọi thứ khác trong tài liệu này đều có thể làm
lại; việc này thì không.

### Bật sao lưu tự động (làm một lần)

Neon có hai cơ chế, nên bật cả hai:

1. **Point-in-time restore** — Neon tự lưu lịch sử thay đổi, cho phép khôi phục về _bất kỳ thời
   điểm_ trong khoảng lưu giữ. Mở project → **Settings → Backup & restore** (một số phiên bản ghi
   là _History retention_) và đặt khoảng lưu giữ **lớn nhất mà gói đang dùng cho phép** (gói miễn
   phí thường là 24 giờ, gói trả tiền tới 7–30 ngày). Đây là thứ cứu bạn khi xoá nhầm dữ liệu và
   phát hiện ra sau vài giờ.
2. **Bản sao tải về, để ở chỗ khác** — point-in-time restore vẫn nằm trong Neon. Nếu mất cả tài
   khoản Neon thì mất luôn bản lưu. Mỗi tuần (hoặc trước mỗi lần chạy migration mới) chạy một lần
   trên máy mình:

   ```bash
   # Cần cài PostgreSQL client (có lệnh pg_dump). DATABASE_URL = chuỗi kết nối Neon ở Bước 2.
   pg_dump "$DATABASE_URL" --format=custom --no-owner --file="tuvung-$(date +%F).dump"
   ```

   File `.dump` này tự chứa đủ mọi thứ (schema + dữ liệu). Giữ ít nhất 4 bản gần nhất, ở nơi
   không phải máy đang dùng hằng ngày (ổ ngoài hoặc một dịch vụ lưu trữ khác Neon).

### Cách phục hồi

Lỗi ở dữ liệu (xoá nhầm, migration sai) — dùng Neon:

1. Neon → **Branches** → **Restore**, chọn nhánh `main` và mốc thời gian **trước** lúc xảy ra sự
   cố. Neon tạo nhánh mới từ mốc đó, không ghi đè nhánh đang chạy.
2. Kiểm tra dữ liệu trong nhánh mới (Neon cho mở SQL Editor ngay trên nhánh đó).
3. Đúng rồi thì đổi `DATABASE_URL` của `tuvung-api` trên Render sang connection string của nhánh
   mới (vẫn **không** có `-pooler`), rồi **Manual Deploy**.

Mất cả project Neon — dùng file `.dump`:

```bash
# 1. Tạo project/database Neon mới (Bước 2), lấy connection string mới.
# 2. Nạp lại. --clean --if-exists để chạy được cả khi database mới đã có bảng.
pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL_MOI" tuvung-2026-10-03.dump
# 3. Đổi DATABASE_URL của tuvung-api trên Render sang chuỗi mới rồi Manual Deploy.
```

### Thử phục hồi, đừng chỉ tin là nó chạy

Một bản lưu chưa từng được nạp lại thì chưa phải bản lưu. Mỗi vài tháng, nạp file `.dump` gần nhất
vào một database **trống** (Neon cho tạo nhánh mới miễn phí, hoặc dùng PostgreSQL trên máy mình) và
kiểm hai con số:

```sql
select count(*) from users;
select count(*) from words;
```

Khớp với hệ thống thật là xong. Không khớp thì sửa cách sao lưu **ngay**, lúc chưa cần tới nó.

### Theo dõi lỗi

Hiện backend chỉ ghi log ra stdout — Render giữ log vài ngày và không ai được báo khi có lỗi, nên
một lỗi chỉ xảy ra với vài người có thể âm thầm tồn tại rất lâu. Hai mức, chọn theo nhu cầu:

- **Rẻ và nhanh:** Render → dịch vụ `tuvung-api` → **Alerts**, bật thông báo email khi deploy
  thất bại hoặc dịch vụ khởi động lại. Không thấy được lỗi bên trong request, nhưng bắt được việc
  "app sập mà không ai biết".
- **Đầy đủ:** gắn một dịch vụ theo dõi lỗi (Sentry, GlitchTip…). Chỗ gắn đã có sẵn: middleware xử
  lý lỗi tập trung ở `tuvung-api/src/middleware/errorHandler.js` (gắn ở cuối `src/app.js`) — mọi
  lỗi chưa xử lý đều đi qua đó, nên chỉ cần thêm
  một lần gọi báo lỗi ở đấy, không phải rải khắp code. Việc này **chưa làm** vì cần tài khoản dịch
  vụ ngoài và một biến môi trường (DSN).

## Giới hạn của gói miễn phí

- **Backend "ngủ" sau 15 phút không có truy cập.** Lần mở app đầu tiên sau đó phải chờ khoảng 1
  phút để server thức dậy. Muốn hết hẳn: nâng `tuvung-api` lên gói **Starter (7 USD/tháng)** bằng
  cách đổi `plan: free` thành `plan: starter` trong `render.yaml`.
- **Render:** 750 giờ chạy miễn phí mỗi tháng cho cả workspace, đủ cho một dịch vụ chạy liên tục.
- **Neon:** 0,5 GB dữ liệu, dư sức cho hàng trăm nghìn từ vựng. Database tự ngủ khi rảnh và thức
  dậy trong khoảng một giây.
- **Resend:** 100 email/ngày, 3.000 email/tháng.

## Cập nhật app sau này

Mỗi lần `git push` lên nhánh `main`, Render tự build và deploy lại dịch vụ tương ứng. Thay đổi
schema database thì thêm file mới trong `tuvung-api/migrations/` (ví dụ `002_...sql`, không sửa
file cũ). Migration tự chạy ở lần khởi động kế tiếp.
