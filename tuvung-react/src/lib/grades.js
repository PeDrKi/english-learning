// 4 mức chấm thẻ ở tab Học — `q` khớp thang quality của lib/srs.js (0 = Quên … 3 = Dễ), `cls` là
// class màu của nút/chip trong styles/custom.css, `labelKey` là khoá dịch của nhãn (dịch lúc render: t(g.labelKey)).
export const GRADE_INFO = [
  { q: 0, cls: 'again', labelKey: 'study:grades.again' },
  { q: 1, cls: 'hard', labelKey: 'study:grades.hard' },
  { q: 2, cls: 'good', labelKey: 'study:grades.good' },
  { q: 3, cls: 'easy', labelKey: 'study:grades.easy' },
]
