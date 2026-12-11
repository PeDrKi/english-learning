# Kiến trúc — Từ Vựng

Tài liệu này mô tả kiến trúc kỹ thuật của app cho người đọc code sau này (kể cả chính bạn vài
tháng nữa). Không mô tả tính năng — xem `README.md` cho danh sách tính năng.

## Tổng quan 3 lớp

App gồm 2 dự án: SPA React này (frontend) và **tuvung-api** (backend Express tự viết).

| Lớp      | Công nghệ                   | Vai trò                                                                              |
| -------- | --------------------------- | ------------------------------------------------------------------------------------ |
| Frontend | React 19 + Vite             | Giao diện, state, gọi BE qua lớp `src/api/`                                          |
| Backend  | tuvung-api (Node + Express) | Xác thực (JWT + refresh token), kiểm tra dữ liệu, **toàn bộ phân quyền**, logic nhóm |
| Database | PostgreSQL                  | Lưu trữ; ràng buộc khoá ngoại, trigger tạo tiến trình học (`handle_new_word`)        |

**Backend là tầng thực thi quyền duy nhất.** Mọi luật "ai được xem/sửa gì" nằm ở
`tuvung-api/src/modules/access/permissions.js` (có test cho từng luật). Các hàm kiểm tra quyền
ở phía client (`src/lib/permissions.js`) chỉ là gợi ý để ẩn/hiện nút cho gọn giao diện — nếu
có sai sót, hậu quả tối đa là nút hiện sai chỗ, BE vẫn từ chối đúng thao tác không được phép.

## Luồng dữ liệu

```mermaid
graph LR
  C["Component<br/>(StudyPanel, GroupsPanel...)"] --> X["Context<br/>(DataContext, GroupsContext...)"]
  X -->|"gọi hàm thuần túy"| A["src/api/*.js<br/>(decksApi, wordsApi,<br/>groupsApi, authApi...)"]
  A --> K["apiClient.js<br/>(access token, tự refresh)"]
  K -->|"fetch + JSON"| B["tuvung-api<br/>(Express)"]
  B --> DB[("PostgreSQL")]
```

Quy tắc phân lớp:

(Thêm 2 quy ước từ khi app lớn lên: **màn tự chứa** — `AccountModal`, `AdminPanel` — gọi thẳng
`src/api/` và giữ state cục bộ, vì dữ liệu của chúng không màn nào khác dùng nên không cần
Context; và **hook phức tạp tách khỏi Context** — `hooks/useOutbox.js` giữ toàn bộ phần đồng bộ
khi mất mạng, `DataContext` chỉ quyết định khi nào xếp hàng/gửi/tải lại.)

- **`src/api/apiClient.js`** — nơi DUY NHẤT gọi `fetch`: gắn access token, tự refresh khi token
  hết hạn, chuẩn hoá mọi kết quả về `{ data, error }` (error có `code` + `message` tiếng Việt).
- **`src/api/*.js`** còn lại — mỗi hàm gọi đúng 1 endpoint (riêng `listWords`/`listMyProgress`
  tải nhiều trang qua `paging.js` rồi ghép lại), trả thẳng `{ data, error }`. Không
  toast, không cập nhật state, không quyết định retry.
- **`src/contexts/*.jsx`** — logic nghiệp vụ: gọi hàm ở `src/api/`, hiện toast, cập nhật state
  React, áp các quy tắc app (VD tách payload `updateWord()` giữa nội dung từ và tiến trình học).
- **`src/lib/*.js`** — hàm thuần, không phụ thuộc React hay mạng (thuật toán SRS, tính thống
  kê, quy tắc quyền hạn phía UI...) — dễ unit test độc lập (xem `*.test.js` cạnh mỗi file).
- **`src/hooks/*.js`** — hook React nhỏ dùng lại ở nhiều component (VD `useDeckById`).
- **`src/components/*.jsx`** — chỉ đọc dữ liệu từ context qua `useData()`/`useGroups()`/...,
  không bao giờ tự import `src/api/` hay gọi mạng trực tiếp.
  Ngoại lệ có chủ ý: màn Quản trị (`AdminPanel`, `AdminOverview`) gọi thẳng `src/api/adminApi.js`
  vì dữ liệu đó chỉ một màn dùng, không cần đưa vào context toàn app.
- **`src/components/ui/*.jsx`** — bộ component shadcn/ui (Radix + Tailwind). Chỉ lo hiển thị và
  trợ năng, không biết gì về dữ liệu của app. Màn hình ghép từ các component này + class
  Tailwind; quy ước ở `src/components/ui/README.md`.
- **`src/styles/`** — `globals.css` (Tailwind, bảng màu, token sáng/tối, nền tảng) và
  `custom.css` (CSS của các thành phần đặc thù không có trong shadcn). Thứ tự layer:
  `theme → base → custom → components → utilities`, nên class Tailwind trên phần tử luôn thắng
  rule trong `custom.css`.

### Quy ước Context: luôn `useMemo()` giá trị Provider

Mọi `<XContext.Provider value={...}>` trong `src/contexts/` phải truyền vào 1 giá trị đã bọc
`useMemo()` (không truyền thẳng object literal `{...}` — object đó sẽ bị tạo mới ở MỌI lần
render, khiến MỌI consumer của context đó re-render theo dù dữ liệu họ thật sự dùng không đổi).
Bên trong, mỗi hàm nằm trong `value` cũng cần bọc `useCallback()` — nếu không, `useMemo()` bên
ngoài mất tác dụng thật sự (deps của nó vẫn đổi mỗi lần vì các hàm bên trong vẫn là closure mới).
Rule lint `react/jsx-no-constructed-context-values` (`.oxlintrc.json`) tự động bắt lỗi quên bước
này. Xem `AuthContext.jsx`/`DataContext.jsx`/`GroupsContext.jsx`/`PhrasesContext.jsx`/
`SettingsContext.jsx`/`ThemeContext.jsx` làm mẫu — `ConfirmContext.jsx`/`ToastContext.jsx` là
ngoại lệ hợp lệ vì value của chúng vốn chỉ là 1 hàm đơn (đã tự ổn định qua `useCallback`), không
phải object.

`PhrasesContext.jsx` (tab "Câu giao tiếp") là ví dụ 1 context ĐỘC LẬP hoàn toàn với `DataContext`
dù cùng đọc bảng `decks` để phân loại theo chủ đề: khác `GroupsContext` (vốn phải gọi
`refreshWordsAndDecks()` của `DataContext` sau khi tham gia/rời nhóm vì việc đó ảnh hưởng trực
tiếp tới tập `words`/`decks` nhìn thấy được), `PhrasesContext` không cần biết gì về
`DataContext` — nó chỉ tự tải/ghi bảng `phrases` của riêng nó, còn việc đọc tên chủ đề để hiển
thị do CHÍNH COMPONENT (`PhrasesPanel`) tự gọi `useData()` lấy `decks` rồi truyền vào, không đi
qua `PhrasesContext`. Ngoài ra, xoá 1 câu giao tiếp là XOÁ THẬT ngay (qua `useConfirm()` xác
nhận trước), không dùng chung cơ chế "xoá mềm 5 giây hoàn tác" (`pendingDelete`/`UndoBar`) của
`DataContext` — cơ chế đó hiện chỉ hỗ trợ `'word'`/`'deck'`, và việc mở rộng thêm 1 loại nữa vào
1 union type dùng chung không đáng so với việc chỉ cần xác nhận trước khi xoá cho 1 tính năng
không nằm trong luồng học chính.

### Quy ước tab trong `App.jsx`: tab dùng chính import thường, tab ít dùng lazy-load

`AppShell` (trong `App.jsx`) render từng tab bằng điều kiện `{activeTab === 'x' && <Panel/>}` —
chỉ 1 tab thực sự nằm trong DOM tại 1 thời điểm. Với các tab thuộc luồng dùng chính (Học/Quiz/
Chính tả/Danh sách từ/Thêm từ), component vẫn `import` thường ở đầu file để không có độ trễ tải
phụ khi chuyển qua lại. Với tab ít dùng hơn — hiện là Thống kê, IPA, 12 Thì, Câu giao tiếp,
Chủ đề (kéo theo `BackupCard` + thư viện `papaparse` cho sao lưu CSV), Nhóm — dùng `React.lazy(() => import('./components/X'))`
rồi bọc `<Suspense fallback={<PanelLoading/>}>` quanh nhánh render của tab đó. Lý do: mã JS của
những tab này vốn không cần thiết ở lần tải app đầu tiên (khi đó gần như chắc chắn đang ở tab Học,
tab mặc định) — tách riêng giúp bundle chính không phải tải/parse phần mã đó cho tới khi người
dùng thực sự mở tab tương ứng. Khi thêm 1 tab mới, cân nhắc theo cùng tiêu chí: tab sẽ được đa số
người dùng mở ngay ở phiên đầu → import thường; tab chỉ 1 số người dùng tới hoặc dùng không
thường xuyên → lazy-load theo mẫu trên.

## Khả năng mở rộng

Lộ trình đầy đủ nằm ở `SCALING.md` (thư mục gốc). Phía frontend cần nhớ 2 điều:

- App tải toàn bộ từ + tiến trình của người dùng vào bộ nhớ (lịch ôn tính ở trình duyệt). Đủ tốt
  tới khoảng 10.000 từ mỗi người; BE chặn ở 20.000. Vượt ngưỡng đó cần đổi sang đồng bộ phần thay
  đổi (giai đoạn 4 trong `SCALING.md`).
- Việc tính gộp trên dữ liệu của NHIỀU người (thống kê nhóm, dashboard của super admin) làm ở BE,
  không tải dòng thô về rồi tính ở trình duyệt.
- Thư viện biểu đồ (recharts, ~110 KB gzip) chỉ nằm trong chunk của tab Tổng quan ở trang Quản
  trị — người học bình thường không bao giờ tải nó.

## Học tranh thủ: phiên ngắn

Người học thường chỉ có vài phút rảnh, nên tab Học không đưa toàn bộ thẻ đến hạn vào một hàng đợi
dài. Toàn bộ luật chọn thẻ nằm ở hàm thuần `lib/studyQueue.js` (`buildStudyPlan`), `StudyPanel`
chỉ hiển thị:

- **Phiên ngắn**: mỗi phiên tối đa `sessionSize` thẻ; xong phiên mới mời học thêm phiên kế tiếp.
- **Giới hạn ngày**: `reviewsPerDay` thẻ ôn lại (đếm theo thẻ, không theo lượt) và
  `newCardsPerDay` từ mới. Thẻ vượt giới hạn không bị dời lịch trong database — chúng vẫn "đến
  hạn" và tự vào phiên của các ngày sau. Người học bấm "Vẫn muốn học thêm" thì bỏ giới hạn ôn lại.
- **Thứ tự**: thẻ ôn lại quá hạn lâu nhất trước; cứ 3 thẻ ôn lại chen 1 từ mới.
- **Thẻ "Quên"** quay lại sau 3 thẻ trong cùng phiên, tối đa 2 lần (`requeueForgotten`).
- **Mục tiêu ngày** đếm mọi lượt chấm thẻ trong hôm nay; **chuỗi ngày** (`computeStreakInfo` ở
  `lib/stats.js`) bỏ qua 1 ngày trống mỗi 7 ngày nếu ngày đó kẹp giữa 2 ngày có học.

Bốn con số cài đặt lưu ở bảng `user_settings` (đồng bộ qua thiết bị), sửa ở `SettingsModal`.

## Học khi mất mạng

Mục tiêu: người dùng mở được app và **học tiếp** khi không có mạng; kết quả học không bị mất. Các
thao tác khác (thêm/sửa/xoá từ, chủ đề, nhóm, câu giao tiếp) vẫn cần mạng và báo lỗi như thường.

| Thành phần              | File                                         | Vai trò                                                                        |
| ----------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| Vỏ app                  | Service Worker (`vite.config.js`)            | Precache JS/CSS/font → app mở được khi không có mạng (chỉ ở bản build)         |
| Người dùng nhớ trên máy | `api/apiClient.js` (`localStorage: tv_user`) | Chỉ id/email, KHÔNG có token. Mất mạng lúc mở app → vào app bằng thông tin này |
| Bản sao dữ liệu         | `lib/offlineStore.js` (IndexedDB)            | `snapshot:<userId>` = chủ đề + từ (đã ghép tiến trình) + nhật ký ôn            |
| Hàng đợi kết quả học    | `lib/outbox.js` + `DataContext`              | `outbox:<userId>` = tiến trình SRS/quiz và nhật ký ôn chưa gửi được            |
| Dải trạng thái          | `components/OfflineBanner.jsx`               | Báo đang ngoại tuyến / số kết quả chờ đồng bộ                                  |

Luồng hoạt động (đều nằm trong `DataContext.jsx`):

1. **Tải dữ liệu (`refreshAll`)**: gửi hàng đợi còn chờ trước, rồi tải từ máy chủ. Tải được → lưu
   bản sao xuống máy. Lỗi mạng → hiện bản sao (nếu có) và bật trạng thái ngoại tuyến.
2. **Chấm thẻ lúc mất mạng**: `updateWord`/`logReview` nhận lỗi `network_error` → xếp vào hàng đợi
   thay vì báo lỗi; giao diện vẫn cập nhật ngay. Tiến trình của cùng 1 từ được gộp thành 1 mục
   (chỉ gửi trạng thái cuối); nhật ký ôn giữ đủ từng dòng kèm giờ ôn thật.
3. **Có mạng lại**: sự kiện `online` (và thử lại mỗi 30 giây khi còn hàng đợi) → gửi lần lượt. Lỗi
   tạm thời (mạng, 5xx, 401, 429) thì giữ lại thử sau; máy chủ từ chối hẳn (VD từ đã bị xoá → 404)
   thì bỏ mục đó để không kẹt hàng.
4. **Đăng xuất chủ động** xoá sạch kho trên máy (kể cả kết quả chưa đồng bộ — có hộp thoại cảnh
   báo). Phiên tự hết hạn thì kho được giữ, đăng nhập lại cùng tài khoản sẽ đồng bộ tiếp.

Giới hạn cần biết: học cùng 1 từ trên 2 thiết bị trong lúc 1 máy mất mạng thì kết quả đồng bộ
sau sẽ **ghi đè** (không gộp) tiến trình trên máy chủ; giờ ôn lúc mất mạng chỉ được máy chủ giữ
nguyên nếu đồng bộ trong vòng 7 ngày.

## Sơ đồ ERD

```mermaid
erDiagram
  USERS ||--o{ DECKS : "sở hữu (cá nhân)"
  USERS ||--o{ WORDS : "sở hữu (cá nhân)"
  USERS ||--o{ WORD_PROGRESS : "tiến trình học của"
  USERS ||--o{ REVIEW_LOG : "ghi nhật ký"
  USERS ||--o| USER_SETTINGS : "cài đặt của"
  USERS ||--o{ PHRASES : "sở hữu (cá nhân, chưa chia sẻ nhóm)"
  USERS ||--o{ GROUP_MEMBERS : "tham gia"
  GROUPS ||--o{ GROUP_MEMBERS : "có thành viên"
  GROUPS ||--o{ DECKS : "chủ đề dùng chung (group_id)"
  DECKS ||--o{ WORDS : "chứa (deck_id, nullable)"
  DECKS ||--o{ PHRASES : "phân loại (deck_id, nullable)"
  WORDS ||--o{ WORD_PROGRESS : "1 dòng / (từ, người học)"
  WORDS ||--o{ REVIEW_LOG : "được ôn"

  USERS {
    uuid id PK
    text email UK "không phân biệt hoa/thường"
    text password_hash "bcrypt"
    text role "user | admin | super_admin"
    timestamptz disabled_at "khác null = bị khoá"
  }
  GROUPS {
    uuid id PK
    text name
    text invite_code UK
    uuid created_by FK
  }
  GROUP_MEMBERS {
    uuid group_id PK,FK
    uuid user_id PK,FK
    text role "admin | member"
  }
  DECKS {
    uuid id PK
    uuid user_id FK
    uuid group_id FK "null = cá nhân"
    text name
    text color
  }
  WORDS {
    uuid id PK
    uuid user_id FK "người tạo"
    uuid deck_id FK "nullable"
    text word
    text meaning
    text[] tags
  }
  WORD_PROGRESS {
    uuid id PK
    uuid word_id FK
    uuid user_id FK "người học"
    real ease_factor
    int repetitions
    timestamptz due_at
    real ease_factor_rev
    int repetitions_rev
    timestamptz due_at_rev
    int quiz_correct
    int quiz_wrong
  }
  REVIEW_LOG {
    uuid id PK
    uuid user_id FK
    uuid word_id FK
    int quality
    text direction
    timestamptz reviewed_at
  }
  USER_SETTINGS {
    uuid user_id PK,FK
    int new_cards_per_day
  }
  PHRASES {
    uuid id PK
    uuid user_id FK "người tạo"
    uuid deck_id FK "nullable — phân loại theo chủ đề"
    text phrase
    text meaning
    text usage_context
    text example
    text formality "'formal' | 'informal' | 'neutral'"
  }
```

Điểm quan trọng nhất của ERD: **`word_progress` tách khỏi `words`** (từ giai đoạn 2 của lộ
trình Nhóm học tập) — `words` chỉ là NỘI DUNG từ (dùng chung được), `word_progress` là 1 dòng
cho MỖI CẶP (từ, người học) — nhờ vậy nhiều người có thể cùng học chung 1 từ (qua `decks.group_id`)
mà mỗi người vẫn có lịch ôn SRS hoàn toàn riêng, không đụng vào nhau.

## Mô hình quyền

```
TOÀN HỆ THỐNG (users.role)
super admin ('super_admin')              — như admin + quản lý TÀI KHOẢN (tab Quản trị): bổ nhiệm/
        │                                    gỡ admin, khoá/mở khoá, xoá. Chỉ gán được bằng SQL.
        ▼
admin ('admin')                          — thấy và quản lý MỌI nhóm + nội dung nhóm. Do super
        │                                    admin bổ nhiệm trong app.
        ▼
TỪNG NHÓM (group_members.role)
trưởng nhóm (group_members.role='admin') — quản lý 1 nhóm: tạo/sửa/xoá chủ đề & từ dùng chung,
        │                                    xem tiến độ thành viên (chỉ trên bộ từ chung)
        ▼
thành viên (group_members.role='member') — xem/học bộ từ chung, thêm được từ vào chủ đề có sẵn
```

Ranh giới quan trọng cần nhớ khi sửa code sau này:

- Chủ đề/từ **cá nhân** (`deck.group_id is null`): toàn quyền chỉ thuộc chủ sở hữu.
- Chủ đề/từ **của nhóm**: mọi thành viên xem/học/thêm từ được; chỉ trưởng nhóm/admin/super admin
  tạo chủ đề mới hoặc sửa/xoá (kể cả từ do thành viên khác thêm).
- Admin và super admin chỉ có quyền với nội dung **nhóm**, không xem/sửa được chủ đề, từ, câu
  giao tiếp **cá nhân** của người khác. Super admin xoá được cả tài khoản, nhưng không đọc được
  dữ liệu cá nhân trong đó.
- Trong code, `isSystemAdmin` = admin HOẶC super admin (2 cấp này như nhau ở mọi luật về nhóm);
  phần riêng của super admin nằm ở module `admin` của BE và `AdminPanel` của FE.
- Tài khoản bị khoá (`disabled_at`) bị chặn ở MỌI endpoint ngay lập tức: BE đọc vai trò và trạng
  thái khoá từ DB ở mỗi request (`requireActiveUser`), không tin vào JWT.
- `word_progress` (tiến trình học) của 1 người: chỉ chính người đó xem/sửa được, TRỪ 1 ngoại
  lệ hẹp — trưởng nhóm/admin/super admin xem được (chỉ xem, qua `GET /groups/:id/progress`) tiến
  trình học của thành viên HIỆN TẠI trên các từ thuộc bộ dùng chung của nhóm. Tiến trình học
  trên từ **cá nhân** không bao giờ lộ ra ngoài, kể cả với trưởng nhóm.

Toàn bộ ranh giới trên được thực thi ở backend tuvung-api — không có bản sao logic nào ở phía
client được tin tưởng là an toàn.

## Schema database

Schema hiện hành: `tuvung-api/migrations/` (bắt đầu từ `001_init.sql`), chạy bằng
`npm run migrate` bên BE. Muốn đổi schema thì thêm file migration mới với số thứ tự lớn hơn —
không sửa file đã chạy trên production.

Schema + các migration của bản Supabase trước đó được giữ ở `supabase-legacy/` chỉ để tham
khảo khi chuyển dữ liệu cũ.
