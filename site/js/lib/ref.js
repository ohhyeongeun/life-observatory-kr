// 1년에 한 번쯤 바뀌는 기준값. 값을 고칠 때는 asOf와 url도 함께 고쳐 주세요. 금액 단위는 만원입니다.
export const REF = {
  wealth: { asOf: '2026년 3월 말', src: '국가데이터처 가계금융복지조사(2026-12-03)', url: 'https://eiec.kdi.re.kr/policy/materialView.do?num=290689',
    mean: 49799, median: 24260, top10: 119500, top10Share: 0.47, under3: 0.564, over10: 0.127, meanAsset: 59478, meanDebt: 9679, gini: 0.633 },
  income: { asOf: '2025년', src: '국가데이터처 가계금융복지조사(2026-12-03)', url: 'https://eiec.kdi.re.kr/policy/materialView.do?num=290689', mean: 7587, disposable: 6152, poverty: 15.2 },
  life: { asOf: '2025년', src: '국가데이터처 생명표(2026-12-09)', url: 'https://www.index.go.kr/unity/potal/main/EachDtlPageDetail.do?idx_cd=2758', m: 81.2, f: 86.9, all: 84.0, ill: { m: 16.2, f: 20.2 } },
  time: { asOf: '2024년', src: '통계청 생활시간조사(2025-07-28)', url: 'https://www.segye.com/newsView/20250728515141', sleep: 8 + 1 / 60, leisure: 5 + 8 / 60 },
  social: { asOf: '2025년', src: '국가데이터처 사회조사', url: 'https://www.index.go.kr/unify/idx-info.do?idxCd=8080', sick: 75.1, talk: 78.8, money: 51.4, isolated: 33.0 },
  policy: { asOf: '2027년', wage: 10700, wage26: 10320, pension: 10, health: 7.19, src: '2027년 제도 안내 보도', url: 'https://roothr.co.kr/blog/2027-labor-hr-changes/' },
};
export const CITIES = { 서울: [37.57, 126.98], 부산: [35.18, 129.08], 대구: [35.87, 128.6], 인천: [37.46, 126.71], 광주: [35.16, 126.85], 대전: [36.35, 127.38], 울산: [35.54, 129.31], 세종: [36.48, 127.29], 수원: [37.26, 127.03], 춘천: [37.88, 127.73], 청주: [36.64, 127.49], 전주: [35.82, 127.15], 창원: [35.23, 128.68], 제주: [33.5, 126.53] };
