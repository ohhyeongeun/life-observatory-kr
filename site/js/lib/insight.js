// 매일 달라지는 것과 내가 바꿀 수 있는 것을 계산합니다. 금액은 만원입니다.
import { sd, mean, sum } from './quant.js';
import { lifetimeSim } from './actuarial.js';
import { money, timeLeft, scores, ageOf } from './life.js';
import { lifeBalance, ACTIVITY_HR } from './ledger.js';

/* ---------- 시장 ---------- */
const chg = (pts, rate) => pts.slice(1).map((p, i) => (rate ? p[1] - pts[i][1] : p[1] / pts[i][1] - 1));
/** 마지막 거래일의 움직임이 직전 60일 평소 폭의 몇 배인지(z). 큰 순서로 */
export const moves = (series, n = 60) => Object.entries(series).flatMap(([id, s]) => {
  if (!s.daily || s.daily.length < n + 2 || s.stale) return [];
  const rate = s.unit === '%', c = chg(s.daily, rate), last = c.at(-1), base = c.slice(-n - 1, -1), s0 = sd(base);
  return s0 > 0 ? [{ id, name: s.name, rate, change: last, z: (last - mean(base)) / s0, date: s.date }] : [];
}).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
/** 마지막 하루의 시장 움직임이 내 투자자산에 준 영향(대용 지수 기준) */
export const dayImpact = (assets, series) => {
  const fx = new Map(series.usdkrw?.daily || []);
  // 해외 자산은 자산 수익 구간과 같은 날짜의 환율만 곱합니다. 구간이 어긋난 환율을 섞지 않습니다.
  const r = (id, foreign = false) => {
    const d = series[id]?.daily; if (!d || d.length < 2) return 0;
    const [d0, v0] = d.at(-2), [d1, v1] = d.at(-1);
    const f = foreign && fx.has(d0) && fx.has(d1) ? fx.get(d1) / fx.get(d0) : 1;
    return v1 / v0 * f - 1;
  };
  const parts = [['국내 주식', assets.kr * r('kospi')], ['해외 주식', assets.us * r('sp500', true)], ['금', assets.gold * r('gold', true)], ['가상자산', assets.crypto * r('btc', true)]];
  return { total: sum(parts.map(p => p[1])), parts: parts.filter(p => p[1] !== 0) };
};
/** 원화로 바꾼 주간 시계열 */
export const krwWeekly = series => {
  const fx = new Map(series.usdkrw?.hist || []), k = id => (series[id]?.hist || []).filter(x => fx.has(x[0])).map(x => [x[0], x[1] * fx.get(x[0])]);
  return { kr: series.kospi?.hist || [], us: k('sp500'), gold: k('gold'), crypto: k('btc') };
};
/** 위험 기여도: 각 자산이 전체 변동성에서 차지하는 몫. 합은 1이고 분산 효과가 크면 음수도 됩니다 */
export const riskContribution = (holdings, weekly) => {
  const ks = Object.keys(weekly).filter(k => holdings[k] > 0 && weekly[k].length > 60); if (!ks.length) return null;
  const maps = ks.map(k => new Map(weekly[k])), dates = weekly[ks[0]].map(x => x[0]).filter(d => maps.every(m => m.has(d)));
  const R = maps.map(m => dates.slice(1).map((d, i) => m.get(d) / m.get(dates[i]) - 1)), T = sum(ks.map(k => holdings[k])), w = ks.map(k => holdings[k] / T);
  const port = R[0].map((_, t) => sum(w.map((x, j) => x * R[j][t]))), mp = mean(port), v = mean(port.map(x => (x - mp) ** 2));
  if (!(v > 0)) return null;
  const share = R.map((r, j) => { const m = mean(r); return w[j] * mean(r.map((x, t) => (x - m) * (port[t] - mp))) / v; });
  return { vol: Math.sqrt(v * 52), rows: ks.map((k, j) => ({ k, weight: w[j], risk: share[j] })), avgVol: sum(ks.map((_, j) => w[j] * sd(R[j]) * Math.sqrt(52))) };
};

/* ---------- 무엇을 바꾸면 가장 많이 달라지나 ---------- */
const clone = p => ({ ...p, assets: { ...p.assets }, debts: { ...p.debts } });
export const simInput = (p, today, mu, sigma) => { const m = money(p); return { age: Math.floor(ageOf(p, today)), sex: p.sex, k: p.hazard, assets: Math.max(0, m.fin - p.debts.credit), annualSave: m.save * 12, annualSpendRetired: p.retiredSpend * 12, retireAge: p.retireAge, pension: p.pension * 12, pensionAge: p.pensionAge, mu, sigma }; };
export const outcome = (p, today, { mu = 0.03, sigma = 0.12, paths = 800 } = {}) => {
  const T = timeLeft(p, today);
  return { ruin: lifetimeSim({ ...simInput(p, today, mu, sigma), paths }).ruin, funded: lifeBalance(p, today).funded, free: T.freeHours, years: T.e };
};
export const LEVERS = [
  { id: 'spend', name: '지금 생활비 10% 줄이기', when: p => p.spend > 0 && p.retireAge > 0, apply: p => { p.spend *= 0.9; } },
  { id: 'income', name: '소득 10% 늘리기', when: p => p.income > 0, apply: p => { p.income *= 1.1; } },
  { id: 'later', name: '은퇴 2년 늦추기', when: (p, a) => p.income > 0 && a < p.retireAge, apply: p => { p.retireAge += 2; } },
  { id: 'rspend', name: '은퇴 뒤 지출 10% 줄이기', when: p => p.retiredSpend > 0, apply: p => { p.retiredSpend *= 0.9; } },
  // 연기연금: 한 달에 0.6%, 1년에 7.2% 가산, 최대 5년
  { id: 'defer', name: '국민연금 2년 늦게 받기', when: (p, a) => p.pension > 0 && a < p.pensionAge && p.pensionAge <= 68, apply: p => { p.pensionAge += 2; p.pension *= 1.144; } },
  { id: 'move', name: '주 150분 운동 시작하기', when: p => p.activity < 150, apply: p => { p.activity = 150; p.hazard *= ACTIVITY_HR; } },
  { id: 'commute', name: '하루 통근 30분 줄이기', when: (p, a) => p.commuteMin >= 30 && p.workDays > 0 && a < p.retireAge, apply: p => { p.commuteMin -= 30; } },
];
/** 한 번에 하나씩 바꿨을 때의 차이. 같은 난수를 써서 차이만 남깁니다 */
export const whatIf = (p, today, opt) => {
  const base = outcome(p, today, opt), a = ageOf(p, today);
  return { base, rows: LEVERS.filter(l => l.when(p, a)).map(l => { const q = clone(p); l.apply(q); const o = outcome(q, today, opt); return { id: l.id, name: l.name, ruin: o.ruin - base.ruin, funded: o.funded - base.funded, free: o.free - base.free, years: o.years - base.years }; }).sort((x, y) => x.ruin - y.ruin) };
};

/* ---------- 변화 기록 ---------- */
export const snapshot = (p, today) => { const m = money(p); return { d: today, net: Math.round(m.net), save: +(m.saveRate * 100).toFixed(1), ...scores(p, today) }; };
/** 하루에 한 줄만 남깁니다 */
export const addSnapshot = (history, s, cap = 1500) => [...history.filter(x => x.d !== s.d), s].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-cap);

/* ---------- 붙여넣기 입력 ---------- */
/** '3억 2,000만원', '320', '3200000원' → 만원. 단위가 없으면 만원으로 봅니다 */
export const parseMoney = s => {
  const t = s.replace(/[,\s]/g, ''), neg = /^[-−]/.test(t), m = t.replace(/^[-−]/, '').match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)천(만)?)?(?:(\d+(?:\.\d+)?)(만)?)?(원)?$/);
  if (!m || (!m[1] && !m[2] && !m[4])) return null;
  // 천·끝수에 '만'이 공통으로 붙으면 천도 만원 단위로 읽습니다. 예: 5천500만원=5500, 5천500원=0.55 (만원)
  const cheonInManWon = Boolean(m[3] || m[5] || !m[6]);
  const cheon = !m[2] ? 0 : cheonInManWon ? +m[2] * 1000 : +m[2] / 10;
  const tail = !m[4] ? 0 : m[5] || !m[6] ? +m[4] : +m[4] / 10000;
  const v = (+m[1] || 0) * 10000 + cheon + tail;
  return neg ? -v : v;
};
const numOf = s => { const m = s.replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const minutes = s => { const h = s.match(/(\d+(?:\.\d+)?)\s*시간/), m = s.match(/(\d+)\s*분/); return h || m ? (h ? h[1] * 60 : 0) + (m ? +m[1] : 0) : numOf(s); };
const hours = s => (/분/.test(s) ? minutes(s) / 60 : numOf(s));
const yes = s => (/^(예|네|응|있|함|했|받|o|y|true)/i.test(s) ? true : /^(아니|없|안|비흡연|x|n|false)/i.test(s) ? false : null);
const sexOf = s => (/^(남|아버지|부$|m)/i.test(s) ? 'm' : /^(여|어머니|모$|f)/i.test(s) ? 'f' : null);
// [경로, 표시 이름, 읽는 함수, 최소, 최대, 예시]
export const INPUTS = [
  ['birth', '태어난 해와 달', null, 0, 0, '1990년 6월'], ['sex', '성별', sexOf, 0, 0, '남'], ['city', '사는 도시', s => s.replace(/(특별|광역)?(자치)?시$/, ''), 0, 0, '서울'],
  ['income', '월 소득(세후)', parseMoney, 0, 1e6, '320만원'], ['spend', '월 생활비', parseMoney, 0, 1e6, '220만원'], ['debtPay', '월 대출 상환', parseMoney, 0, 1e6, '45만원'],
  ['assets.cash', '현금·예금', parseMoney, 0, 1e8, '1500만원'], ['assets.kr', '국내 주식', parseMoney, 0, 1e8, '0'], ['assets.us', '해외 주식', parseMoney, 0, 1e8, '0'], ['assets.bond', '채권', parseMoney, 0, 1e8, '0'], ['assets.gold', '금', parseMoney, 0, 1e8, '0'], ['assets.crypto', '가상자산', parseMoney, 0, 1e8, '0'], ['assets.pension', '연금 계좌', parseMoney, 0, 1e8, '0'], ['assets.home', '부동산', parseMoney, 0, 1e8, '0'], ['assets.jeonse', '전월세 보증금', parseMoney, 0, 1e8, '1억 5000만원'], ['assets.other', '기타 자산', parseMoney, 0, 1e8, '0'],
  ['debts.mortgage', '집 관련 대출', parseMoney, 0, 1e8, '8000만원'], ['debts.credit', '신용대출·카드', parseMoney, 0, 1e8, '0'], ['debts.other', '기타 빚', parseMoney, 0, 1e8, '0'],
  ['retireAge', '은퇴 나이', numOf, 20, 100, '63'], ['retiredSpend', '은퇴 뒤 월 지출', parseMoney, 0, 1e6, '200만원'], ['pension', '예상 국민연금(월)', parseMoney, 0, 1e4, '100만원'],
  ['workH', '주 근로시간', hours, 0, 100, '42시간'], ['commuteMin', '하루 왕복 통근', minutes, 0, 600, '1시간 20분'], ['sleep', '하루 수면', hours, 0, 14, '7시간'], ['activity', '주간 운동', minutes, 0, 2000, '90분'], ['smoke', '흡연', yes, 0, 0, '아니오'], ['checkup', '최근 2년 검진', yes, 0, 0, '예'],
  ['parentAge', '부모님 나이(대략)', numOf, 0, 110, '63'], ['parentVisits', '한 해 부모님 만나는 횟수', numOf, 0, 366, '6'],
];
export const TEMPLATE = INPUTS.map(f => `${f[1]}: `).join('\n');
const norm = s => s.replace(/\([^)]*\)/g, '').replace(/[\s·,]/g, '');
/** 붙여넣은 글을 [경로, 이름, 값] 목록과 읽지 못한 줄로 나눕니다. 저장은 하지 않습니다 */
export const parseInput = (text, cities = null) => {
  const ok = [], bad = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim(), i = line.search(/[:：=]/); if (!line) continue;
    const key = i < 0 ? '' : norm(line.slice(0, i)), val = i < 0 ? '' : line.slice(i + 1).trim(), f = INPUTS.find(x => norm(x[1]) === key);
    if (f && !val) continue; // 비운 줄은 지금 값을 유지
    if (!f) { bad.push(line); continue; }
    if (f[0] === 'birth') { const m = val.match(/((?:19|20)\d\d)\D*(\d{1,2})?/), mo = m?.[2] ? +m[2] : null; if (m && +m[1] >= 1920 && +m[1] <= 2015 && (mo == null || (mo >= 1 && mo <= 12))) { ok.push(['birthYear', '태어난 해', +m[1]]); if (mo) ok.push(['birthMonth', '태어난 달', mo]); } else bad.push(line); continue; }
    const v = f[2](val);
    if (v == null || Number.isNaN(v) || (typeof v === 'number' && (v < f[3] || v > f[4])) || (f[0] === 'city' && cities && !cities.includes(v))) bad.push(line); else ok.push([f[0], f[1], v]);
  }
  return { ok, bad };
};
