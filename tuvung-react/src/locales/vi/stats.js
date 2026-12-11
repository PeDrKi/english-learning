// Màn Thống kê + nhãn thứ trong tuần của biểu đồ hoạt động (src/lib/stats.js). Các câu về chuỗi
// ngày học (src/lib/streak.js) nằm ở namespace `study`.
export default {
  header: {
    title: 'Thống kê',
    description: 'Theo dõi tiến độ học của bạn',
  },
  empty: {
    title: 'Chưa có dữ liệu',
    description: 'Thêm vài từ rồi học thử — thống kê sẽ hiện ở đây.',
    action: '+ Thêm từ',
  },
  cards: {
    streak: 'ngày liên tục',
    totalWords: 'tổng số từ',
    mastered: 'đã học',
    dueToday: 'cần ôn hôm nay',
  },
  activity: {
    title: 'Hoạt động 7 ngày qua',
    reviews_other: '{{count}} lượt ôn',
  },
  // Thứ trong tuần, viết tắt — chỉ số theo Date.getDay() (0 = Chủ nhật).
  weekdays: {
    0: 'CN',
    1: 'T2',
    2: 'T3',
    3: 'T4',
    4: 'T5',
    5: 'T6',
    6: 'T7',
  },
  mastery: {
    title: 'Tiến độ học',
    mastered: 'Đã học ({{value}})',
    learning: 'Đang học ({{value}})',
    new: 'Chưa học ({{value}})',
    hint: 'Tính theo số lần học mỗi từ ở Học, Quiz và Chính tả: chưa học là 0 lần, đang học từ 1 đến {{max}} lần, đã học từ {{min}} lần trở lên.',
  },
  quiz: {
    title: 'Độ chính xác Quiz',
    summary: '{{correct}} đúng / {{total}} câu đã trả lời',
    missedTitle: 'Hay sai nhất',
    missedItem: 'sai {{wrong}}/{{total}} lần',
  },
  decks: {
    title: 'Theo chủ đề con',
  },
}
