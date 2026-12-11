// Bộ từ mẫu cho người mới.
//
// Màn hình trống là chỗ người mới bỏ cuộc: trước đây muốn học thử một thẻ thì phải tự gõ đủ từ +
// nghĩa cho ít nhất một từ, qua một form 6 ô. Ba bộ dưới đây để bấm một cái là có cái mà học ngay
// trong 10 giây đầu, rồi tự thêm từ của mình sau.
//
// Chọn từ rất thông dụng, nghĩa tiếng Việt ngắn gọn đúng nghĩa hay dùng nhất. KHÔNG kèm phiên âm
// IPA: phiên âm sai còn tai hại hơn là không có, và trong app đã có nút "Tra cứu" lấy IPA + phát
// âm thật từ từ điển. Người dùng có thể sửa/xoá mọi từ như từ do chính họ thêm.
//
// `id` dùng cho khoá dịch tên bộ (locales/*/shell.js → onboarding.starter.sets.<id>).
export const STARTER_SETS = [
  {
    id: 'daily',
    deckNameKey: 'shell:onboarding.starter.sets.daily.deck',
    words: [
      ['afford', 'đủ tiền để mua, kham được'],
      ['borrow', 'mượn'],
      ['busy', 'bận'],
      ['cheap', 'rẻ'],
      ['crowded', 'đông đúc'],
      ['delicious', 'ngon'],
      ['expensive', 'đắt'],
      ['forget', 'quên'],
      ['hurry', 'vội, nhanh lên'],
      ['lend', 'cho mượn'],
      ['neighbour', 'hàng xóm'],
      ['nervous', 'hồi hộp, lo lắng'],
      ['polite', 'lịch sự'],
      ['quiet', 'yên tĩnh'],
      ['remember', 'nhớ'],
      ['rent', 'thuê; tiền thuê'],
      ['tired', 'mệt'],
      ['traffic', 'giao thông, xe cộ'],
      ['weather', 'thời tiết'],
      ['weekend', 'cuối tuần'],
    ],
  },
  {
    id: 'work',
    deckNameKey: 'shell:onboarding.starter.sets.work.deck',
    words: [
      ['apply', 'nộp đơn, ứng tuyển'],
      ['approve', 'phê duyệt'],
      ['attach', 'đính kèm'],
      ['colleague', 'đồng nghiệp'],
      ['deadline', 'hạn chót'],
      ['delay', 'hoãn, trì hoãn'],
      ['discuss', 'thảo luận'],
      ['employee', 'nhân viên'],
      ['experience', 'kinh nghiệm'],
      ['feedback', 'phản hồi, góp ý'],
      ['improve', 'cải thiện'],
      ['meeting', 'cuộc họp'],
      ['negotiate', 'đàm phán'],
      ['overtime', 'làm thêm giờ'],
      ['progress', 'tiến độ'],
      ['reply', 'trả lời, hồi âm'],
      ['report', 'báo cáo'],
      ['schedule', 'lịch trình; lên lịch'],
      ['salary', 'lương'],
      ['task', 'nhiệm vụ, đầu việc'],
    ],
  },
  {
    id: 'ielts',
    deckNameKey: 'shell:onboarding.starter.sets.ielts.deck',
    words: [
      ['achieve', 'đạt được'],
      ['approach', 'cách tiếp cận'],
      ['benefit', 'lợi ích'],
      ['consider', 'cân nhắc, xem xét'],
      ['decrease', 'giảm'],
      ['environment', 'môi trường'],
      ['establish', 'thiết lập, thành lập'],
      ['evidence', 'bằng chứng'],
      ['factor', 'yếu tố'],
      ['growth', 'sự tăng trưởng'],
      ['impact', 'tác động'],
      ['increase', 'tăng'],
      ['issue', 'vấn đề'],
      ['likely', 'có khả năng'],
      ['maintain', 'duy trì'],
      ['opportunity', 'cơ hội'],
      ['research', 'nghiên cứu'],
      ['significant', 'đáng kể'],
      ['solution', 'giải pháp'],
      ['trend', 'xu hướng'],
    ],
  },
]

export const starterRows = (set) => set.words.map(([word, meaning]) => ({ word, meaning }))
