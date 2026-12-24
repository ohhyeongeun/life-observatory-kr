// 보험계리 계산. 사망력은 국가데이터처 2025년 생명표(2026-12-09 공표)의 요약값에 적합했습니다.
import { quantile, rng, normal } from './quant.js';

// e: [연령, 기대여명] 2025년 표. s: [시작연령, 경과연수, 생존확률].
// 40→80·100세는 2025년 표의 출생 기준 생존확률을 40세 생존율(남 .982, 여 .992, 2024년 표에서 역산)로 나눴고,
// 40→65세는 2024년 표, 20→40세는 20세 생존율을 .995/.996으로 가정한 값입니다.
export const ANCHORS = {
  m: { e: [[40, 42.2], [60, 24.0], [65, 19.8], [80, 8.8]], s: [[20, 20, 0.982 / 0.995], [40, 25, 0.889 / 0.982], [40, 40, 0.653 / 0.982], [40, 60, 0.014 / 0.982]] },
  f: { e: [[40, 47.6], [60, 28.6], [65, 23.9], [80, 11.0]], s: [[20, 20, 0.992 / 0.996], [40, 25, 0.948 / 0.992], [40, 40, 0.83 / 0.992], [40, 60, 0.048 / 0.992]] },
};
// 사망력의 로그를 연령 매듭 사이에서 직선으로 잇는 구간 지수 모형. 값은 각 매듭의 사망력 mu.
// scripts/fit-mortality.mjs 결과
export const KNOTS = [20, 40, 65, 80, 100];
export const PARAMS = { m: [0.00031176,0.0011957,0.0088189,0.041252,0.68339], f: [0.00014996,0.00082188,0.002495,0.024106,0.48025] };
export const MAX_AGE = 115;
/** 누적 사망력 H(20→x). 20세 미만은 20세 값, 100세 초과는 마지막 기울기를 씁니다. */
const cumHaz = (x, P) => {
  if (x <= 20) return P[0] * (x - 20);
  let H = 0;
  for (let i = 0; i < 4; i++) {
    const a = KNOTS[i], b = KNOTS[i + 1], c = Math.log(P[i + 1] / P[i]) / (b - a), end = i === 3 ? x : Math.min(x, b);
    H += Math.abs(c) < 1e-9 ? P[i] * (end - a) : P[i] / c * (Math.exp(c * (end - a)) - 1);
    if (x <= b) break;
  }
  return H;
};
/** x세가 t년 더 생존할 확률. k는 사망력 배수(1=평균) */
export const survival = (x, t, sex, k = 1, P = PARAMS[sex]) => (t <= 0 ? 1 : Math.exp(-k * (cumHaz(x + t, P) - cumHaz(x, P))));
export const lifeExp = (x, sex, k = 1, P = PARAMS[sex]) => {
  const h = 0.25, n = Math.max(1, Math.ceil((MAX_AGE + 5 - x) / h));
  let s = 0;
  for (let i = 0; i < n; i++) s += (survival(x, i * h, sex, k, P) + survival(x, (i + 1) * h, sex, k, P)) / 2 * h;
  return s;
};
/** 생존확률이 p가 되는 사망연령 */
export const deathAgeAt = (x, sex, p, k = 1) => {
  let lo = 0, hi = MAX_AGE + 10 - x;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (survival(x, m, sex, k) > p) lo = m; else hi = m; }
  return x + (lo + hi) / 2;
};
/** 연초 지급 생명연금의 현재가치(연 1 지급, defer년 거치, n년 한도) */
export const annuity = (x, sex, i, { defer = 0, n = Infinity, g = 0, k = 1 } = {}) => {
  let v = 0;
  for (let t = defer; t < Math.min(defer + n, MAX_AGE - x + 1); t++) v += survival(x, t, sex, k) * ((1 + g) / (1 + i)) ** t;
  return v;
};
/** 정기보험 일시납 순보험료(보험금 1, 연말 지급) */
export const termNSP = (x, n, sex, i, k = 1) => {
  let v = 0;
  for (let t = 0; t < n; t++) v += (survival(x, t, sex, k) - survival(x, t + 1, sex, k)) * (1 + i) ** -(t + 1);
  return v;
};
/** 정기보험 월납 순보험료(근사: 연납/12) */
export const termMonthly = (x, n, sex, i, k = 1) => termNSP(x, n, sex, i, k) / annuity(x, sex, i, { n, k }) / 12;
/** 인적자본: 은퇴까지 벌 순소득의 생존확률 가중 현재가치 */
export const humanCapital = ({ age, sex, retireAge, annualIncome, r, g, k = 1 }) =>
  retireAge <= age ? 0 : annualIncome * annuity(age, sex, r, { n: Math.floor(retireAge - age), g, k });

/** 자산이 수명보다 먼저 바닥날 확률. 모든 금액·수익률은 실질(물가 제거) 기준 */
export const lifetimeSim = ({ age, sex, k = 1, assets, annualSave, annualSpendRetired, retireAge, pension, pensionAge, mu, sigma, paths = 2000, seed = 7 }) => {
  const r = rng(seed), years = Math.max(1, 100 - Math.floor(age)), cols = Array.from({ length: years + 1 }, () => []);
  const drift = Math.log(1 + mu) - sigma * sigma / 2;
  let ruined = 0, ruinAges = [];
  for (let p = 0; p < paths; p++) {
    const u = r();
    let w = assets, broke = null;
    cols[0].push(w);
    for (let t = 1; t <= years; t++) {
      const a = age + t - 1;
      const flow = a < retireAge ? annualSave : (a >= pensionAge ? pension : 0) - annualSpendRetired;
      const z = normal(r); // 고갈된 뒤에도 뽑아야 조건을 바꿔도 같은 난수로 비교됩니다
      w = (w > 0 ? w * Math.exp(drift + sigma * z) : w) + flow;
      if (w < 0) { if (broke == null && flow < 0) broke = age + t; w = 0; }
      cols[t].push(w);
    }
    // 사망시점: S(t)=u가 되는 t. broke가 그보다 이르면 '살아서 고갈'
    if (broke != null && survival(age, broke - age, sex, k) > u) { ruined++; ruinAges.push(broke); }
  }
  return {
    ruin: ruined / paths,
    ruinAge: ruinAges.length ? quantile(ruinAges, 0.5) : null,
    fan: cols.map((c, t) => ({ age: age + t, lo: quantile(c, 0.1), mid: quantile(c, 0.5), hi: quantile(c, 0.9) })),
  };
};
