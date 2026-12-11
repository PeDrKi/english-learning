# Mở rộng Từ Vựng khi tải tăng

Tài liệu này trả lời hai câu hỏi: app hiện chịu được đến đâu, và khi cần lớn hơn thì làm gì, theo
thứ tự nào. Nguyên tắc: **chỉ làm bước kế tiếp khi có số liệu cho thấy cần** — mỗi bước dưới đây
đều có "dấu hiệu nhận biết" đi kèm.

## Hiện trạng: những gì đã sẵn sàng

| Việc                                                                                             | Trạng thái                                        | Nằm ở đâu                                           |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------- | --------------------------------------------------- |
| Backend không giữ trạng thái trong bộ nhớ giữa các request (phiên = JWT + bảng `refresh_tokens`) | Sẵn sàng chạy nhiều instance                      | `src/app.js`                                        |
| Migration an toàn khi nhiều instance khởi động cùng lúc (advisory lock)                          | Sẵn sàng                                          | `src/db/migrate.js`                                 |
| Tắt êm khi deploy (chờ request đang chạy xong)                                                   | Sẵn sàng                                          | `src/server.js`                                     |
| Danh sách dài được phân trang kiểu con trỏ                                                       | `GET /words`, `GET /progress`, `GET /admin/users` | `src/lib/pagination.js`                             |
| Thống kê nhóm tính gộp trong database (1 dòng / thành viên)                                      | Sẵn sàng                                          | `GET /groups/:id/stats`                             |
| Hạn mức dữ liệu mỗi tài khoản + giới hạn request theo tài khoản                                  | Sẵn sàng                                          | `src/lib/quotas.js`, `src/middleware/rateLimits.js` |
| Mỗi request chỉ 1 truy vấn nạp quyền                                                             | Sẵn sàng                                          | `src/middleware/requireActiveUser.js`               |
| Nén phản hồi (gzip/brotli)                                                                       | Sẵn sàng                                          | `src/app.js`                                        |
| Log 1 dòng JSON mỗi request, có mã request và cờ `slow`                                          | Sẵn sàng                                          | `src/middleware/requestLog.js`                      |
| Dọn dữ liệu hết hạn định kỳ                                                                      | Sẵn sàng (tự chạy mỗi 24 giờ)                     | `src/jobs/cleanup.js`                               |
| Frontend là file tĩnh trên CDN                                                                   | Không cần mở rộng                                 | `render.yaml`                                       |

## Những giới hạn đã biết

| Giới hạn                                                             | Vì sao                                                                                                | Khi nào thành vấn đề                                                                                                                     | Cách gỡ                                                                                                                   |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Bộ đếm giới hạn request nằm trong bộ nhớ từng instance               | Mặc định của `express-rate-limit`                                                                     | Ngay khi chạy từ 2 instance: giới hạn thực tế bị nhân theo số instance                                                                   | Giai đoạn 2, bước 2                                                                                                       |
| Frontend tải TOÀN BỘ từ + tiến trình của người dùng khi mở app       | Lịch ôn (SRS) tính ở trình duyệt                                                                      | Người dùng có trên ~10.000 từ: lần tải đầu chậm, tốn bộ nhớ điện thoại                                                                   | Giai đoạn 4                                                                                                               |
| Bản sao offline ghi lại cả danh sách từ sau mỗi thay đổi             | Đơn giản, đủ dùng với vài nghìn từ                                                                    | Cùng ngưỡng trên                                                                                                                         | Giai đoạn 4                                                                                                               |
| `review_log` chỉ thêm, không xoá                                     | Giữ lịch sử học                                                                                       | Khoảng vài chục triệu dòng                                                                                                               | `REVIEW_LOG_RETENTION_DAYS`                                                                                               |
| Tìm tài khoản theo email (`/admin/users?q=`) quét cả bảng            | `ilike '%...%'` không dùng được index thường                                                          | Trên ~100.000 tài khoản                                                                                                                  | Giai đoạn 3                                                                                                               |
| Trang tổng quan (`GET /admin/overview`) đếm trực tiếp trên bảng thật | Đơn giản, luôn đúng; đã có index theo thời gian (migration 005) và nhớ kết quả 60 giây mỗi tiến trình | Đã đo với 50.000 tài khoản, 2 triệu từ, 6 triệu lượt ôn (PostgreSQL trên máy thử): khoảng 2 giây cho 30 ngày, 5 giây cho 90 ngày khi chưa có trong bộ nhớ đệm (không có index của migration 005 thì 6 giây cho 30 ngày). Phần tốn thời gian là đếm số người học KHÁC NHAU mỗi ngày, không phải tìm dòng — thêm index không giúp nữa. Chấp nhận được ở mức này; gấp 5–10 lần thì cần đổi cách làm | Tính sẵn theo ngày vào 1 bảng tổng hợp (job chạy mỗi đêm), trang tổng quan chỉ đọc bảng đó; hoặc trỏ sang bản sao chỉ-đọc |
| Email gửi thẳng trong tiến trình web, không thử lại                  | Chỉ có email đặt lại mật khẩu                                                                         | Khi thêm nhiều loại email, hoặc nhà cung cấp hay lỗi                                                                                     | Hàng đợi + worker riêng                                                                                                   |

## Đo trước khi làm

Mỗi request ghi 1 dòng JSON vào log (tắt bằng `REQUEST_LOG=false`):

```json
{
  "t": "2026-10-02T04:50:00.000Z",
  "id": "…",
  "method": "GET",
  "route": "/words/",
  "status": 200,
  "ms": 42,
  "user": "…"
}
```

- `route` là mẫu đường dẫn nên gom nhóm được; không có query string, body hay token.
- `slow: true` xuất hiện khi request vượt `SLOW_REQUEST_MS` (mặc định 1000).
- `id` cũng nằm trong header `X-Request-Id` của phản hồi: người dùng báo lỗi kèm mã này là tra
  được đúng dòng log.

Lưu log ra file rồi xem endpoint nào chậm nhất (cần `jq`):

```bash
grep '^{' api.log | jq -s 'group_by(.route) | map({route: .[0].route, n: length, p95: (map(.ms) | sort | .[(length * 0.95 | floor)])}) | sort_by(-.p95)'
```

Ngoài log, theo dõi 3 con số ở trang quản lý của nơi host: CPU và RAM của backend, số kết nối
đang mở của database.

## Lộ trình theo giai đoạn

### Giai đoạn 1 — có người dùng thật (vài trăm người)

**Dấu hiệu:** người dùng phàn nàn lần mở app đầu tiên mất 30–60 giây.

Nguyên nhân là gói miễn phí: backend "ngủ" sau 15 phút không có truy cập, database Neon cũng tự
ngủ. Không phải vấn đề code.

1. Chuyển backend lên gói trả phí thấp nhất của Render (không ngủ): sửa `plan: free` thành
   `plan: starter` trong `render.yaml`.
2. Gắn tên miền riêng cho cả FE và BE (xem `DEPLOY.md`) để cookie phiên ổn định trên Safari.
3. Bật xác minh tên miền gửi email trên Resend.

### Giai đoạn 2 — một instance không đủ (vài nghìn người dùng cùng lúc)

**Dấu hiệu:** CPU backend thường xuyên trên 70%, hoặc log có nhiều dòng `slow` ở các endpoint vốn
nhanh (`/settings`, `/decks`). Đăng nhập là thao tác nặng CPU nhất (bcrypt): mỗi lần tốn khoảng
50–100 ms CPU.

Trước hết thử **tăng cỡ máy** (đổi gói): không phải sửa gì. Khi cần **nhiều instance** (để chịu
tải cao hơn hoặc để một máy hỏng không làm sập dịch vụ), làm đủ 3 bước:

**Bước 1 — Kết nối database qua pooler.** Mỗi instance mở tối đa `DB_POOL_MAX` kết nối (mặc định
10). Nhiều instance nối thẳng sẽ vượt giới hạn kết nối của Postgres.

- `DATABASE_URL` = chuỗi kết nối **qua pooler** (Neon: chuỗi có `-pooler` trong tên máy chủ).
- `DATABASE_URL_DIRECT` = chuỗi kết nối **trực tiếp**. Chỉ migration dùng, vì khoá migration
  (advisory lock) không hoạt động qua pooler.
- Giữ `số instance × DB_POOL_MAX` nhỏ hơn giới hạn của pooler.

Code ứng dụng không dùng tính năng nào phụ thuộc phiên kết nối (không `LISTEN`, không prepared
statement đặt tên, không `SET`), nên chạy được với pooler ở chế độ transaction.

**Bước 2 — Kho đếm giới hạn request dùng chung.** `createApp` nhận tham số `rateLimitStore`: hàm
`(prefix) => store` trả về một store của `express-rate-limit`. Với Redis (Render Key Value):

```js
// src/server.js — cần: npm install redis rate-limit-redis
import { createClient } from "redis";
import { RedisStore } from "rate-limit-redis";

const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();
const rateLimitStore = (prefix) =>
  new RedisStore({ prefix, sendCommand: (...args) => redis.sendCommand(args) });

const app = createApp({
  config,
  pool,
  mailer: createMailer(config.mail),
  rateLimitStore,
});
```

Phần nối vào (`rateLimitStore` được dùng cho cả 4 bộ giới hạn, mỗi bộ một tiền tố) đã có test.
Đoạn Redis ở trên **chưa được chạy thử** trong dự án này — cần thử trên môi trường thật trước khi
tin dùng.

**Bước 3 — Tăng số instance** trong `render.yaml` (`numInstances: 2`) hoặc bật autoscaling. Không
cần sửa gì thêm: migration có khoá, việc dọn dẹp định kỳ chạy trùng nhau cũng vô hại.

### Giai đoạn 3 — database là điểm nghẽn

**Dấu hiệu:** CPU backend thấp nhưng request vẫn chậm; trang quản lý database báo CPU cao hoặc có
truy vấn chạy lâu.

1. Tìm truy vấn chậm bằng `pg_stat_statements` (Neon bật sẵn) rồi `explain analyze` truy vấn đó.
   Các truy vấn chính đều đã có index — xem `migrations/001_init.sql` và `002_…sql`.
2. Tăng cỡ máy database trước khi nghĩ tới việc khác.
3. Đặt `REVIEW_LOG_RETENTION_DAYS=400` nếu `review_log` chiếm phần lớn dung lượng. App chỉ đọc 90
   ngày gần nhất. Đây là xoá dữ liệu người dùng — cân nhắc trước khi bật.
4. Tìm tài khoản theo email chậm: thêm migration
   `create extension pg_trgm; create index … on users using gin (email gin_trgm_ops);`
5. Bản sao chỉ đọc (read replica) cho các truy vấn danh sách — cần tách pool đọc/ghi trong
   `src/db/pool.js`. Chỉ làm khi các bước trên không đủ.

### Giai đoạn 4 — dữ liệu của MỘT người dùng quá lớn

**Dấu hiệu:** người dùng có hàng chục nghìn từ phàn nàn app mở chậm, trong khi máy chủ vẫn nhàn.

Đây là thay đổi thiết kế, không phải cấu hình. Hạn mức `QUOTA_WORDS` (mặc định 20.000) đang chặn
trường hợp xấu nhất. Hướng đi:

1. **Đồng bộ phần thay đổi**: thêm cột `updated_at` cho `words` và `word_progress`, endpoint nhận
   `?since=`, frontend chỉ tải phần đổi kể từ lần trước và ghép vào bản sao trên máy.
2. **Bản sao offline theo từng dòng**: lưu mỗi từ một bản ghi IndexedDB thay vì một khối lớn.
3. **Hàng đợi ôn tập tính ở máy chủ**: máy chủ trả sẵn các thẻ đến hạn của phiên kế tiếp, frontend
   không cần giữ toàn bộ từ trong bộ nhớ.

## Những việc KHÔNG nên làm sớm

- **Tách microservice.** Backend là một khối có ranh giới module rõ (`src/modules/*`, mỗi module
  có schemas / service / routes). Tách ra chỉ thêm độ trễ mạng và việc vận hành.
- **Thêm lớp cache (Redis) cho dữ liệu.** Dữ liệu ở đây là của từng người dùng, đổi liên tục khi
  học, ít khi dùng chung — cache gần như không trúng mà lại thêm nguy cơ lệch dữ liệu.
- **Đổi sang GraphQL / WebSocket.** Không có nhu cầu thời gian thực.

## Giữ cho việc mở rộng luôn dễ

Khi thêm tính năng mới, giữ 5 quy ước sau thì các giai đoạn trên vẫn đúng:

1. Không lưu gì trong biến của process mà request khác cần đọc lại.
2. Endpoint trả danh sách có thể dài phải phân trang (dùng `src/lib/pagination.js`).
3. Bảng mới của người dùng cần có hạn mức (`src/lib/quotas.js`) và index theo `user_id`.
4. Việc tính gộp trên nhiều dòng làm trong SQL, không tải về rồi tính ở JS hay ở trình duyệt.
5. Đổi hình dạng phản hồi của API thì thêm endpoint/field mới, giữ cái cũ một thời gian: bản
   frontend cũ còn nằm trong cache PWA của người dùng (ví dụ `GET /groups/:id/progress` được giữ
   lại sau khi có `/stats`).
