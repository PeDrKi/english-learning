# Từ Vựng — bản React (Vite)

App học & lưu trữ từ vựng tiếng Anh: flashcard SRS (lịch ôn theo mô hình trí nhớ FSRS-6) + quiz trắc nghiệm.
Viết bằng React + Vite. Backend là **tuvung-api** (Express + PostgreSQL, dự án riêng) — lo xác thực, lưu dữ liệu và phân quyền.

## Phạm vi sản phẩm — đọc trước khi thêm tính năng

Đây là **công cụ học TỪ VỰNG**, không phải app dạy toàn bộ tiếng Anh. Mọi tính năng mới phải trả
lời được câu hỏi: _nó giúp nhớ và dùng được những từ/cụm người học đã lưu hay không?_

Trong phạm vi: cách nhớ lại từ (nhận diện, sản sinh, gõ tay, nghe ra từ), ngữ cảnh của chính từ đó
(câu ví dụ, cụm cố định), lịch ôn, đường đưa từ vào app, thống kê việc ôn.

Ngoài phạm vi: luyện nói/chấm phát âm, bài đọc hiểu, luyện viết, khoá ngữ pháp, trợ lý hội thoại.
Mỗi thứ đó là một sản phẩm riêng; nhét vào đây chỉ làm một công cụ tốt thành app "cái gì cũng có
một tí", và cái giá trả ngay là thanh điều hướng dài thêm.

Ngoại lệ đã có sẵn: tab **12 Thì** là ngữ pháp, nằm ngoài ranh giới này — giữ vì đã có và người
dùng cần, nhưng không lấy nó làm tiền lệ để thêm phần ngữ pháp khác. **Câu giao tiếp** thì vẫn
trong phạm vi: cụm cố định là một đơn vị từ vựng, không phải bài học hội thoại.

**Cộng đồng** (chia sẻ chủ đề công khai) chỉ để chia sẻ và sửa nội dung bộ từ — một đường đưa từ vào
app có chất lượng tốt hơn. KHÔNG làm tính năng mạng xã hội (theo dõi người dùng, thả tim, bảng tin, nhắn
tin): mỗi thứ đó kéo app ra khỏi việc học từ.

## Tính năng

- **Học (flashcard SRS)**: thẻ kiểu index-card, chấm Quên/Khó/Tốt/Dễ, tự tính lịch ôn tiếp theo.
- **2 chiều học — Anh→Việt & Việt→Anh**: mặc định học xen kẽ cả 2 chiều (lọc riêng từng chiều được ở tab Học), mỗi chiều có lịch ôn (SRS) hoàn toàn độc lập vì tốc độ quên khác nhau giữa "nhận diện nghĩa" và "nhớ ra từ tiếng Anh". Chiều Việt→Anh chỉ xuất hiện sau khi đã học chiều Anh→Việt ít nhất 1 lần — không bắt nhớ lại 1 từ chưa từng thấy qua.
- **Điều hướng cho điện thoại**: 4 mục dùng hằng ngày (Học, Quiz, Từ vựng, Thêm từ) nằm ở thanh **dưới đáy** màn hình, vừa tầm ngón cái khi cầm máy một tay, có cả icon lẫn nhãn chữ; các mục còn lại cùng Tài khoản / Giao diện / Đăng xuất nằm trong bảng "Khác". Trên máy tính vẫn là cột điều hướng bên trái.
- **Vừa màn hình nhỏ**: thẻ flashcard tự thu lại theo chiều cao màn hình để nút "Xem đáp án" và các nút chấm luôn nằm trong tầm nhìn (đã kiểm ở 360×640); thông báo nổi hiện ở đỉnh màn hình trên điện thoại để không che nút đang cần bấm.
- **Mỗi lúc một việc ở tab Học**: thẻ chưa lật chỉ có một nút lớn "Xem đáp án"; lật rồi mới hiện bốn mức chấm Quên/Khó/Tốt/Dễ.
- **Học tranh thủ — phiên ngắn**: mỗi phiên chỉ 5/10/20 thẻ (mặc định 10, khoảng 2 phút), học xong có màn "Hoàn thành phiên học" kèm nút "Học thêm N thẻ" nếu hôm nay còn thẻ — dừng ở đâu cũng là xong một phiên, không phải bỏ dở một hàng đợi dài. Mở tab Học là thấy thẻ ngay; bộ lọc chủ đề/nhãn/chiều học thu gọn sau nút "Bộ lọc". Trong lúc học chỉ có một thanh tiến độ (phiên hiện tại) và một dòng chữ "Thẻ 3/10 · 🎯 12/20 hôm nay · 🔥 5 ngày".
- **Mục tiêu ngày & chuỗi ngày học**: thanh "🎯 Hôm nay 12/20" ở đầu tab Học đếm số lượt ôn trong ngày (mục tiêu chỉnh được ở ⚙️). Câu trả lời ở **Quiz và Chính tả cũng được tính** vào mục tiêu và chuỗi ngày (nhật ký ôn ghi `source`), nhưng không trừ vào giới hạn thẻ ôn / từ mới của tab Học. Huy hiệu ở tab Học và ô "Cần ôn hôm nay" ở Thống kê dùng chung một con số với tab Học (`countDueToday`). Chuỗi ngày 🔥 có **1 ngày nghỉ phép mỗi 7 ngày**: lỡ đúng 1 ngày kẹp giữa 2 ngày có học thì chuỗi không đứt.
- **Giới hạn mỗi ngày**: mặc định 5 từ mới (khoảng 12 phút mỗi ngày khi đã vào nhịp) và tối đa 100 thẻ ôn lại mỗi ngày (chỉnh ở ⚙️). Nghỉ vài hôm quay lại không bị dồn hàng trăm thẻ: thẻ quá hạn lâu nhất được ôn trước, phần vượt giới hạn tự dàn sang các ngày sau; khi đã đủ, app báo "Hôm nay đủ rồi!" và chỉ đưa thêm thẻ nếu bạn bấm "Vẫn muốn học thêm".
- **Thẻ "Quên" quay lại trong cùng phiên**: chấm "Quên" thì thẻ xuất hiện lại sau 3 thẻ khác (tối đa 2 lần mỗi phiên), để nhớ lại ngay lúc còn "nóng".
- **Quiz**: trắc nghiệm 4 đáp án, lọc theo chủ đề, 5/10/20 câu. Khoảng một nửa số câu dành cho từ "yếu" (hay sai quiz, quên nhiều lần, hoặc đang đến hạn), phần còn lại ngẫu nhiên.
- **Hỏi số phút mỗi ngày**: sau phiên học đầu tiên (và trong Cài đặt học) chọn 5/10/15/20/30 phút → app tự đặt số từ mới, giới hạn ôn và mục tiêu ngày cho vừa (`src/lib/dailyPlan.js`: mỗi từ mới mỗi ngày kéo theo khoảng 14 lượt ôn/ngày khi đã vào nhịp). Ô "Từ mới mỗi ngày" có dòng ước tính số phút cần.
- **Thẻ chưa thuộc** (từ mới hoặc vừa quên): Quên 10 phút · Khó 1 giờ (vẫn đang học) · Tốt 1 ngày · Dễ 4 ngày — từ đã biết sẵn bấm "Dễ" là bỏ qua được vài ngày.
- **Chính tả**: xem nghĩa (và câu ví dụ đã ẩn từ) hoặc nghe phát âm, gõ lại đúng từ tiếng Anh — luyện nhớ chủ động hơn trắc nghiệm.
- **IPA**: tab riêng gồm 3 mục — "Bảng IPA" (bảng tra cứu tĩnh toàn bộ nguyên âm/phụ âm tiếng Anh, mỗi ký hiệu kèm 1 từ ví dụ bấm nghe được), "Xem từ" (danh sách từ trong bộ từ vựng của bạn đã có sẵn IPA, lọc theo chủ đề/nhãn), và "Luyện tập" (trắc nghiệm 4 đáp án theo chiều Từ→IPA, IPA→Từ, hoặc xen kẽ cả 2 chiều — chiều IPA→Từ chỉ cho nghe phát âm SAU khi đã chọn đáp án, để không lộ đáp án trước). Từ nào chưa có IPA (tự tra cứu lúc "Thêm từ" hoặc tự gõ tay còn thiếu) sẽ tự động không xuất hiện ở "Xem từ"/"Luyện tập" mà không cần làm gì thêm.
- **12 Thì**: tab riêng dạy ngữ pháp 12 thì tiếng Anh cho người mới — mục "Bảng 12 thì" là tài liệu tra cứu (mở/thu gọn từng thì), mỗi thì có đủ công thức khẳng định/phủ định/nghi vấn, cách dùng, dấu hiệu nhận biết, và 3 câu ví dụ luôn lấy **đúng 1 từ ngẫu nhiên trong bộ từ vựng của bạn** làm tân ngữ (bấm "🔀 Từ khác" để đổi từ, 🔊 để nghe) — nhờ đặt từ vào khung câu cố định "learn the word ..." nên câu luôn đúng ngữ pháp dù từ đó là danh từ, tính từ hay bất kỳ loại từ nào. Mục "Luyện tập" là trắc nghiệm "nhận diện thì" tuỳ chọn (lọc theo Hiện tại/Quá khứ/Tương lai, 5/8/12 câu) — không tính vào streak, không có badge nhắc, không bắt buộc luyện mỗi ngày như Học/Quiz/Chính tả.
- **Câu giao tiếp**: tab riêng lưu lại cụm từ/câu cửa miệng, câu giao tiếp — mỗi câu gồm câu tiếng Anh, nghĩa, trường hợp sử dụng (khi nào/với ai thì dùng), 1 ví dụ minh hoạ (không bắt buộc), mức độ Trang trọng/Thân mật/Trung tính, và phân loại theo chủ đề (tái dùng "Chủ đề" đã có, không có bảng nhãn riêng). Có tìm kiếm + lọc theo chủ đề/mức độ + phân trang, thêm/sửa/xoá qua form riêng. Đây là sổ tay cá nhân để tra lại, hoàn toàn ĐỘC LẬP với Học (SRS)/Quiz/Chính tả — không tính vào lịch ôn hay thống kê.
- **Thống kê**: chuỗi ngày học liên tục, tổng số từ / đã thuộc / cần ôn hôm nay, biểu đồ hoạt động 7 ngày, tỉ lệ đúng quiz, tiến độ theo từng chủ đề.
- **Từ vựng**: danh sách có phân trang (20 từ/trang), tìm kiếm (theo từ/nghĩa/nhãn), lọc theo chủ đề và theo nhãn, sửa/xoá.
- **Nhãn phụ (tags)**: gắn nhiều nhãn tự do cho mỗi từ (VD "khó nhớ", "thi cử"), độc lập với chủ đề chính — lọc được ở cả tab Từ vựng, Học, Quiz, Chính tả. Bấm vào 1 nhãn trong danh sách để lọc nhanh theo nhãn đó.
- **Đánh dấu khó nhớ nhanh 🚩**: bấm cờ ở góc thẻ flashcard (cả 2 mặt) hoặc ở danh sách Từ vựng để gắn/gỡ nhãn "khó nhớ" ngay lập tức, không cần mở form sửa — sau đó lọc lại đúng các từ này ở tab Học/Quiz/Chính tả qua bộ lọc nhãn.
- **Hoàn tác sau khi xoá**: xoá từ/chủ đề chỉ ẩn khỏi giao diện ngay, có 5 giây để bấm "Hoàn tác" trước khi xoá thật trên server.
- **Trang lỗi theo mã lỗi** (`components/ErrorPages.jsx`): địa chỉ không có → trang 404 giữ nguyên URL, gợi ý trang gần đúng khi gõ nhầm (`/quizz` → "Mở trang Quiz"); bí danh dễ gõ (`/word`, `/home`…) tự chuyển sang đường dẫn chuẩn (`lib/routes.js`). Tài khoản thường mở `/admin` → trang 403. Hết phiên hoặc tài khoản bị khoá giữa chừng → màn đăng nhập nói rõ lý do, đăng nhập lại là về đúng trang đang dùng. Mở app mà máy chủ lỗi 5xx, 429 hoặc mất mạng (không có bản sao trên máy) → trang lỗi toàn màn hình có nút Thử lại; mất mạng thì có mạng lại là tự tải lại.
- **Thêm từ**: từng từ một — mặc định chỉ cần gõ từ + nghĩa (rời ô từ là tự tra IPA/audio/ví dụ; câu ví dụ, phiên âm, nhãn nằm trong mục "Thêm chi tiết" thu gọn; lưu xong giữ nguyên chủ đề và đưa con trỏ về ô từ để gõ tiếp) hoặc **hàng loạt** (dán nhiều dòng "từ - nghĩa" cùng lúc, xem trước rồi lưu 1 lần).
- **Collocations** (`/collocations`): 6 tab — Phrasal Verbs (give up), Prepositional Verbs (depend on), Phrasal-prepositional Verbs (put up with), Adjective + Preposition (good at), Noun + Preposition (reason for) và Verb + Noun (make a decision) (tab "Mẫu động từ" đã bỏ — mục cũ bị ẩn, file sao lưu có loại này thì bỏ qua); migration 028 chia lại loại cũ `dependent_prep`, file sao lưu cũ cũng được chia lại khi nhập — mỗi mục gồm từ gốc, phần cần nhớ, cấu trúc đầy đủ, nghĩa, trường hợp dùng, ví dụ và **lỗi hay gặp**. Lưu chung bảng `phrases` (cột `kind`, migration 022) nên dùng lại lịch ôn FSRS + nhật ký ôn + hàng đợi offline (loại mục `collocationProgress`), nhưng **chia sẻ trong nhóm theo luật của từ vựng** (khác câu giao tiếp). Luyện 3 cách: chọn đáp án (đáp án nhiễu lấy từ "lỗi hay gặp"), tự gõ, thẻ ghi nhớ — tính vào mục tiêu ngày và chuỗi ngày học. Sao lưu JSON có kèm collocation.
- **Ghép thẻ** (`/match`, `MatchPanel`, `lib/matchGame.js`): ghép từ với nghĩa tiếng Việt hoặc nghĩa tiếng Anh; mỗi ván tối đa 6 cặp, chọn tổng 6–30 cặp; nguồn từ: tất cả / hay quên / đến hạn, lọc theo chủ đề + nhãn. Đúng thì thẻ biến mất, sai rung + tính lỗi; kết quả có thời gian, sao, kỷ lục (lưu trên máy) và danh sách từ ghép sai. Như Quiz: mỗi từ ghi 1 lượt `source = 'match'` (migration 032) — tính mục tiêu ngày và chuỗi ngày học, không đổi lịch ôn.
- **Đọc & ghi chú** (`ReadingPanel`): 2 phần — **Câu / đoạn ngắn** (1–vài câu, ≤1000 ký tự; một ô bản dịch tự viết, lưu cả câu vào Câu giao tiếp với nghĩa = bản dịch, danh sách các câu đã lưu) và **Bài đọc dài** (chia đoạn theo dòng trống, mỗi đoạn một ô bản dịch song song). Không có dịch máy. Bôi đen để ghi chú từ vựng / ngữ pháp / câu thông dụng; nút "Từ mới" gạch chân các từ chưa có trong Sổ từ ngay trong bài. Bảng `readings` (migration 019; `kind` + `translations` ở migration 029). **Bộ bài đọc** (migration 031, `ReadingCollectionDialog`): gom bài (trang sách, mẩu tin) thành bộ có thứ tự trang; bài không thuộc bộ nào nằm ở "Ghi chú". Mỗi bộ gắn một chủ đề từ vựng (tạo ngay khi tạo bộ, hoặc chọn chủ đề có sẵn) — từ / câu lưu từ bài trong bộ vào chủ đề đó; chuyển bài vào bộ thì hỏi chuyển luôn các mục đã lưu; nút "Học chủ đề này" mở tab Học lọc sẵn (`lib/studyIntent.js`). Mỗi ghi chú do người học chọn: thêm vào Sổ từ, thêm vào Câu giao tiếp, hoặc để nguyên trong ghi chú; đã có cùng chữ thì chỉ liên kết.
- **Lịch ôn thông minh** (`/smart-schedule`, `lib/reviewSignals.js`): đang THU THẬP dữ liệu (thời gian trả lời, đáp án sai ở Quiz/Chính tả, mã buổi học — migration 030), chưa có lịch ôn riêng. Thông báo "Có gì mới" 1 lần/tài khoản, công tắc + tải lịch sử ôn trong Cài đặt, tiến độ N/1000 ở Thống kê, thẻ "Dữ liệu FSRS" ở Quản trị. Quy tắc dữ liệu và dự thảo chính sách: `LICH-ON-THONG-MINH.md` ở thư mục gốc.
- **Cộng đồng — chia sẻ chủ đề** (`/explore`, nút 🌐 ở trang Chủ đề): công khai một chủ đề cá nhân, hoặc chủ đề NHÓM nếu là trưởng nhóm (chỉ từ vựng; migration 023, 027 — chủ đề nhóm ghi "của nhóm …", mọi trưởng nhóm duyệt đề xuất/nhận thông báo) cho mọi người đã đăng nhập. Trang **Khám phá** tìm theo tên/mô tả/người chia sẻ. **Lưu vào thư viện** = học thẳng chủ đề đó với lịch ôn riêng, chỉ đọc, tự thấy chỉnh sửa của người chia sẻ (bảng `deck_follows`; BE gắn `followed: true` trên `GET /decks`); **Sao chép** = bản riêng độc lập. Chỉ hiện tên hiển thị, chưa đặt tên thì "Người học #XXXX" — không bao giờ email. Ngừng chia sẻ: người đã lưu vẫn học tiếp, trừ khi chủ sở hữu chọn thu hồi. **Nhận xét** (migration 024): cho cả chủ đề hoặc từng từ trong trang xem chủ đề; người viết và chủ chủ đề xoá được (xoá mềm, còn lưu để kiểm duyệt); tối đa 20 nhận xét/10 phút; bắt buộc đã xác nhận email khi `COMMUNITY_REQUIRE_VERIFIED_EMAIL` bật (mặc định theo `EMAIL_VERIFICATION`). Tên ẩn danh "Người học #XXXX"/"Learner #XXXX" do giao diện ghép theo ngôn ngữ (BE gửi `*_name` + `*_tag`). **Đề xuất chỉnh sửa** (migration 025): người khác đề xuất sửa/thêm/xoá từ (không sửa thẳng được); chủ chủ đề duyệt ở mục "Đề xuất chờ duyệt" khi mở chủ đề của mình trong Khám phá (nhãn "N chờ duyệt" ở trang Chủ đề dẫn thẳng tới đó) — so sánh bản hiện tại/bản đề xuất, Đồng ý/Từ chối kèm ghi chú; từ đã bị sửa sau lúc đề xuất thì cảnh báo xung đột trước khi ghi đè; từ đã bị xoá thì đề xuất "hết hiệu lực". Người đề xuất xem kết quả ở "Đề xuất của tôi" (trang Khám phá) và rút lại được đề xuất đang chờ. Tối đa 30 đề xuất/giờ. **Kiểm duyệt & thông báo** (migration 026): nút 🚩 Báo cáo cho chủ đề/nhận xét/đề xuất; tab "Kiểm duyệt cộng đồng" trong trang Quản trị (super admin) để ẩn/bỏ ẩn chủ đề và nhận xét, chặn/bỏ chặn người dùng khỏi cộng đồng (vẫn học được), đóng báo cáo. Thông báo khi có nhận xét/đề xuất mới ở chủ đề của mình và khi đề xuất của mình được duyệt: số chưa đọc trên mục Khám phá (`hooks/useCommunityUnread.js`, hỏi lại mỗi 5 phút và khi quay lại tab) + Web Push tới thiết bị đã bật nhắc học, gom tối đa 1 lần/15 phút.
- **Chủ đề và chủ đề con**: từ vựng nằm trong _chủ đề con_ (bảng `decks`), nhiều chủ đề con gom thành một _chủ đề_ (bảng `chapters`; trong code vẫn gọi là deck/chapter), VD chủ đề "Unit 1" gồm các chủ đề con "Bài 1" … "Bài 10". Tạo/đổi tên/xoá chủ đề ở tab Chủ đề; xếp chủ đề con vào chủ đề bằng nút Sửa (tạo chủ đề mới ngay trong hộp thoại được). Chủ đề con xếp theo số tự nhiên (Bài 2 trước Bài 10). Mọi bộ lọc (Học, Quiz, Chính tả, IPA, Từ vựng, Câu giao tiếp) có lựa chọn "Cả chủ đề". Xoá chủ đề không xoá chủ đề con hay từ nào. Chủ đề của nhóm theo đúng quyền nhóm: chỉ trưởng nhóm tạo/sửa. Logic thuần ở `src/lib/chapters.js`.
- **Sao lưu & khôi phục**: xuất JSON/CSV toàn bộ từ vựng, nhập hàng loạt từ file CSV/JSON (tự tạo chủ đề thiếu, tự bỏ qua từ trùng và dòng vượt giới hạn độ dài, file lớn được gửi theo lô 500 từ).
- **Quên mật khẩu**: gửi email chứa link đặt lại mật khẩu (qua tuvung-api).
- Hướng dẫn 3 bước cho người mới, badge nhắc số từ cần ôn, phím tắt khi học (Space lật thẻ, 1-4 chấm điểm).
- **Error boundary 2 lớp**: lỗi trong 1 tab (VD: Học) chỉ hiện thông báo "Thử lại" ngay trong tab đó, các tab khác vẫn dùng bình thường; nếu lỗi nghiêm trọng hơn ở tầng gốc (Provider), mới cần tải lại trang.
- **PWA cài được, cache offline** qua `vite-plugin-pwa`, đủ bộ icon (192/512/512-maskable) + thẻ meta riêng cho iOS để "Thêm vào Màn hình chính" mở full-screen đúng chuẩn. Chi tiết ở mục riêng bên dưới.
- **Trợ năng tiếp cận**: dùng được hoàn toàn bằng bàn phím (kể cả lật flashcard, modal có bẫy Tab + Escape), label/ARIA đầy đủ cho trình đọc màn hình, màu chữ đạt chuẩn tương phản WCAG AA. Chi tiết ở mục riêng bên dưới.
- **Trạng thái tải & phản hồi mượt hơn**: màn hình chờ ban đầu hiện khung xương (skeleton) đúng bố cục thay vì spinner trống trơn; các nút gửi lên server (tạo chủ đề, lưu/cập nhật từ, tạo chủ đề nhóm) tự vô hiệu hoá + hiện spinner trong lúc chờ để không bấm trùng; chuyển câu hỏi trong Quiz/Chính tả có hiệu ứng mờ dần mượt hơn; các nút bấm được (tab, thẻ đáp án, bước hướng dẫn...) có phản hồi bấm nhẹ (thu nhỏ) để cảm giác "chạm" rõ ràng hơn. Toàn bộ tự tắt khi hệ điều hành bật "giảm chuyển động" (`prefers-reduced-motion`). Chi tiết ở mục riêng bên dưới.
- **Tinh chỉnh responsive & PWA**: né notch/tai thỏ và thanh home-indicator trên điện thoại có viền cong (safe-area insets), vùng chạm các nút icon-only đủ lớn cho ngón tay trên thiết bị cảm ứng, thanh điều hướng không còn bị tràn/kẹt khi xoay ngang màn hình. Chi tiết ở mục riêng bên dưới.
- **Chế độ Sáng/Tối**: nút 🖥️/☀️/🌙 ở thanh điều hướng (và ở góc màn đăng nhập) xoay vòng Theo hệ thống → Sáng → Tối, tự nhớ lựa chọn cho lần sau, không nhấp nháy sai màu lúc tải trang. Chi tiết ở mục riêng bên dưới.
- **Nhóm học tập**: tự tạo nhóm (tự động thành trưởng nhóm) hoặc tham gia bằng mã mời; 1 người thuộc được nhiều nhóm. Trưởng nhóm xem danh sách thành viên, tạo lại mã mời, mời thành viên ra, và **đặt thành viên khác làm trưởng nhóm** (nhóm có thể có nhiều trưởng nhóm). Trưởng nhóm duy nhất phải chuyển quyền trước khi rời nhóm, để nhóm không bị mất người quản lý. Admin và super admin toàn hệ thống thấy và quản lý được mọi nhóm.
- **Bộ từ dùng chung trong nhóm**: trưởng nhóm tạo chủ đề cho nhóm (ở tab "Nhóm"); mọi thành viên xem/học được và thêm được từ vào đó, nhưng **chỉ trưởng nhóm mới sửa/xoá được từ** (kể cả từ do thành viên khác thêm) và đổi tên/xoá chủ đề. Mỗi người vẫn có lịch ôn (SRS) riêng cho từ dùng chung. Nhãn "khó nhớ 🚩" trên từ dùng chung cũng chỉ trưởng nhóm gắn/gỡ được.
- **Dashboard tiến độ cho trưởng nhóm**: bấm "Xem tiến độ thành viên" để thấy từng người — số từ đã học/tổng số từ, số lượt cần ôn hôm nay, tỉ lệ đúng quiz, lần ôn gần nhất — **chỉ tính trên bộ từ dùng chung của nhóm**, không bao giờ thấy tiến trình học từ vựng CÁ NHÂN của ai. Tải theo yêu cầu (bấm mới tải).
- **Vai trò & Quản trị 🛡️**: 3 cấp toàn hệ thống — người dùng, **admin** (quản lý mọi nhóm và nội dung nhóm, không xem được dữ liệu cá nhân của ai) và **super admin** (thêm tab "Quản trị": **dashboard tổng quan toàn hệ thống** — số tài khoản, người học hôm nay, lượt ôn, biểu đồ người học / lượt ôn / đăng ký mới theo ngày trong 7–90 ngày, chỉ là số gộp, không có dữ liệu của riêng ai; và mục Tài khoản: xem danh sách tài khoản, tìm theo email, bổ nhiệm/gỡ admin, khoá/mở khoá, xoá tài khoản). Vai trò "trưởng nhóm" trong từng nhóm vẫn giữ nguyên. Tài khoản bị khoá bị đăng xuất khỏi mọi thiết bị ngay, dữ liệu được giữ.
- **Bảo mật phía trình duyệt**: bản deploy trên Render gửi Content-Security-Policy `script-src 'self'` (chỉ chạy script của chính site, không có script inline nào), cùng `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`. Cấu hình ở `render.yaml`; host nơi khác thì cần tự đặt các header tương đương.
- **Tài khoản 👤** (nút ở thanh điều hướng): đổi mật khẩu (mật khẩu mới tối thiểu 8 ký tự), xem các **thiết bị đang đăng nhập** và đăng xuất từng thiết bị hoặc tất cả thiết bị khác, **xoá vĩnh viễn tài khoản** (nhập lại mật khẩu để xác nhận; nội dung đã góp vào nhóm được giữ lại cho nhóm).
- **Học khi mất mạng**: app nhớ một bản sao chủ đề/từ vựng trên máy (IndexedDB), nên mở được và học tiếp (Học, Quiz, Chính tả, ôn Câu giao tiếp) khi không có mạng. Câu giao tiếp có bản sao riêng (`phrases:<user>`) và dùng CHUNG hàng đợi với từ vựng (loại mục `phraseProgress`, xem `src/lib/outbox.js`) — một hàng đợi, một lần gửi lại, một con số chờ đồng bộ. Kết quả học lúc mất mạng được xếp hàng trên máy và **tự đồng bộ khi có mạng lại**, giữ đúng ngày ôn cho chuỗi ngày học (trong vòng 7 ngày). Dải "Đang ngoại tuyến" cho biết còn bao nhiêu kết quả chờ đồng bộ. Thêm/sửa/xoá từ, chủ đề, nhóm, câu giao tiếp vẫn cần mạng. Chi tiết ở `ARCHITECTURE.md`.

## Cấu trúc dự án

```
src/
  api/            — lớp gọi backend tuvung-api THUẦN TÚY: apiClient.js (giữ access token,
                    tự refresh phiên) + decksApi, wordsApi, progressApi, groupsApi, authApi,
                    settingsApi, reviewLogApi, phrasesApi — chỉ gọi endpoint, không có logic
                    nghiệp vụ (đó nằm ở contexts/)
  contexts/       — AuthContext, DataContext, GroupsContext, SettingsContext, ToastContext,
                    ConfirmContext — logic nghiệp vụ (toast, retry, cập nhật state...), gọi
                    xuống src/api/ thay vì tự gọi fetch
  hooks/          — hook React nhỏ dùng lại nhiều nơi (useDeckById, useAllTags, useOutbox, useCountUp)
  i18n/           — khởi tạo đa ngôn ngữ (i18next): dò/nhớ ngôn ngữ, danh sách LANGUAGES
  locales/        — file dịch: vi/ và en/, mỗi namespace 1 file (xem mục "Đa ngôn ngữ")
  lib/            — hàm THUẦN (không phụ thuộc React hay mạng — dễ unit test): srs.js + fsrs.js (lịch ôn FSRS),
                    stats.js, groupStats.js, permissions.js, dictionary.js (tra cứu + phát âm)...
  components/     — màn hình và khối của app: AuthScreen, Rail, StudyPanel, QuizPanel,
                    WordListPanel, AdminPanel (+ AdminOverview: dashboard cho super admin)...
  components/ui/  — bộ component shadcn/ui (Button, Input, Card, Dialog, Tabs, Table, Chart…) —
                    mọi điều khiển chuẩn lấy từ đây; quy ước dùng ở components/ui/README.md
  styles/         — globals.css (Tailwind v4, bảng màu, token shadcn sáng/tối), custom.css
                    (CSS của vài thành phần đặc thù: flashcard, thanh điều hướng, lưới IPA…)
                    và motion.css (toàn bộ chuyển động)
  App.jsx, main.jsx
public/           — manifest.json, icon.svg + icon-maskable.svg (nguồn) và các PNG xuất sẵn
                    (pwa-192.png, pwa-512.png, pwa-maskable-512.png, apple-touch-icon.png)
scripts/          — rasterize-icons.mjs: xuất lại các PNG trên từ icon.svg/icon-maskable.svg
                    khi sửa thiết kế icon (không chạy trong `npm run build` bình thường)
supabase-legacy/  — schema + migration của bản Supabase cũ, chỉ để tham khảo khi chuyển dữ liệu
```

Xem `ARCHITECTURE.md` để có sơ đồ ERD các bảng DB và giải thích luồng dữ liệu đầy đủ hơn.

## Quy trình phát triển (dev workflow)

- **Lint**: `npm run lint` (dùng `oxlint`, rất nhanh). Ngoài 2 rule cơ bản (rules-of-hooks,
  only-export-components), `.oxlintrc.json` còn bật thêm vài rule đáng giá — kèm ghi chú lý do
  ngay trong file cấu hình: `react/jsx-no-constructed-context-values` (bắt lỗi quên `useMemo()`
  value của 1 Context Provider — xem mục "Quy ước Context" trong `ARCHITECTURE.md`),
  `react/no-array-index-key`, và vài rule `jsx-a11y` (đã tắt hẳn `prefer-tag-over-role` — xem lý
  do trong file cấu hình). Vài chỗ cố ý có `// eslint-disable-next-line <rule>` kèm giải thích
  ngay cạnh (VD lớp phủ modal bấm ra ngoài để đóng) — đây là false positive đã xác nhận, không
  phải bỏ qua bừa.
- **Định dạng code (Prettier)**: `npm run format` (tự sửa) / `npm run format:check` (chỉ kiểm
  tra — chạy trong CI, xem bên dưới). Cấu hình ở `.prettierrc.json` (không dấu chấm phẩy, dùng
  nháy đơn — khớp văn phong code hiện có). Toàn bộ repo đã được format 1 lần bằng `npm run
format` và `format:check` hiện chạy trong CI để giữ nguyên trạng — mỗi lần sửa code, chạy
  `npm run format` trước khi commit (hoặc để `lint-staged`/pre-commit hook tự làm, xem bên dưới)
  để không bị CI chặn vì lệch định dạng.
- **Test**: `npm run test` (Vitest). Gồm 3 loại:
  - Test hàm thuần trong `src/lib/*.test.js` (VD `srs.test.js`, `stats.test.js`, `streak.test.js`,
    `resultMessage.test.js`, `authErrors.test.js`, `importExport.test.js`) — không cần DOM.
  - Test component trong `src/components/*.test.jsx` (React Testing Library + jsdom) — dựng lại
    component thật, mock các context hook (`useData`, `useGroups`...) thay vì gọi backend thật, để
    test nhanh và không phụ thuộc mạng. Bao phủ hầu hết các màn hình có logic đáng kể:
    `WordListPanel` (lọc + quyền sửa/xoá từ dùng chung), `StudyPanel` (lật thẻ, vuốt để chấm điểm,
    phím tắt, quyền gắn cờ khó nhớ, và 1 test dùng `React.Profiler` xác nhận vuốt không gây
    re-render thừa — xem mục Hiệu năng), `QuizPanel`/`SpellingPanel` (đủ 4 lựa chọn không trùng
    chữ, chấm đúng/sai, thông điệp khích lệ ở màn kết quả), `StatsPanel` (thông điệp theo chuỗi
    ngày + ăn mừng mốc chỉ 1 lần/tài khoản), `AuthScreen` (đăng nhập/đăng ký/quên mật khẩu, dịch
    lỗi đăng nhập hiển thị cho người dùng), `BackupCard` (xuất/nhập file, trạng thái đang xử lý),
    `SettingsModal`, `Rail`, `AddWordPanel` (validate bắt buộc nhập từ/nghĩa), `DecksPanel` và
    `GroupsPanel` (quyền quản lý chủ đề/nhóm theo vai trò admin/member).
  - Test Context trong `src/contexts/*.test.jsx` (VD `DataContext.test.jsx`, `ThemeContext.test.jsx`)
    — khác với test component ở trên, các test này render THẬT provider (chỉ mock lớp
    `src/api/*.js`), để kiểm tra đúng logic bên trong context — VD `DataContext.test.jsx` cố tình
    gọi `createDeck()` 2 lần liên tiếp để bắt đúng loại lỗi "stale closure" (quên khai 1 giá trị
    vào mảng dependency của `useCallback()`), xem "Quy ước Context" trong `ARCHITECTURE.md`.
- **Build**: `npm run build` (kiểm tra build production không lỗi).
- **Pre-commit hook (husky + lint-staged)**: sau `npm install`, chạy `git init` (nếu thư mục
  này chưa phải 1 git repo) rồi `npx husky` 1 lần để bật lại hook — mỗi lần `git commit`, hook
  tự chạy `oxlint` trên các file `.js`/`.jsx` đang stage rồi chạy toàn bộ `npm test`; commit bị
  chặn nếu lint lỗi cú pháp hoặc có test đỏ. Cấu hình ở `.husky/pre-commit` và mục
  `"lint-staged"` trong `package.json`. Muốn bỏ qua hook trong 1 trường hợp đặc biệt (không
  khuyến khích): `git commit --no-verify`.
- **CI (GitHub Actions)**: `.github/workflows/ci.yml` tự chạy format check + lint + test + build
  trên mỗi lần push/PR vào nhánh `main` — bắt lỗi ngay cả khi ai đó bỏ qua pre-commit hook bằng
  `--no-verify`. Yêu cầu `package.json` nằm ở gốc repo (tức là bạn `git init` ngay trong thư
  mục `tuvung-react` này rồi push) — nếu đặt trong thư mục con, sửa `working-directory` trong
  file workflow như ghi chú trong đó.

## Giao diện: shadcn/ui + Tailwind CSS

Toàn bộ điều khiển chuẩn của app (nút, ô nhập, thẻ, hộp thoại, tab, bảng, thông báo, biểu đồ) dùng
[shadcn/ui](https://ui.shadcn.com) trên Tailwind CSS v4. Component nằm trong
`src/components/ui/` — là mã nguồn của chính dự án, sửa trực tiếp được.

- **Thêm component mới**: `npx shadcn@latest add <tên>` (cấu hình sẵn ở `components.json`: style
  `new-york`, JavaScript, alias `@/` → `src/`). Các component hiện có được viết tay theo đúng
  cấu trúc của shadcn (lúc chuyển đổi không tải được registry), nên trước khi dùng lệnh trên để
  ghi đè một file đã có, hãy so sánh diff — vài file có điều chỉnh riêng cho app (VD `Button` mặc
  định `type="button"` và có prop `loading`; `NativeSelect` thay cho `Select` để dùng bộ chọn gốc
  của điện thoại).
- **Màu và giao diện sáng/tối**: token của shadcn (`--background`, `--primary`…) khai báo trong
  `src/styles/globals.css`, lấy từ bảng màu sẵn có của app; đổi giao diện bằng thuộc tính
  `data-theme` trên `<html>`. Trong JSX chỉ dùng class theo token (`bg-card`,
  `text-muted-foreground`…), không ghi mã màu.
- **Phần tự dựng**: tấm flashcard lật, nút chấm điểm, thanh điều hướng (rail / thanh dưới đáy),
  lưới IPA, biểu đồ hoạt động 7 ngày — không có trong shadcn nên giữ CSS riêng ở
  `src/styles/custom.css`.
- **Quy ước viết màn hình mới**: xem `src/components/ui/README.md`.

## Đa ngôn ngữ (i18n)

Giao diện có **tiếng Việt** (mặc định, ngôn ngữ gốc) và **tiếng Anh**, dùng `i18next` +
`react-i18next`.

- **Người dùng**: nút đổi ngôn ngữ (icon chữ + `VI`/`EN`) ở góc màn đăng nhập và trong thanh điều
  hướng (điện thoại: bảng "Khác"). Lần đầu mở app tự chọn theo ngôn ngữ trình duyệt; lựa chọn được
  nhớ trên máy (localStorage `tuvung-lang`), áp dụng cả khi offline.
- **File dịch**: `src/locales/<mã>/<namespace>.js` — mỗi màn/nhóm chức năng 1 namespace (`study`,
  `quiz`, `words`, `groups`, `admin`…), chữ dùng chung ở `common`. Trong code luôn gọi khoá đầy
  đủ: `t('study:card.reveal')`.
- **Số nhiều**: dùng `count` — tiếng Việt chỉ cần `khoá_other`, tiếng Anh cần `khoá_one` +
  `khoá_other`. Câu có thẻ lồng (in đậm, `<Kbd>`) dùng `<Trans>`.
- **Ngày, giờ, số**: qua `src/lib/format.js` (theo ngôn ngữ đang chọn), không gọi
  `toLocaleDateString('vi-VN')` trực tiếp.
- **Lỗi từ backend**: luôn hiển thị qua `apiErrorMessage(error)` (`src/lib/apiErrors.js`). Backend
  trả `message` tiếng Việt + `code`; ở tiếng Việt hiện thẳng `message`, ở ngôn ngữ khác dịch theo
  `code` (namespace `errors`), mã chưa có bản dịch thì dùng câu chung theo mã HTTP. Thêm mã lỗi mới
  ở backend → thêm 1 dòng vào `locales/*/errors.js`.
- **Không dịch**: dữ liệu của người dùng (từ, nghĩa, tên chủ đề, nhãn — kể cả nhãn `khó nhớ` do
  nút cờ gắn, vì nó là dữ liệu đã lưu), tiêu đề cột file CSV/JSON sao lưu (để file nhập lại được ở
  mọi ngôn ngữ), và email đặt lại mật khẩu (backend gửi, hiện chỉ có tiếng Việt).
- **Tải bản dịch**: tiếng Việt nằm trong gói chính (khởi tạo đồng bộ, lần vẽ đầu đã đúng chữ);
  các ngôn ngữ khác là **chunk riêng**, chỉ tải khi người dùng chọn tới (`loadLanguage` trong
  `src/i18n/index.js`) — đỡ cho đa số người dùng tiếng Việt 12KB nén mỗi lần mở app. Chunk đó vẫn
  nằm trong danh sách precache của Service Worker nên đổi ngôn ngữ lúc offline vẫn chạy. `main.jsx`
  chờ `languageReady` trước lần render đầu để không nhấp nháy tiếng Việt rồi mới đổi.
- **Thêm ngôn ngữ thứ ba**: chép thư mục `src/locales/en` thành mã mới, dịch, rồi thêm 1 dòng vào
  `LANGUAGES` và 1 dòng vào `LOADERS` trong `src/i18n/index.js`.
- **Test bảo vệ**: `src/locales/locales.test.js` báo lỗi khi tiếng Anh thiếu/thừa khoá so với
  tiếng Việt, khi biến `{{…}}` lệch nhau, hoặc khi code gọi một khoá không tồn tại. Test component
  chạy ở tiếng Việt; mỗi màn chính có test hiển thị tiếng Anh.

## Đáp án nhiễu của Quiz

`src/lib/quizDistractors.js` chấm điểm ứng viên thay vì lấy ngẫu nhiên: +3 nếu nghĩa dùng chung từ
với đáp án đúng, +2 cùng chủ đề, +1 chung nhãn; bằng điểm thì xáo trộn. Nhiễu ngẫu nhiên khiến
nhiều câu loại trừ được mà không cần biết từ — hỏi "mitigate" giữa "quả chuối / hạn chót / hàng
xóm" thì cái luyện được gần như bằng không.

## Chuyển động (animation)

Toàn bộ chuyển động khai báo ở một chỗ — `src/styles/motion.css` — và dùng trong JSX qua hằng
`MOTION` (`src/lib/motion.js`). Không dùng thư viện animation (không tăng dung lượng tải).

- **Có gì**: chuyển màn mờ dần + trồi nhẹ; danh sách hiện dần từng dòng (8 dòng đầu, phần còn lại
  vào cùng lúc); thẻ flashcard kế tiếp trượt vào; 4 nút chấm hiện lần lượt sau khi lật thẻ; đáp án
  đúng phồng nhẹ, đáp án sai lắc ngang (Quiz, Chính tả, IPA, 12 Thì); số liệu đếm lên (Thống kê,
  dashboard); cột biểu đồ 7 ngày lớn dần; 🎉 nảy khi xong phiên; vòng sáng quanh thanh mục tiêu lúc
  vừa đạt mục tiêu ngày.
- **Nguyên tắc**: nhanh (160–420ms), chỉ animate `transform`/`opacity`, mỗi chuyển động báo một
  thay đổi có nghĩa — không trang trí.
- **Giảm chuyển động**: người bật "Reduce motion" trong hệ điều hành không thấy animation nào (kể
  cả số đếm lên) — nội dung hiện ngay ở trạng thái cuối.
- **Thêm chuyển động mới**: thêm keyframe + class vào `motion.css`, thêm tên vào `MOTION`, và thêm
  class đó vào khối `prefers-reduced-motion` ở cuối file.

## Test đầu-cuối

Ngoài test riêng của frontend (`npm run test`) và backend, thư mục `e2e/` ở gốc dự án chạy trình
duyệt thật với frontend + backend + PostgreSQL thật: đăng ký, thêm từ, học, đồng bộ offline, nhóm,
quản trị, và các kiểm tra riêng cho điện thoại (giả lập iPhone/Android). Cách chạy và giới hạn:
xem `e2e/README.md`. Nên chạy trước mỗi lần deploy.

## Điều hướng theo URL

Mỗi màn có một đường dẫn riêng (`/`, `/quiz`, `/words`, `/phrases`…) — bảng ánh xạ ở `src/lib/routes.js`,
trạng thái ở `src/hooks/useTabRoute.js`. Trước đây cả app nằm ở `/` và tab chỉ là state trong bộ nhớ,
nên nút Back của trình duyệt (trên Android là nút Back vật lý) THOÁT khỏi app thay vì quay lại màn
trước, tải lại trang luôn rơi về tab Học, và không gửi được link một màn cho ai.

- Slug viết bằng tiếng Anh và KHÔNG đổi theo ngôn ngữ giao diện — link đã gửi/đã lưu bookmark vẫn
  dùng được sau khi đổi ngôn ngữ.
- Chuyển tab dùng `pushState`; `popstate` chỉ đổi state (đẩy thêm mục lịch sử ở đây sẽ làm người
  dùng kẹt vòng, Back mãi không ra).
- Đường dẫn lạ → `replaceState` về `/` (không phải push: Back không được đưa họ trở lại đường dẫn hỏng).
- Bản deploy cần SPA fallback — `render.yaml` đã có rewrite `/*` → `/index.html`.

## Bố cục theo cỡ màn hình

| Bề rộng cửa sổ       | Điều hướng                                                               | Vùng nội dung                                    |
| -------------------- | ------------------------------------------------------------------------ | ------------------------------------------------ |
| ≤ 720px (điện thoại) | Thanh dưới đáy 4 mục chính + bảng "Khác"                                 | 1 cột, hết bề ngang                              |
| 721–1099px           | Rail hẹp 88px (icon + nhãn nhỏ)                                          | 1 cột, tối đa 900px                              |
| ≥ 1100px (máy tính)  | Thanh bên 236px: icon + nhãn, chia nhóm Luyện tập / Thư viện / Cộng đồng | Canh giữa, tối đa 1120px, nhiều màn chia 2–3 cột |

- **Chia cột theo bề rộng THẬT của vùng nội dung**, không theo bề rộng cửa sổ: vùng nội dung là một
  container (`@container/main` trong `App.jsx`), các màn dùng biến thể `@4xl/main:` / `@5xl/main:` của
  Tailwind. Nhờ vậy đổi bề rộng thanh bên không phải sửa lại từng màn.
- Màn đang chia cột trên máy tính: Thống kê (2), 12 Thì (3 nhóm thì cạnh nhau), Chủ đề (2), danh
  sách Từ vựng và Câu giao tiếp (2), dashboard Quản trị (2), form tạo / tham gia nhóm (2).
- Thanh điều hướng tự nén trên màn hình thấp (laptop 768px) để không phải cuộn mới thấy "Đăng xuất".
- Thông báo nhanh: góc dưới phải trên máy tính, trên cùng ở điện thoại (`useMediaQuery`).

**Quy ước riêng cho máy tính**

- **Màn "làm một việc"** (Học, Quiz, Chính tả) bọc TOÀN BỘ nội dung — kể cả tiêu đề trang — trong
  `<FocusColumn>` (cột 560px canh giữa). Nếu không, trên màn rộng tiêu đề dạt sát trái còn thẻ/khung
  câu hỏi lại nằm giữa màn hình, cách nhau vài trăm pixel.
- **Khung thiết lập trước khi luyện** (chọn chủ đề, số câu) nằm trong `Card`, không để các ô nhập
  trôi nổi trên nền trang.
- **`<OptionKey index>`** hiện số phím tắt 1–4 ngay trên từng đáp án, chỉ ở bố cục máy tính — đó là
  cách duy nhất để biết phím nào ứng với đáp án nào mà không phải đếm.
- **`HOVER_ROW`** (`src/lib/motion.js`) làm nổi dòng mà con trỏ chuột đang chỉ tới trong các danh
  sách dài. Tailwind bọc sẵn `hover:` trong `@media (hover: hover)` nên điện thoại không bị ảnh hưởng.
- **Ô tìm kiếm** giới hạn 380px từ `@3xl/main` trở lên; ô nhập dài 1100px vừa mất cân đối vừa bắt
  mắt đi xa.
- **Hộp thoại dài** (Tài khoản) chia 2 cột từ `lg:` để không phải cuộn trong khi hai bên màn hình
  còn trống.

## Phím tắt (bản máy tính)

Dùng thư viện [`react-hotkeys-hook`](https://www.npmjs.com/package/react-hotkeys-hook). Bấm **`?`**
ở bất kỳ màn nào (hoặc nút bàn phím trên thanh điều hướng) để mở bảng phím tắt.

| Phím                                                | Tác dụng                                                                                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `?`                                                 | Mở bảng phím tắt                                                                                                                                |
| `/`                                                 | Nhảy vào ô tìm kiếm của màn đang mở (Từ vựng, Câu giao tiếp, Quản trị)                                                                          |
| `G` rồi `S` `Q` `E` `I` `T` `A` `W` `N` `P` `D` `G` | Chuyển sang Học, Quiz, Chính tả, IPA, 12 Thì, Thống kê, Từ vựng, Thêm từ, Câu giao tiếp, Chủ đề, Nhóm (`G` rồi `M`: Quản trị — chỉ super admin) |
| `Space` / `Enter`                                   | Học: lật thẻ · Quiz, IPA, 12 Thì: câu tiếp · Chính tả: từ tiếp                                                                                  |
| `1`–`4`                                             | Học: chấm Quên / Khó / Tốt / Dễ · Quiz, IPA, 12 Thì: chọn đáp án (cả bàn phím số)                                                               |
| `←` / `→`                                           | Học: chấm Quên / Tốt                                                                                                                            |
| `H`                                                 | Học: đánh dấu khó nhớ                                                                                                                           |
| `R`                                                 | Học: nghe phát âm                                                                                                                               |

- **Luật chung** (`src/hooks/useShortcut.js`, `src/lib/shortcuts.js`): phím tắt không chạy khi đang
  gõ trong ô nhập hay khi đang mở hộp thoại; `Enter`/`Space` nhường cho nút đang được focus (bấm
  Enter trên nút "Bộ lọc" là mở bộ lọc, không lật thẻ). Phím so theo vị trí phím nên không phụ
  thuộc bộ gõ tiếng Việt đang bật.
- **Thêm phím tắt cho một màn**: gọi `useShortcut('phím', hàm, { enabled })` trong component, rồi
  thêm dòng mô tả vào `ShortcutsDialog.jsx` và `locales/*/shortcuts.js`. Phím chuyển mục khai ở
  bảng `NAV_SHORTCUTS` — bảng phím tắt hiển thị đọc từ chính bảng này.

## Đưa từ vào app (nút thắt thật sự)

Nút thắt của một cuốn sổ từ vựng cá nhân không phải việc ôn mà việc NHẬP: người ta gặp từ mới lúc
đọc báo/xem phim rồi quên mất, vì phải mở app và gõ lại từ đầu. Ba đường vào, dùng chung form:

- **Từng từ** — có nút "Tra cứu" lấy IPA/phát âm/ví dụ từ dictionaryapi.dev. Dịch vụ này miễn phí,
  không cam kết, nên `src/lib/dictionary.js` phân biệt bốn kiểu hỏng và báo đúng việc nên làm:
  không có từ này (404 / trả rỗng), máy đang mất mạng, quá 8 giây không trả lời (huỷ bằng
  `AbortController`), dịch vụ lỗi / quá tải / trả dữ liệu hỏng. Trước đây mọi kiểu đều hiện "không
  tìm thấy từ này" — kể cả khi từ có thật mà dịch vụ đang sập. Ô nhập tay luôn dùng được.
- **Hàng loạt** — dán nhiều dòng `từ | nghĩa`.
- **Dán đoạn văn** (`PasteTextPanel` + `src/lib/extractWords.js`) — dán cả đoạn, app lọc bỏ từ chức
  năng và từ người học ĐÃ CÓ, hiện phần còn lại thành chip để chạm chọn. Mỗi từ được chọn mang theo
  **câu chứa nó** làm ví dụ (ngữ cảnh thật, quý hơn ví dụ từ điển) và xếp vào hàng chờ: lưu xong từ
  này thì form tự nạp từ kế tiếp, có nút "Bỏ qua từ này".
- **Chia sẻ từ app khác** — `share_target` trong `public/manifest.json` mở `/add?text=…`;
  `src/lib/sharedText.js` đọc một lần rồi dọn tham số khỏi URL. Một từ → điền thẳng vào form; cả
  đoạn → mở sẵn tab "Dán đoạn văn". Chỉ chạy khi app đã được CÀI (Android/Chrome); iOS chưa hỗ trợ.

## Nhắc học hằng ngày (thông báo đẩy)

Chuỗi ngày học chỉ thưởng cho người vốn đã nhớ mở app; thứ giữ được thói quen là một lời nhắc đúng
giờ. Ba mảnh:

- `public/push-sw.js` — phần Service Worker hiện thông báo và mở app khi bấm vào. Được nhập vào
  service worker do workbox sinh ra qua `workbox.importScripts` (vite.config.js), để giữ nguyên
  toàn bộ phần precache/offline sẵn có thay vì tự viết cả service worker.
- `src/lib/push.js` + `src/api/pushApi.js` — xin quyền, đăng ký với dịch vụ push của trình duyệt,
  gửi đăng ký lên máy chủ. Quyền chỉ được xin **ngay lúc người dùng bấm bật** trong SettingsModal:
  xin lúc vừa mở app là cách chắc nhất để bị từ chối vĩnh viễn.
- Backend `tuvung-api/src/jobs/sendReminders.js` — quyết định nhắc ai, lúc nào. Chạy mỗi giờ, nhưng
  **chỉ nhắc khi đúng giờ người đó chọn (theo múi giờ của họ), hôm đó chưa học, và còn thẻ đến hạn**.

**Lối vào ngoài hộp Cài đặt** (`src/components/ReminderPrompt.jsx`): trước đây nhắc học chỉ nằm
trong Cài đặt, ai không mở Cài đặt thì không biết là có. Nay màn "Hoàn thành phiên học" hỏi "Mai
nhắc bạn ôn tiếp nhé?" — đúng lúc người học vừa xong việc, và quyền vẫn chỉ xin khi họ bấm. Chỉ hiện
khi bật được thật (máy chủ có khoá, trình duyệt hỗ trợ, chưa bị chặn quyền, máy này chưa bật) và
chưa từng bấm "Không, cảm ơn" (nhớ theo trình duyệt). Phần xin quyền + đăng ký dùng chung với hộp
Cài đặt qua `src/lib/reminder.js`.

Khoá công khai VAPID lấy qua `GET /push/public-key` chứ không nhúng lúc build — đổi khoá chỉ cần
đổi biến môi trường ở backend. Máy chủ chưa cấu hình khoá → giao diện ẩn hẳn phần nhắc học.

Bật/tắt là của **tài khoản** (`user_settings.reminder_enabled`), còn đăng ký nhận là của **từng
máy** (`push_subscriptions`). Giao diện chỉ hiện "đang bật" khi cả hai cùng đúng — tắt ở điện thoại
là tắt cho cả tài khoản, nên máy tính không được tiếp tục hiện "đang bật" trong khi thực tế không
còn lời nhắc nào được gửi.

### Trên máy tính

- **"Gửi thử"** trong Cài đặt gửi ngay một thông báo qua `POST /push/test`, đi đúng đường mà lời
  nhắc thật đi (`tuvung-api/src/modules/push/deliver.js`). Không có nút này thì bật xong phải đợi
  tới giờ mới biết có chạy hay không — mà trên máy tính có cả chục thứ chặn thông báo nằm ngoài
  tầm với của app: Windows Focus Assist, chế độ Không làm phiền, trình duyệt không chạy nền.
  Gửi thử mà không còn đăng ký nào sống thì trả **409**, không trả "ok" rồi im lặng.
- **Quyền đã bị chặn**: `Notification.requestPermission()` trả `denied` ngay, không hiện hộp thoại
  nào. Nên giao diện đọc `Notification.permission` TRƯỚC (`notificationPermission()`), vô hiệu nút
  và chỉ đường mở lại (ổ khoá ở thanh địa chỉ) — thay vì để người dùng bấm vào một nút không phản ứng.
- Thông báo có 2 nút **"Học ngay" / "Để sau"** và `requireInteraction` để không tự biến mất sau
  ~20 giây. Trình duyệt/hệ điều hành nào không hỗ trợ thì lặng lẽ bỏ qua.
- Trình duyệt phải đang chạy (kể cả chỉ chạy nền) mới nhận được — không có cách nào vòng qua.

Giới hạn: iPhone chỉ nhận thông báo khi app đã được cài vào màn hình chính (iOS 16.4+).

### Kiểm thử

`src/lib/pushSw.test.js` nạp thẳng `public/push-sw.js` vào một môi trường service worker giả — đoạn
mã đó không bao giờ chạy lúc phát triển bình thường, nên lỗi ở đó rất dễ nằm im tới đúng lúc cần.
`src/contexts/SettingsContext.test.jsx` giả `apiClient` (không phải `settingsApi`) để kiểm **nội
dung thật của `PUT /settings`**: đã từng có lần `upsertUserSettings` bỏ rơi cả nhóm `reminder_*`,
máy chủ vẫn trả 200, mọi test vẫn xanh, mà `reminder_enabled` thì mãi là `false`.

## Từ mãi không thuộc (leech)

`word_progress.lapses` (migration 007) đếm số lần chấm "Quên" — chỉ tăng, không reset như
`repetitions`. Chạm ngưỡng `LEECH_THRESHOLD` (6, xem `src/lib/leech.js`): tự gắn nhãn "khó nhớ" một
lần để lọc được ở màn Từ vựng, và màn Học hiện lời nhắc kèm nút "Sửa thẻ này". Quên nhiều lần
thường là lỗi của tấm thẻ (nghĩa dài/trừu tượng, không có ví dụ) chứ không phải lỗi trí nhớ, nên
hành động đúng là mời sửa thẻ, không phải để nó quay vòng tiếp.

## Trợ năng tiếp cận (Accessibility)

- **Độ tương phản màu**: mọi cặp màu chữ/nền đang dùng đã được kiểm tra đạt chuẩn WCAG AA
  (≥4.5:1 cho chữ thường, ≥3:1 cho chữ lớn/viền UI). Vài màu gốc (chữ mờ trên mặt giấy
  flashcard, chữ đỏ cảnh báo trên nền tối, badge...) đã được chỉnh đậm hơn một chút cho đủ
  chuẩn — xem ghi chú ngay cạnh từng biến màu trong `src/styles/globals.css`.
- **Bàn phím**: mọi thao tác đều làm được không cần chuột — flashcard lật bằng Cách/Enter (kể
  cả khi không focus trực tiếp vào thẻ, nhờ phím tắt toàn trang), quiz chọn đáp án bằng phím
  1-4, tab đăng nhập/đăng ký chuyển bằng mũi tên trái/phải. Modal (đổi tên, cài đặt, hộp thoại
  xác nhận) tự focus khi mở, bẫy phím Tab để không "lọt" ra ngoài, đóng bằng Escape, và trả
  focus lại đúng chỗ khi đóng — do `Dialog`/`AlertDialog` của shadcn/ui (Radix) đảm nhiệm.
- **Trình đọc màn hình**: label liên kết đúng với ô nhập (`htmlFor`/`id`), nút chỉ có icon đều
  có `aria-label`, thông báo động (toast, hoàn tác, kết quả quiz/chính tả đúng-sai) dùng
  `aria-live`/`role="status"` để tự đọc mà không cần dò tìm, landmark ngữ nghĩa (`nav`, `main`)
  cho việc điều hướng nhanh giữa các vùng của trang.
- Test component (`src/components/*.test.jsx`) có vài test riêng cho các hành vi trợ năng này
  (VD đóng hộp thoại bằng Escape trong `SettingsModal.test.jsx`, lật flashcard bằng bàn phím trong `StudyPanel.test.jsx`) —
  chạy `npm run test` để xác nhận vẫn hoạt động đúng sau khi sửa code.

## Trạng thái tải & phản hồi mượt hơn

- **Khung xương lúc tải app (`AppShellSkeleton.jsx`)**: sau khi đăng nhập xong nhưng còn đang
  tải decks/words lần đầu, app hiện 1 bản mô phỏng đúng bố cục thật (thanh rail bên trái + các
  thẻ nội dung bên phải, có hiệu ứng "sáng lướt qua") thay vì chỉ spinner giữa màn hình trống —
  giảm cảm giác giật/khựng khi nội dung thật thay thế đột ngột. Có `role="status" aria-live`
  ẩn để trình đọc màn hình cũng biết đang tải.
- **Chống bấm đúp khi đang chờ mạng**: các nút gọi lên server dễ bị bấm nhiều lần (tạo chủ đề,
  lưu/cập nhật từ vựng, tạo chủ đề dùng chung trong nhóm) giờ tự vô hiệu hoá (`disabled`) và
  hiện spinner nhỏ (`aria-busy` cho trình đọc màn hình) trong lúc lệnh trước còn đang chờ phản
  hồi — tránh tạo trùng 2 bản ghi chỉ vì bấm nhanh tay hoặc mạng chậm. Có test riêng xác nhận
  hàm gọi API chỉ chạy đúng 1 lần dù bấm nhiều lần (`DecksPanel.test.jsx`,
  `AddWordPanel.test.jsx`, `GroupsPanel.test.jsx`).
- **Chuyển câu hỏi mượt hơn**: Quiz và Chính tả dùng lại hiệu ứng mờ dần sẵn có (`panel-fade`)
  cho từng câu hỏi/từ mới, không chỉ lúc vào/ra màn luyện tập nói chung.
- **Phản hồi khi bấm (micro-interaction)**: các phần tử bấm được trong toàn app (nút, tab, thẻ
  đáp án quiz, bước hướng dẫn onboarding...) thu nhỏ nhẹ khi giữ bấm, không chỉ riêng nút
  `.btn`, để cảm giác "chạm vào là có phản hồi" rõ ràng hơn.
- Mọi hiệu ứng chuyển động ở trên đều tự tắt khi hệ điều hành bật "giảm chuyển động"
  (`prefers-reduced-motion: reduce`), giữ nguyên từ trước.

## Tinh chỉnh responsive & PWA

- **Safe-area insets (notch/tai thỏ/thanh home-indicator)**: `index.html` đã khai báo
  `viewport-fit=cover` từ trước nhưng chưa dùng tới `env(safe-area-inset-*)` ở đâu cả — nghĩa là
  trên điện thoại có notch/tai thỏ hoặc thanh home-indicator (đặc biệt khi cài làm PWA full-
  screen), nội dung có thể bị che mất 1 phần ở các cạnh. Đã cộng thêm `env(safe-area-inset-*)`
  vào phần đệm (padding) của: thanh điều hướng trên cùng lúc ở chế độ điện thoại (`.rail` — né
  notch phía trên), thanh điều hướng dọc bên trái lúc ở chế độ máy tính/máy tính bảng (né notch
  bên trái khi máy xoay ngang), vùng nội dung chính `.main`, màn đăng nhập `#auth-screen`, và 2
  thành phần nổi cố định ở đáy màn hình (toast thông báo, thanh "Hoàn tác"). Trên máy không có
  notch, `env()` trả về 0 nên không đổi gì cả — chỉ có tác dụng đúng trên máy cần đến.
- **Xoay ngang màn hình không còn bị tràn**: điện thoại xoay ngang (chiều rộng > 720px nhưng
  chiều cao rất thấp) vẫn dùng layout thanh điều hướng DỌC như máy tính — trước đây 8 tab + logo
  - nút đăng xuất xếp dọc dễ cao hơn cả chiều cao màn hình và bị tràn ra ngoài (không cuộn được).
    Đã cho `.rail` tự cuộn dọc riêng (`overflow-y:auto`) khi nội dung của nó cao hơn viewport, để
    luôn xem/bấm được hết mọi tab dù màn hình xoay ngang thấp đến đâu.
- **Vùng chạm đủ lớn cho ngón tay**: vài nút chỉ có icon (cờ đánh dấu khó nhớ trên flashcard, nút
  ẩn/hiện mật khẩu, nút loa phát âm, các tab điều hướng lúc thu gọn trên điện thoại) trước đây
  nhỏ hơn mức 44×44px khuyến nghị cho thao tác chạm (WCAG 2.5.5 / Apple Human Interface
  Guidelines) — đã tăng lên đủ 44×44px, áp dụng riêng cho thiết bị cảm ứng qua
  `@media (hover: none) and (pointer: coarse)` (không đổi kích thước trên desktop dùng chuột).
- **Bộ icon PWA đầy đủ**: trước đây chỉ có 1 icon SVG dùng chung cho mọi mục đích (`any maskable`)
  — không đúng chuẩn, vì icon "maskable" cần chừa lề an toàn quanh nội dung để hệ điều hành tự cắt
  theo hình dạng riêng (tròn, vuông bo...) mà không mất góc. Đã tạo thêm `icon-maskable.svg`
  (nội dung thu nhỏ ~72%, canh giữa) và xuất bộ PNG chuẩn (`pwa-192.png`, `pwa-512.png`,
  `pwa-maskable-512.png`, `apple-touch-icon.png` 180×180 riêng cho iOS) khai báo đầy đủ trong
  `manifest.json` — giúp app hiện icon đúng và không bị cắt xén khi cài vào màn hình chính trên
  cả Android lẫn iOS. Xem thêm thẻ `apple-mobile-web-app-*` trong `index.html` để Safari mở app
  ở chế độ full-screen đúng chuẩn khi "Thêm vào Màn hình chính" (trước đây thiếu, Safari sẽ mở
  trong tab trình duyệt bình thường thay vì như 1 app riêng).
- Đã bỏ khoá `orientation: portrait-primary` trong `manifest.json` — app giờ dùng được ở cả 2
  chiều màn hình khi cài làm PWA, đi cùng với việc thanh điều hướng dọc giờ đã xử lý tốt trường
  hợp xoay ngang (mục phía trên).

## Chế độ Sáng/Tối

- **Nút đổi giao diện**: hình 🖥️/☀️/🌙 ở cuối thanh điều hướng bên trái (`Rail`) và ở góc trên
  bên phải màn đăng nhập/đăng ký (`AuthScreen`, vì lúc đó chưa có `Rail`). Mỗi lần bấm xoay vòng
  qua 3 trạng thái: **Theo hệ thống** (🖥️, mặc định — theo đúng cài đặt sáng/tối của hệ điều
  hành/trình duyệt) → **Sáng** (☀️) → **Tối** (🌙) → quay lại Theo hệ thống. `aria-label` đọc rõ
  cả trạng thái hiện tại lẫn giao diện đang hiển thị, dùng được hoàn toàn bằng bàn phím (Tab +
  Enter/Cách) như mọi nút khác trong app.
- **Chỉ lưu trên máy (`localStorage`), không đồng bộ qua máy chủ**: khác với cài đặt "số từ
  mới/ngày" (đồng bộ qua bảng `user_settings`), lựa chọn giao diện được lưu trong `localStorage`
  của trình duyệt (khoá `tuvung-theme`). Đây là chủ đích, không phải thiếu sót: giao diện cần áp
  dụng ngay lập tức, kể cả ở màn đăng nhập (trước khi có tài khoản để đồng bộ) và không thể chờ
  1 lượt gọi mạng tới máy chủ — vừa chậm vừa gây nhấp nháy sai màu lúc tải trang. Đổi máy/trình
  duyệt khác thì phải chọn lại (mặc định vẫn theo đúng hệ thống của máy đó, không phải màu sai).
- **Không nhấp nháy sai màu lúc tải trang (chống FOUC)**: `index.html` có 1 đoạn `<script>` nhỏ,
  chạy đồng bộ ngay đầu `<head>` (trước cả React) — đọc `localStorage`, nếu chưa từng chọn thì
  hỏi thẳng `window.matchMedia('(prefers-color-scheme: light)')`, rồi gắn luôn thuộc tính
  `data-theme` vào thẻ `<html>` **trước khi trang kịp vẽ (paint) lần đầu**. Nhờ vậy không có
  khoảnh khắc hiện màu tối mặc định rồi mới "giật" sang sáng (hay ngược lại) như cách làm chỉ
  set theme trong React sau khi component đã mount.
- **Bảng màu sáng đã kiểm tra chuẩn WCAG AA**: toàn bộ màu chữ/nền của giao diện sáng được tính
  lại bằng cùng công thức tương phản (relative luminance) đã dùng ở mục Trợ năng tiếp cận, đảm
  bảo ≥4.5:1 cho chữ thường và ≥3:1 cho chữ lớn/viền UI. Một số biến màu CSS trong
  `src/styles/globals.css` vốn đang dùng cho **2 vai trò khác nhau** (vừa làm màu nền/khối, vừa làm màu
  chữ trực tiếp) — 2 vai trò này cần độ sáng ngược nhau khi đổi sang nền sáng, nên thay vì ghi
  đè trực tiếp, các biến chữ được tách riêng: `--ink-fixed` (chữ đậm cố định trên các khối vàng/
  giấy vốn không đổi màu theo theme), `--gold-text`, `--sage-text` (chữ màu vàng/xanh lá đọc
  được trên nền sáng lẫn nền tối) — nối tiếp đúng quy ước đã có từ trước với `--brick-text`.
- **Mặt thẻ flashcard giữ nguyên "màu giấy"**: mặt trước/sau của flashcard (`--paper`) chủ ý
  KHÔNG đổi theo theme ở cả 2 chế độ, để giữ đúng cảm giác "tấm thẻ giấy" đặc trưng của app —
  chỉ có khung xung quanh, thanh điều hướng, nền trang, hộp thoại... mới đổi màu theo giao diện
  sáng/tối.
- **Chuyển màu mượt, tự tắt khi cần**: đổi giao diện có hiệu ứng chuyển màu nền/viền/chữ nhẹ
  nhàng (~0.2s) thay vì đổi phựt 1 phát; tự tắt khi hệ điều hành bật "giảm chuyển động"
  (`prefers-reduced-motion: reduce`), cùng cơ chế đã dùng ở mục Trạng thái tải & phản hồi bên
  trên.
- Có test riêng (`src/contexts/ThemeContext.test.jsx`) xác nhận: khởi động lần đầu theo đúng màu
  hệ thống, giữ nguyên lựa chọn đã lưu trước đó bất kể hệ thống đang màu gì, và bấm nút xoay đúng
  vòng Theo hệ thống → Sáng → Tối → Theo hệ thống kèm ghi/xoá `localStorage` đúng lúc.

## Trải nghiệm người dùng (UX)

- **Vuốt để chấm điểm (di động) + phím tắt mới (bàn phím)**: sau khi lật thẻ ở màn Học, có thể
  vuốt sang trái để chấm "Quên" hoặc sang phải để chấm "Tốt" — dùng chung 1 bộ xử lý cho cả
  chuột/chạm/bút qua Pointer Events (`onPointerDown/Move/Up/Cancel` + `setPointerCapture`), không
  viết riêng touch/mouse handler. Thẻ bám theo ngón tay theo thời gian thực khi đang kéo (tắt
  transition), rồi hoặc bay hẳn ra ngoài (vượt ngưỡng 90px) hoặc bật lại vị trí cũ (chưa đủ
  ngưỡng) khi buông tay. 2 mức còn lại (Khó/Dễ) vẫn cần bấm nút — không gán cho vuốt vì dễ nhầm
  hướng nếu có 4 lựa chọn. Trên bàn phím, phím **mũi tên trái/phải** (khớp đúng hướng vuốt) là
  alias cho Quên/Tốt, và phím **H** đánh dấu/bỏ đánh dấu "khó nhớ" cho thẻ đang xem — không cần
  rời tay khỏi bàn phím để với chuột. Tự tắt hiệu ứng bay/xoay khi hệ điều hành bật "giảm chuyển
  động" (`prefers-reduced-motion`), cùng quy ước đã dùng ở các hiệu ứng khác trong app.
- **Màn "Hoàn thành phiên học"**: học hết hàng đợi (khác với việc quay lại tab mà không còn gì đến
  hạn từ trước) hiện 1 màn tóm tắt có cảm giác "xong việc" — tổng số lượt đã ôn, chi tiết số lượt
  theo từng mức (Quên/Khó/Tốt/Dễ), 1 câu khích lệ ngắn (**cố ý trung lập/động viên ngay cả khi
  phần lớn chấm "Quên"** — SRS coi việc quên là bình thường, từ đó sẽ quay lại sớm hơn để ôn thêm,
  không phải một thất bại cần chê), và nút "Xem thống kê →" dẫn thẳng sang tab Thống kê.
- **Nút hành động ở các màn hình trống**: những chỗ trước đây chỉ hiện chữ gợi ý suông (VD "Chưa
  có từ nào") giờ có thêm nút bấm được ngay tại chỗ (`EmptyState` nhận thêm `actionLabel`/
  `onAction`) — Học/Quiz/Chính tả/Thống kê/Danh sách từ đều có nút "+ Thêm từ" dẫn thẳng sang tab
  Thêm từ; riêng màn "Không tìm thấy" ở Danh sách từ (đã có từ nhưng bộ lọc/tìm kiếm không khớp)
  có nút "Xoá bộ lọc" xoá luôn 3 điều kiện lọc tại chỗ, không cần tự đi xoá từng ô.
- **Thông điệp khích lệ ở màn kết quả Quiz/Chính tả**: cả 2 màn "Kết quả" dùng chung 1 hàm
  (`src/lib/resultMessage.js`) chọn câu khích lệ theo % đúng — kể cả điểm thấp cũng chỉ là lời mời
  luyện lại, không có câu nào mang tính chê bai, cùng tinh thần với màn Hoàn thành phiên học ở
  trên. Có test riêng (`resultMessage.test.js`) xác nhận đúng ngưỡng và xác nhận rõ không lẫn từ
  ngữ tiêu cực (tệ/kém/thất bại/dở).
- **Thông điệp theo chuỗi ngày + ăn mừng khi đạt mốc**: thẻ 🔥 ở Thống kê có thêm 1 dòng mô tả
  ngắn theo độ dài chuỗi hiện tại (`src/lib/streak.js` → `streakMessage`) — chuỗi = 0 chỉ mời "bắt
  đầu chuỗi mới", không có chữ "mất chuỗi" nào cả. Khi chuỗi **vừa đạt tới** 1 trong các mốc 3/7/
  30/100/365 ngày, hiện 1 thông báo ăn mừng (toast) — chỉ hiện đúng 1 lần cho mỗi mốc, mỗi tài
  khoản (`claimNewMilestone` tự nhớ qua `localStorage`, khoá riêng theo `user.id`, nên tài khoản
  khác trên cùng máy không ăn theo mốc đã đạt của người khác, và mở lại tab Thống kê nhiều lần
  không bị lặp lại thông báo). Có test riêng (`streak.test.js`) cho cả phần chọn câu chữ lẫn phần
  "chỉ ăn mừng 1 lần, đúng theo từng người dùng".
- Rà soát lại toàn bộ thông báo lỗi (toast) trong app, sửa 1 chỗ còn chung chung ("Lỗi: ...") ở
  `renameDeck` thành cụ thể ("Lỗi đổi tên: ...") để khớp với các thông báo lỗi khác trong app
  (đều nêu rõ đang làm việc gì khi lỗi xảy ra).

## Hiệu năng

- **Font tự host (không còn phụ thuộc Google Fonts lúc chạy)**: 3 họ chữ (Fraunces/Inter/IBM
  Plex Mono) trước đây tải qua `<link>` tới `fonts.googleapis.com`/`fonts.gstatic.com` — 2 domain
  KHÁC GỐC này nằm ngoài rule cache của Service Worker (rule cũ chỉ khớp `url.origin ===
self.location.origin`, xem `vite.config.js`), nên không được cache khi offline, và mỗi lần cache
  trình duyệt hết hạn phải tốn thêm round-trip mạng riêng cho font. Giờ font được cài qua
  `@fontsource/*` (npm) và import trong `src/main.jsx` — chỉ lấy đúng 2 bộ ký tự cần dùng
  (`latin` cho từ tiếng Anh, `vietnamese` cho giao diện tiếng Việt, bỏ qua cyrillic/greek/latin-ext
  không dùng tới) ở đúng các độ đậm đang cần. Nhờ vậy font trở thành tài nguyên CÙNG GỐC, tự động
  rơi vào rule cache có sẵn — và còn được thêm vào danh sách precache của Service Worker (mở rộng
  `globPatterns` sang `woff2`, xem `vite.config.js`) để có sẵn ngay từ lần cài PWA đầu tiên, dùng
  được cả khi offline mà không cần đợi lần fetch mạng nào trước đó.
- **Tải theo yêu cầu (code-splitting) 3 tab ít dùng hơn**: tab Thống kê, Chủ đề (kéo theo
  `BackupCard` + thư viện `papaparse` cho tính năng sao lưu CSV vốn hiếm khi bấm tới) và Nhóm được
  chuyển sang `React.lazy()` + `<Suspense fallback={<PanelLoading/>}>` trong `App.jsx`, thay vì
  `import` thường như trước. Mã JS của 3 tab này giờ nằm trong các chunk riêng, chỉ tải về đúng lúc
  người dùng thực sự mở tab đó — không còn nằm sẵn trong lần tải/parse đầu tiên của app (khi đó gần
  như chắc chắn đang ở tab Học, tab mặc định). Các tab thuộc luồng dùng chính (Học/Quiz/Chính tả/
  Danh sách từ/Thêm từ) vẫn giữ `import` thường để không có độ trễ tải phụ khi chuyển qua lại.
- **Danh sách cài sẵn (precache) chỉ chứa thứ người học thật sự cần**: chunk `AdminOverview`
  (recharts, ~375KB) chỉ dùng cho dashboard của super admin nhưng trước đây máy nào cài PWA cũng
  tải — chiếm 27% dung lượng cài. Đã loại khỏi precache bằng `globIgnores` trong `vite.config.js`;
  rule `StaleWhileRevalidate` vẫn cache nó sau lần mở đầu tiên nên super admin không mất gì. Kèm
  theo: bỏ độ đậm 500 của Fraunces (không chỗ nào dùng) và plugin `woff2Only` xoá các file `.woff`
  cũ mà `@fontsource` kèm theo bên cạnh `.woff2` (mọi trình duyệt chạy được app này đều đọc được
  woff2). Kết quả đo bằng chính output của `vite build`: precache **1375KB → 979KB (−29%)**, gói
  build bớt thêm 316KB file `.woff` không ai tải.
- **Tài khoản rất nhiều từ: app dùng được ngay, không chờ tải hết**: hạn mức là 20.000 từ, tức tối
  đa 20 trang gọi nối đuôi nhau — đo trên 4G chậm + CPU chậm 4 lần, chờ đủ mất **11,4 giây màn hình
  chờ**. Nay `fetchAllPages` nhận `onPage` và `DataContext` vẽ ngay sau TRANG ĐẦU: app dùng được sau
  **0,77 giây**, các màn khác (danh sách, chủ đề, tìm kiếm) làm việc được luôn, còn màn Học hiện tiến
  độ "đã tải N từ" cho tới khi đủ dữ liệu để biết từ nào đến hạn (13,3 giây ở mức 20.000 từ). Chỉ vẽ
  MỘT lần ở trang đầu: thử vẽ lại sau mỗi trang thì mỗi `setWords` dựng lại cả cây với mảng ngày càng
  to — đo được **97 giây** mới ra thẻ đầu tiên, tệ hơn hẳn so với chờ một lần.
- **Mở app là thấy thẻ ngay, dữ liệu mới về sau (bản sao trên máy trước)**: trước đây `DataContext`
  chờ máy chủ trả xong TOÀN BỘ từ + tiến trình rồi mới vẽ; bản sao trong IndexedDB chỉ được dùng khi
  mất mạng. Nay lần tải đầu của mỗi tài khoản vẽ ngay bằng bản sao đó rồi mới gọi máy chủ ở nền.
  Đo trên điện thoại giả lập, 4G chậm (1,6 Mbps, trễ 150ms) + CPU chậm 4 lần, tài khoản 5000 từ:
  **mở lại app 2,5 s → 0,80 s**; tài khoản 500 từ: 1,07 s → 0,70 s. Chỉ làm ở lần tải đầu — các
  lần `refreshAll` sau đó đang hiện dữ liệu mới hơn, đè bản sao cũ vào sẽ nhấp nháy ngược.
- **Ít lượt đi-về hơn khi mở app**: phân trang theo con trỏ nên các trang phải gọi nối đuôi nhau,
  mỗi lượt tốn 170–400ms trên 4G — số lượt mới là thứ quyết định thời gian chờ, không phải dung
  lượng (phản hồi đã nén brotli). Ba thay đổi: trang 500 → 1000 dòng; `GET /words` trả **kèm luôn
  tiến trình học** (bỏ hẳn `GET /progress` khi tải, xem `words.service.js`); và chuỗi ngày học +
  biểu đồ hoạt động đọc từ `GET /review-log/daily` (máy chủ gộp theo ngày, cắt ngày theo múi giờ
  trình duyệt gửi lên) thay vì tải từng lượt ôn — **2255 dòng / 122KB nén → 91 dòng / 0,4KB**. Từng
  lượt ôn vẫn tải, nhưng chỉ của HÔM NAY, vì giới hạn thẻ mỗi ngày cần `word_id`. Tổng cộng khi mở
  app với 5000 từ: **22 lời gọi / 653KB nén → 8 lời gọi / 317KB nén**, đăng nhập lần đầu 5,0 s → 3,6 s.
- **Vuốt thẻ ở màn Học không còn re-render theo từng khung hình kéo tay**: bản đầu tiên của tính
  năng vuốt để chấm điểm (xem mục Trải nghiệm người dùng ở trên) lưu độ lệch kéo tay bằng React
  state (`dragX`) — nghĩa là mỗi sự kiện `pointermove` (có thể bắn ra hàng chục lần/giây khi kéo)
  đều kích hoạt re-render lại cả `StudyPanel` (thanh lọc, progress bar, các nút chấm điểm...). Đã
  đổi sang lưu độ lệch bằng `useRef` và ghi transform/độ mờ nhãn "QUÊN"/"TỐT" THẲNG vào DOM qua ref
  trong `handlePointerMove` — không gọi `setState` nào trong lúc kéo, chỉ 1 lần `setState` duy nhất
  ở lúc bắt đầu và lúc buông tay (để bật/tắt CSS transition và chốt lại giá trị cuối). Có test
  riêng dùng `React.Profiler` đếm số lần `StudyPanel` thực sự render, xác nhận nhiều lần
  `pointermove` liên tiếp không thêm re-render nào trong khi DOM vẫn cập nhật đúng theo từng lần
  kéo.

- **Gõ ô tìm kiếm danh sách từ không còn khựng**: đo bằng Event Timing (từ lúc nhấn phím tới khung
  hình kế tiếp) trên Chromium, CPU chậm 4 lần, 5000 từ: trung vị **72–88ms → 24ms** mỗi ký tự, lâu
  nhất 144–200ms → 56ms; với 20.000 từ vẫn 24ms. Hai thay đổi trong `WordListPanel`: ô tìm kiếm tự
  giữ chữ đang gõ và đẩy việc lọc vào `startTransition` (lần vẽ khẩn cấp chỉ còn đúng cái ô, phần
  lọc bị bỏ dở nếu gõ tiếp); và chuỗi tìm kiếm viết thường của từng từ được tính một lần mỗi khi
  danh sách từ đổi, thay vì gọi `toLowerCase()` 3 lần cho mỗi từ ở mỗi phím gõ.

## Bước 1 — Chạy backend tuvung-api

App cần backend **tuvung-api** đang chạy. Làm theo mục "Chạy ở máy local" trong README của
tuvung-api (cài Postgres bằng `docker compose up -d`, `npm run migrate`, `npm run dev`). Mặc định
BE chạy ở `http://localhost:3000` và cho phép FE ở `http://localhost:5173` gọi tới (biến
`CORS_ORIGINS` của BE).

Vai trò toàn hệ thống có 3 cấp: **người dùng**, **admin** (quản lý mọi nhóm và nội dung nhóm) và
**super admin** (như admin, thêm tab "Quản trị" để quản lý tài khoản). Super admin bổ nhiệm/gỡ admin
ngay trong app; còn chính vai trò **super admin** thì không cấp được qua giao diện — cố ý, để không
ai tự leo thang quyền. Bật bằng SQL trên database của BE:

```sql
update users set role = 'super_admin' where lower(email) = 'email-cua-ban@vidu.com';
```

## Bước 2 — Cấu hình local

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm run dev              # http://localhost:5173
```

Nếu BE chưa chạy hoặc sai `VITE_API_URL`, màn đăng nhập sẽ báo "Không kết nối được máy chủ".

## Bước 3 — Deploy

FE sau khi build chỉ là file tĩnh (`npm run build` → thư mục `dist`), host ở đâu cũng được
(Render Static Site, Vercel, Netlify, Cloudflare Pages...):

1. Build command `npm run build`, thư mục xuất `dist`.
2. Biến môi trường lúc build: `VITE_API_URL` = URL thật của BE (VD `https://api.tenmien.com`).
3. Bên BE: đặt `CORS_ORIGINS` và `APP_URL` = URL thật của FE (xem README của tuvung-api).
4. **Nên dùng tên miền riêng cho cả hai** (VD `app.tenmien.com` + `api.tenmien.com`): cookie giữ
   phiên đăng nhập chỉ hoạt động ổn định khi FE và BE cùng 1 site. Hai địa chỉ `*.onrender.com`
   hay `*.vercel.app` khác nhau bị trình duyệt coi là 2 site khác nhau → Safari có thể chặn
   cookie, người dùng bị đăng xuất sau 15 phút.

## Ghi chú

- Phiên đăng nhập: access token chỉ nằm trong bộ nhớ (không localStorage), refresh token nằm
  trong cookie httpOnly do BE đặt — JS của trang không đọc được. Chi tiết ở đầu
  `src/api/apiClient.js`.
- Chuyển từ bản Supabase: bảng/cột dữ liệu giữ nguyên tên, người dùng cũ giữ được mật khẩu —
  xem mục "Chuyển dữ liệu từ Supabase" trong README của tuvung-api.
