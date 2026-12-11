// Thống kê tiến độ của từng thành viên trên bộ từ dùng chung của 1 nhóm (dashboard trưởng nhóm).
//
// Việc TÍNH nằm ở backend (GET /groups/:id/stats gộp ngay trong database và trả 1 dòng cho mỗi
// thành viên) — trước đây client tải toàn bộ dòng tiến trình (số thành viên × số từ) rồi tự tính,
// không chịu nổi khi nhóm lớn. File này chỉ còn đổi dòng của BE sang hình dạng giao diện dùng.

// row: { user_id, total_words, started, due, quiz_correct, quiz_wrong, last_reviewed_at }
export function toMemberStats(row) {
  const quizTotal = row.quiz_correct + row.quiz_wrong
  return {
    userId: row.user_id,
    totalWords: row.total_words,
    started: row.started,
    due: row.due,
    quizCorrect: row.quiz_correct,
    quizWrong: row.quiz_wrong,
    quizPct: quizTotal > 0 ? Math.round((row.quiz_correct / quizTotal) * 100) : null,
    lastReviewedAt: row.last_reviewed_at ? new Date(row.last_reviewed_at).getTime() : null, // ms hoặc null
  }
}
