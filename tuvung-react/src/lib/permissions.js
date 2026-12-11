// Quyền quản lý chủ đề/từ trong bối cảnh "bộ từ dùng chung trong nhóm" (giai đoạn 3).
//
// QUAN TRỌNG: đây chỉ là lớp "gợi ý giao diện" (ẩn/hiện nút Sửa/Xoá cho gọn) — quyền THẬT SỰ
// do backend tuvung-api thực thi (tuvung-api/src/modules/access/permissions.js). Nếu 2 nơi này
// lỡ không khớp nhau, phần tệ nhất xảy ra là nút bị ẩn/hiện sai chỗ — BE vẫn từ chối đúng thao
// tác không được phép, không phát sinh lỗ hổng bảo mật nào từ sai sót ở đây.
//
// Quy tắc (khớp với BE):
//   - Chủ đề/từ CÁ NHÂN (deck.group_id null, hoặc từ không có deck): chủ sở hữu toàn quyền —
//     BE chỉ trả chủ đề/từ cá nhân của CHÍNH MÌNH (kể cả với super admin) nên hễ thấy được trong
//     `decks`/`words` cục bộ thì chắc chắn là của mình, không cần so sánh thêm user_id.
//   - Chủ đề/từ CỦA NHÓM: mọi thành viên XEM/HỌC được; THÊM từ vào chủ đề nhóm có sẵn: mọi
//     thành viên; TẠO chủ đề nhóm mới, SỬA/XOÁ từ hoặc chủ đề nhóm: chỉ trưởng nhóm/super admin.

//   - Chủ đề CỘNG ĐỒNG đã "Lưu vào thư viện" (deck.followed = true, BE gắn sẵn): chỉ XEM/HỌC —
//     không sửa/xoá chủ đề hay từ, không thêm gì vào.

// roleByGroupId: Map group_id -> 'admin' | 'member' (vai trò CỦA MÌNH trong nhóm đó).
// isSystemAdmin: boolean.

export function canManageDeck(deck, { roleByGroupId, isSystemAdmin }) {
  if (!deck || deck.followed) return false
  if (!deck.group_id) return true // chủ đề cá nhân — chỉ có thể là của chính mình (BE đảm bảo)
  return isSystemAdmin || roleByGroupId.get(deck.group_id) === 'admin'
}

export function canAddWordToDeck(deck, { roleByGroupId, isSystemAdmin }) {
  if (!deck) return true // "Chưa phân loại" (không deck) — luôn được, là từ cá nhân
  if (deck.followed) return false // chủ đề cộng đồng đã lưu — chỉ đọc
  if (!deck.group_id) return true // chủ đề cá nhân — chỉ có thể là của chính mình
  return isSystemAdmin || roleByGroupId.has(deck.group_id) // thành viên bất kỳ vai trò nào của nhóm đó
}

// deckById: Map deck.id -> deck (để tra deck của 1 từ theo word.deck_id).
export function canManageWord(word, deckById, ctx) {
  if (!word) return false
  const deck = word.deck_id ? deckById.get(word.deck_id) : null
  // Có deck_id nhưng không thấy chủ đề đó: chỉ xảy ra với từ mình từng thêm vào chủ đề của 1
  // nhóm đã RỜI (chủ đề cá nhân của mình thì luôn thấy) — vẫn xem được từ, nhưng không sửa được.
  if (word.deck_id && !deck) return false
  if (deck?.followed) return false // từ trong chủ đề cộng đồng đã lưu — chỉ đọc
  if (!deck || !deck.group_id) return true // từ cá nhân (không deck, hoặc deck cá nhân của mình)
  return canManageDeck(deck, ctx)
}
