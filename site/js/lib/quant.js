// 순수 계산 함수. 브라우저와 수집기(Node)가 함께 씁니다.
export const sum = a => a.reduce((x, y) => x + y, 0);
export const mean = a => (a.length ? sum(a) / a.length : NaN);
export const sd = a => {
  if (a.length < 2) return NaN;
  const m = mean(a);
  return Math.sqrt(sum(a.map(x => (x - m) ** 2)) / (a.length - 1));
};
export const quantile = (a, p) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
};
/** x 이하인 관측치의 비율(동률은 절반). 0~1 */
export const pctRank = (a, x) => {
  if (!a.length) return NaN;
  let below = 0, eq = 0;
  for (const v of a) { if (v < x) below++; else if (v === x) eq++; }
  return (below + eq / 2) / a.length;
};
export const returns = v => v.slice(1).map((x, i) => x / v[i] - 1);
export const annVol = (v, periods = 252) => sd(returns(v)) * Math.sqrt(periods);
export const drawdowns = v => { let peak = -Infinity; return v.map(x => { peak = Math.max(peak, x); return x / peak - 1; }); };
export const maxDrawdown = v => Math.min(0, ...drawdowns(v));
export const rollingVol = (v, n = 20, periods = 252) => {
  const r = returns(v), out = [];
  for (let i = n; i <= r.length; i++) out.push(sd(r.slice(i - n, i)) * Math.sqrt(periods));
  return out;
};
export const corr = (a, b) => {
  const n = Math.min(a.length, b.length);
  if (n < 3) return NaN;
  const x = a.slice(-n), y = b.slice(-n), mx = mean(x), my = mean(y);
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sx * sy);
};
/** 역사적 시뮬레이션 VaR/CVaR. 손실을 양수로 돌려줍니다. */
export const histVaR = (rets, p = 0.95) => {
  const cut = quantile(rets, 1 - p), tail = rets.filter(r => r <= cut);
  return { var: Math.max(0, -cut), cvar: Math.max(0, -mean(tail)) };
};
/** 여러 시계열 [[날짜, 값]]을 공통 날짜로 맞춥니다. */
export const align = list => {
  const maps = list.map(s => new Map(s));
  const dates = [...maps[0].keys()].filter(d => maps.every(m => m.has(d))).sort();
  return { dates, values: maps.map(m => dates.map(d => m.get(d))) };
};
export const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** 원리금균등 월 상환액 */
export const payment = (principal, annualRate, months) => {
  if (principal <= 0 || months <= 0) return 0;
  const i = annualRate / 12;
  return i === 0 ? principal / months : principal * i / (1 - (1 + i) ** -months);
};

/** 전월세전환: 매수와 임차를 같은 보유기간으로 비교한 총비용(현재가치 아님, 기회비용 포함) */
export const buyVsRent = ({ price, loan, loanRate, years, deposit, monthlyRent, growth, altReturn, buyCost = 0.02, holdCost = 0.004, sellCost = 0.005 }) => {
  const n = years * 12, equity = price - loan, term = 360;
  const pay = payment(loan, loanRate, term), i = loanRate / 12;
  const left = loan <= 0 ? 0 : i === 0 ? loan * (1 - n / term) : loan * (1 + i) ** n - pay * (((1 + i) ** n - 1) / i);
  const endPrice = price * (1 + growth) ** years;
  const m = (1 + altReturn) ** (1 / 12) - 1;
  const fvAnnuity = p => (m === 0 ? p * n : p * (((1 + m) ** n - 1) / m));
  const fvLump = p => p * (1 + altReturn) ** years;
  // 두 선택 모두 '같은 돈을 투입하고 마지막에 손에 남는 돈'으로 비교
  const buyEnd = endPrice * (1 - sellCost) - Math.max(0, left);
  const buyOut = fvLump(equity + price * buyCost) + fvAnnuity(pay + (price * holdCost) / 12);
  const rentEnd = deposit;
  const rentOut = fvLump(deposit) + fvAnnuity(monthlyRent);
  return { buyCost: buyOut - buyEnd, rentCost: rentOut - rentEnd, pay, left: Math.max(0, left), endPrice };
};
export const breakEvenGrowth = p => {
  let lo = -0.2, hi = 0.3;
  for (let k = 0; k < 60; k++) {
    const g = (lo + hi) / 2, r = buyVsRent({ ...p, growth: g });
    if (r.buyCost > r.rentCost) lo = g; else hi = g;
  }
  return (lo + hi) / 2;
};

/** 시장 스트레스 0~100. 각 요소의 5년 내 백분위를 단순 평균합니다. */
export const riskScore = parts => {
  const ok = parts.filter(p => Number.isFinite(p.pct));
  return ok.length ? Math.round(mean(ok.map(p => p.pct)) * 100) : null;
};
export const riskBand = s => s == null ? ['자료 없음', 'none'] : s < 35 ? ['평온', 'good'] : s < 55 ? ['보통', 'neutral'] : s < 75 ? ['경계', 'warning'] : ['긴장', 'critical'];
