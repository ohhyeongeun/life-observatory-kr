const pad = n => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const dow = s => new Date(s + 'T00:00Z').getUTCDay();
export const addDays = (s, n) => { const d = new Date(s + 'T00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** 기한이 주말이면 다음 월요일로 미룹니다(공휴일은 반영하지 않음) */
export const shift = s => (dow(s) === 6 ? addDays(s, 2) : dow(s) === 0 ? addDays(s, 1) : s);
const nth = (y, m, wd, n) => { const f = dow(iso(y, m, 1)); return iso(y, m, 1 + ((wd - f + 7) % 7) + (n - 1) * 7); };

const FIXED = [
  ...['2027-01-14', '2027-02-25', '2027-04-09', '2027-05-27', '2027-07-15', '2027-08-26', '2027-10-15', '2027-11-25'].map(d => [d, '금통위 기준금리 결정', '통화정책', '대출·예금 금리에 바로 영향을 줍니다.', 'https://www.bok.or.kr/portal/singl/crncyPolicyDrcMtg/listYear.do?menuNo=200755']),
  ...['2027-03-25', '2027-06-23', '2027-09-23', '2027-12-23'].map(d => [d, '한국은행 금융안정회의', '통화정책', '가계부채와 금융시스템을 점검합니다.', 'https://www.bok.or.kr/']),
  // 현지 발표일 다음 날(한국시간 새벽). 연준 2026-11-12 개정 일정, 10월은 금리 결정 없음
  ...['2027-01-28', '2027-03-18', '2027-04-29', '2027-06-10', '2027-07-29', '2027-09-16', '2027-11-18'].map(d => [d, '미국 FOMC 결과(한국시간 새벽)', '통화정책', '환율과 해외 금리에 영향을 줍니다. 연준의 잠정 일정입니다.', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm']),
];
const yearly = y => [
  [iso(y, 1, 15), '연말정산 간소화 서비스 개통', '세금', '홈택스에서 공제 자료를 내려받습니다.', 'https://www.hometax.go.kr/'],
  [shift(iso(y, 1, 25)), '부가가치세 확정신고 마감', '세금', '개인사업자 2기분입니다.', 'https://www.hometax.go.kr/'],
  [shift(iso(y, 1, 31)), '자동차세 연납 신청 마감', '세금', '1년치를 미리 내면 할인됩니다.', 'https://www.wetax.go.kr/'],
  [iso(y, 5, 1), '종합소득세·해외주식 양도세 신고 시작', '세금', '5월 한 달 동안 신고합니다.', 'https://www.hometax.go.kr/'],
  [shift(iso(y, 5, 31)), '종합소득세·근로장려금 정기신청 마감', '세금', '해외주식 양도세 신고도 같은 날 끝납니다.', 'https://www.hometax.go.kr/'],
  [shift(iso(y, 6, 30)), '자동차세 1기분 납부 마감', '세금', '', 'https://www.wetax.go.kr/'],
  [shift(iso(y, 7, 25)), '부가가치세 확정신고 마감', '세금', '개인사업자 1기분입니다.', 'https://www.hometax.go.kr/'],
  [shift(iso(y, 7, 31)), '재산세 납부 마감(주택 1/2·건물)', '세금', '', 'https://www.wetax.go.kr/'],
  [shift(iso(y, 9, 30)), '재산세 납부 마감(주택 1/2·토지)', '세금', '', 'https://www.wetax.go.kr/'],
  [shift(iso(y, 12, 15)), '종합부동산세 납부 마감', '세금', '', 'https://www.hometax.go.kr/'],
  [iso(y, 12, 31), '연금저축·IRP·ISA 올해 납입 마감', '절세', '금융사 처리 시간을 감안해 며칠 앞서 넣으세요.', 'https://100lifeplan.fss.or.kr/'],
  [iso(y, 12, 31), '국가건강검진 올해 수검 마감', '건강', '연말에는 예약이 몰립니다.', 'https://www.nhis.or.kr/'],
  [iso(y, 12, 31), '증시 연말 휴장', '시장', '', 'https://www.krx.co.kr/'],
  ...Array.from({ length: 12 }, (_, i) => [nth(y, i + 1, 4, 2), [2, 5, 8, 11].includes(i) ? '선물·옵션 동시 만기' : '옵션 만기', '시장', '장 막판 변동성이 커질 수 있습니다. 휴일이면 앞당겨집니다.', 'https://www.krx.co.kr/']),
];
/** from부터 days일 안의 일정 */
export const upcoming = (from, days, mine = []) => {
  const y = +from.slice(0, 4), to = addDays(from, days);
  return [...FIXED, ...yearly(y), ...yearly(y + 1), ...mine.map(e => [e.date, e.title, '내 일정', '', '', e.id])]
    .filter(e => e[0] >= from && e[0] <= to).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([date, title, kind, note, url, id]) => ({ date, title, kind, note, url, id }));
};
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 864e5);
const esc = s => s.replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
export const toICS = list => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//life-observatory-kr//KO', 'CALSCALE:GREGORIAN',
  ...list.flatMap((e, i) => ['BEGIN:VEVENT', `UID:${e.date}-${i}@life-observatory-kr`, `DTSTAMP:${e.date.replaceAll('-', '')}T000000Z`, `DTSTART;VALUE=DATE:${e.date.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replaceAll('-', '')}`, `SUMMARY:${esc(e.title)}`, e.note && `DESCRIPTION:${esc(e.note)}`, 'END:VEVENT'].filter(Boolean)), 'END:VCALENDAR', ''].join('\r\n');
