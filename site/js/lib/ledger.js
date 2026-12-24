// 인생 대차대조표와 시간·건강 자본의 계리적 현재가치.
// 모든 금액은 만원, 오늘 물가 기준(실질)입니다. 할인율 i도 실질입니다.
import { survival, lifeExp, annuity, humanCapital, MAX_AGE } from './actuarial.js';
import { ageOf, money, timeBudget, timeLeft } from './life.js';

const WEEKS = 52.18;

/**
 * 건강하게 지내는 마지막 나이 A*.
 * 유병 기간이 생애 끝에 몰린다고 보고, x세부터 A*세까지의 생존 연수 기대값이
 * 건강 기대여명(healthy)과 같아지는 A*를 이분법으로 찾습니다.
 */
export const healthyCutoff = (x, sex, k, healthy) => {
  const lived = A => { const n = Math.max(0, A - x), h = 0.25, m = Math.ceil(n / h); let s = 0; for (let j = 0; j < m; j++) { const a = j * h, b = Math.min(n, a + h); s += (survival(x, a, sex, k) + survival(x, b, sex, k)) / 2 * (b - a); } return s; };
  let lo = x, hi = MAX_AGE + 5;
  if (lived(hi) <= healthy) return hi;
  for (let j = 0; j < 50; j++) { const m = (lo + hi) / 2; if (lived(m) < healthy) lo = m; else hi = m; }
  return (lo + hi) / 2;
};

/**
 * 시간 자본: 앞으로 건강하게 깨어 있는 자유시간의 기대값과 현재가치.
 * 해마다 생존확률을 곱하고 (1+i)^t로 할인합니다. 시간 한 단위의 값은 통근까지 넣은 실질 시급(기회비용)입니다.
 */
export const timeCapital = (p, today, i = 0.02) => {
  const x = ageOf(p, today), T = timeLeft(p, today), b = timeBudget(p), cut = healthyCutoff(x, p.sex, p.hazard, T.healthy);
  let hours = 0, pvHours = 0;
  for (let t = 0; x + t < cut; t++) {
    const frac = Math.min(1, cut - (x + t)), weekly = x + t < p.retireAge ? b.free : b.freeRetired;
    const w = survival(x, t, p.sex, p.hazard) * frac * weekly * WEEKS;
    hours += w; pvHours += w / (1 + i) ** t;
  }
  return { cutoffAge: cut, hours, pvHours, wage: b.wage, value: hours * b.wage, pv: pvHours * b.wage };
};

/**
 * 인생 대차대조표(가계의 경제적 대차대조표).
 * 자산: 순자산 + 은퇴까지 소득의 현재가치(인적자본) + 공적연금의 현재가치
 * 부채: 남은 생애 생활비의 현재가치(은퇴 전 월 지출, 은퇴 뒤 월 지출)
 * 빚 상환액은 이미 순자산에서 빚으로 뺐으므로 생활비에 넣지 않습니다.
 */
export const lifeBalance = (p, today, { i = 0.02, g = 0.005 } = {}) => {
  const x = ageOf(p, today), a = Math.floor(x), m = money(p), toRetire = Math.max(0, Math.floor(p.retireAge - x)); // humanCapital과 같은 기간
  const hc = humanCapital({ age: x, sex: p.sex, k: p.hazard, retireAge: p.retireAge, annualIncome: p.income * 12, r: i, g });
  const pension = p.pension * 12 * annuity(a, p.sex, i, { defer: Math.max(0, Math.round(p.pensionAge - x)), k: p.hazard });
  const spendPre = p.spend * 12 * annuity(a, p.sex, i, { n: toRetire, k: p.hazard });
  const spendPost = p.retiredSpend * 12 * annuity(a, p.sex, i, { defer: toRetire, k: p.hazard });
  const assets = m.net + hc + pension, liab = spendPre + spendPost, gap = assets - liab;
  const workAnnuity = annuity(a, p.sex, i, { n: toRetire, k: p.hazard });
  return {
    net: m.net, hc, pension, spendPre, spendPost, assets, liab, gap,
    funded: liab > 0 ? assets / liab : Infinity,
    // 부족분을 은퇴 전까지 메우려면 매달 더 모아야 하는 돈(생존 가중). 은퇴했으면 null
    extraMonthly: gap < 0 && workAnnuity > 0 ? -gap / workAnnuity / 12 : gap < 0 ? null : 0,
  };
};

/** 사망력 배수를 hr배로 바꿨을 때 늘어나는 기대여명(년)과 깨어 있는 시간 */
export const hazardGain = (p, today, hr) => {
  const x = ageOf(p, today), e0 = lifeExp(x, p.sex, p.hazard), e1 = lifeExp(x, p.sex, p.hazard * hr);
  const years = e1 - e0;
  return { years, wakingHours: years * 365.25 * (24 - p.sleep), e0, e1 };
};

/**
 * 금연으로 되찾는 기대여명(미국 대규모 코호트, 계속 흡연한 사람과 비교).
 * Jha 등, NEJM 2013;368:341-350. 25~34세 약 10년, 35~44세 9년, 45~54세 6년, 55~64세 4년.
 */
export const QUIT_YEARS = [[25, 10], [35, 9], [45, 6], [55, 4], [65, 0]];
export const quitGain = age => { if (age < 25) return 10; for (let j = QUIT_YEARS.length - 1; j >= 0; j--) if (age >= QUIT_YEARS[j][0]) return QUIT_YEARS[j][1]; return 10; };

/**
 * 건강 습관의 시간 수익률. 근거가 관찰연구의 연관성이라 인과 효과는 더 작을 수 있습니다.
 * activity: WHO는 신체활동이 부족한 사람의 사망 위험이 충분한 사람보다 20~30% 높다고 봅니다.
 *           부족→충분을 사망력 1/1.25 = 0.8배로 둡니다.
 */
export const ACTIVITY_HR = 0.8;
export const habitReturns = (p, today) => {
  const x = ageOf(p, today), out = [];
  const g = hazardGain(p, today, ACTIVITY_HR), spent = 2.5 * WEEKS * g.e1;
  out.push({ id: 'activity', name: '주 150분 운동', active: p.activity >= 150, years: g.years, gained: g.wakingHours, spent, ratio: spent > 0 ? g.wakingHours / spent : null,
    src: 'WHO 신체활동 fact sheet', url: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity' });
  if (p.smoke) { const y = quitGain(x); out.push({ id: 'quit', name: '금연', active: false, years: y, gained: y * 365.25 * (24 - p.sleep), spent: 0, ratio: null, src: 'Jha 등, NEJM 2013', url: 'https://www.nejm.org/doi/full/10.1056/NEJMsa1211128' }); }
  return out;
};
