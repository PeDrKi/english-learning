// Mỗi màn một đường dẫn.
//
// Trước đây cả app nằm ở "/" và tab chỉ là state trong bộ nhớ: nút Back của trình duyệt (trên
// Android là nút Back vật lý — phản xạ số một của người dùng điện thoại) sẽ THOÁT khỏi app thay
// vì quay lại màn trước, tải lại trang luôn rơi về tab Học, và không gửi được link một màn cho ai.
//
// Slug cố ý viết bằng tiếng Anh và KHÔNG đổi theo ngôn ngữ giao diện: link đã gửi đi/đã lưu
// bookmark phải còn dùng được sau khi người dùng chuyển sang tiếng Anh hay ngược lại.
export const DEFAULT_TAB = 'study'

const PATHS = {
  study: '/',
  quiz: '/quiz',
  spelling: '/spelling',
  match: '/match',
  ipa: '/ipa',
  tenses: '/tenses',
  stats: '/stats',
  list: '/words',
  add: '/add',
  phrases: '/phrases',
  collocations: '/collocations',
  reading: '/reading',
  decks: '/decks',
  groups: '/groups',
  explore: '/explore',
  admin: '/admin',
  // Trang giới thiệu "lịch ôn thông minh" (không phải công cụ học — mở từ thông báo, Cài đặt, Thống kê).
  smart: '/smart-schedule',
}

const TAB_OF_PATH = new Map(Object.entries(PATHS).map(([tab, path]) => [path, tab]))

export const pathOfTab = (tab) => PATHS[tab] || PATHS[DEFAULT_TAB]

const cleanPath = (pathname) => pathname.replace(/\/+$/, '').toLowerCase() || '/'

// Đường dẫn lạ (gõ tay, link cũ) → null; nơi gọi hiện trang "Không tìm thấy" (xem useTabRoute).
export function tabOfPath(pathname) {
  return TAB_OF_PATH.get(cleanPath(pathname)) ?? null
}

// Tab giả cho đường dẫn không tồn tại — AppShell hiện trang 404 thay vì âm thầm đưa về trang Học
// (người dùng gõ sai địa chỉ phải biết là mình gõ sai, không phải tưởng link hỏng mà vẫn ra trang khác).
export const NOT_FOUND = 'notFound'

// Đường dẫn "gần đúng" ai cũng dễ gõ (số ít, tên tab cũ, /index.html của vài máy chủ tĩnh) → tự
// chuyển thẳng tới trang thật, không làm phiền bằng trang 404.
const ALIASES = {
  '/study': 'study',
  '/home': 'study',
  '/index.html': 'study',
  '/word': 'list',
  '/list': 'list',
  '/vocab': 'list',
  '/deck': 'decks',
  '/topics': 'decks',
  '/group': 'groups',
  '/community': 'explore',
  '/discover': 'explore',
  '/phrase': 'phrases',
  '/collocation': 'collocations',
  '/read': 'reading',
  '/lich-on-thong-minh': 'smart',
  '/notes': 'reading',
  '/stat': 'stats',
  '/statistics': 'stats',
  '/tense': 'tenses',
}

// → { tab, redirectTo? }. `redirectTo` có giá trị khi đường dẫn là bí danh: nơi gọi thay URL bằng
// đường dẫn chuẩn (replaceState, không thêm mục lịch sử).
export function resolvePath(pathname) {
  const tab = tabOfPath(pathname)
  if (tab) return { tab }
  const alias = ALIASES[cleanPath(pathname)]
  if (alias) return { tab: alias, redirectTo: PATHS[alias] }
  return { tab: NOT_FOUND }
}

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

// Gợi ý "Có phải bạn muốn mở…?" cho lỗi gõ nhỏ (/quizz, /spleling): đoạn đầu của đường dẫn cách
// một đường dẫn thật tối đa 1–2 ký tự. Không đoán bừa khi chẳng giống trang nào.
export function suggestTab(pathname, { includeAdmin = false } = {}) {
  const slug = cleanPath(pathname).split('/')[1] || ''
  if (!slug) return null
  // Đường dẫn ngắn thì chỉ chấp nhận lệch 1 ký tự — lệch 2 trên 4 ký tự là đã thành từ khác (/admn ≠ /add).
  const maxDistance = slug.length <= 4 ? 1 : 2
  let best = null
  for (const [tab, path] of Object.entries(PATHS)) {
    if (path === '/' || (tab === 'admin' && !includeAdmin)) continue
    const d = editDistance(slug, path.slice(1))
    if (d <= maxDistance && (!best || d < best.d)) best = { tab, d }
  }
  return best?.tab ?? null
}
