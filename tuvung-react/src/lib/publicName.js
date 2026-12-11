// Tên công khai của một người dùng ở trang cộng đồng: tên tự đặt, hoặc "Người học #3FA2" /
// "Learner #3FA2" theo ngôn ngữ giao diện. BE chỉ gửi `name` (null nếu chưa đặt) + `tag` (mã 4 ký
// tự cố định) — không bao giờ gửi email.
export const formatPublicName = (t, name, tag) => name || t('community:anonymous', { tag })

// "của nhóm Lớp B1" cho chủ đề nhóm, "của <tên người chia sẻ>" cho chủ đề cá nhân.
export const formatPublisher = (t, deck) =>
  deck.group_name
    ? t('community:byGroup', { name: deck.group_name })
    : t('community:byOwner', { name: formatPublicName(t, deck.owner_name, deck.owner_tag) })
