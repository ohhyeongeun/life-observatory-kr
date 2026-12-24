// 개인 지표: 자산, 시간, 여섯 영역 점수, 행동 추천. 점수 기준은 편집자가 정한 값이며 화면에 그대로 공개합니다.
import { lifeExp, survival } from './actuarial.js';
import { REF } from './ref.js';
import { daysBetween, addDays } from './events.js';
const clamp = (x, a = 0, b = 100) => Math.min(b, Math.max(a, x));
const tot = o => Object.values(o).reduce((a, b) => a + (+b || 0), 0);

export const ASSETS = { cash: '현금·예금', kr: '국내 주식', us: '해외 주식', bond: '채권', gold: '금', crypto: '가상자산', pension: '연금 계좌', home: '부동산', jeonse: '전월세 보증금', other: '기타(차량 등)' };
export const DEBTS = { mortgage: '주택담보·전세 대출', credit: '신용대출·카드', other: '기타 빚(받은 보증금 등)' };
export const RISKY = ['kr', 'us', 'crypto', 'gold'];
export const ageOf = (p, today) => { const [y, m] = today.split('-').map(Number); return y - p.birthYear + (m - p.birthMonth) / 12; };
export const money = p => {
  const assets = tot(p.assets), debts = tot(p.debts), fin = ['cash', 'kr', 'us', 'bond', 'gold', 'crypto', 'pension'].reduce((a, k) => a + p.assets[k], 0);
  const risky = RISKY.reduce((a, k) => a + p.assets[k], 0);
  return { assets, debts, net: assets - debts, fin, risky, riskyShare: fin > 0 ? risky / fin : 0, save: p.income - p.spend - p.debtPay, saveRate: p.income > 0 ? (p.income - p.spend - p.debtPay) / p.income : 0,
    months: p.spend + p.debtPay > 0 ? p.assets.cash / (p.spend + p.debtPay) : 99, dsr: p.income > 0 ? p.debtPay / p.income : 0 };
};
export const timeBudget = p => {
  const commute = p.commuteMin / 60 * p.workDays, sleep = p.sleep * 7, chore = p.chore * 7;
  const free = Math.max(0, 168 - sleep - p.workH - commute - chore);
  return { sleep, work: p.workH, commute, chore, free, freeRetired: Math.max(0, 168 - sleep - chore), wage: p.workH + commute > 0 ? p.income / ((p.workH + commute) * 52.18 / 12) : 0 };
};
export const timeLeft = (p, today) => {
  const age = ageOf(p, today), e = lifeExp(age, p.sex, p.hazard), healthy = Math.max(e * 0.3, e - REF.life.ill[p.sex]), b = timeBudget(p);
  const pre = Math.min(healthy, Math.max(0, p.retireAge - age));
  return { age, e, healthy, endAge: age + e, freeHours: 52.18 * (pre * b.free + (healthy - pre) * b.freeRetired), q10: 1 - survival(age, 10, p.sex, p.hazard) };
};
export const parentMeet = p => p.parentAge > 0 ? { years: lifeExp(p.parentAge, p.parentSex), times: lifeExp(p.parentAge, p.parentSex) * p.parentVisits } : null;
export const due = (people, today) => people.map(x => ({ ...x, left: daysBetween(today, addDays(x.last, x.every)) })).sort((a, b) => a.left - b.left);

export const DOMAINS = { money: '재정', health: '건강', relation: '관계', time: '시간', growth: '성장', give: '기여' };
/** 영역별 [항목, 점수, 기준 설명] */
export const breakdown = (p, today) => {
  const m = money(p), t = timeBudget(p), ppl = due(p.people, today), yes = v => (v ? 100 : 0);
  const sleep = p.sleep >= 7 && p.sleep <= 9 ? 100 : clamp(100 - (p.sleep < 7 ? 7 - p.sleep : p.sleep - 9) * 40);
  return {
    money: [['비상금', clamp(m.months / 6 * 100), '생활비와 대출 상환 6개월분이면 100'], ['저축률', clamp(m.saveRate / 0.3 * 100), '생활비와 상환을 뺀 돈이 소득의 30%면 100'], ['빚 상환 부담', clamp(100 - m.dsr / 0.4 * 100), '소득의 40%면 0']],
    health: [['수면', sleep, '7~9시간이면 100'], ['신체활동', clamp(p.activity / 150 * 100), 'WHO 권고 주 150분이면 100'], ['비흡연', yes(!p.smoke), '흡연 0, 비흡연 100'], ['최근 2년 검진', yes(p.checkup), '받았으면 100']],
    relation: [['아플 때 부탁할 사람', yes(p.supSick), '있으면 100'], ['힘들 때 말할 사람', yes(p.supTalk), '있으면 100'], ['돈을 빌릴 사람', yes(p.supMoney), '있으면 100'], ['연락 주기 지킴', ppl.length ? ppl.filter(x => x.left >= 0).length / ppl.length * 100 : 0, '정한 주기를 지킨 비율']],
    time: [['주간 자유시간', clamp(t.free / 35 * 100), '주 35시간이면 100'], ['통근', clamp(100 - (p.commuteMin - 30) / 90 * 100), '하루 왕복 30분이면 100, 2시간이면 0']],
    growth: [['배움', clamp(p.learnH / 5 * 100), '주 5시간이면 100'], ['기록', clamp(Object.keys(p.notes).length / 10 * 100), '위키 문서 10개면 100']],
    give: [['봉사', clamp(p.volunteer / 4 * 100), '월 4시간이면 100'], ['기부', clamp(p.income > 0 ? p.donation / p.income / 0.01 * 100 : 0), '소득의 1%면 100']],
  };
};
export const scores = (p, today) => Object.fromEntries(Object.entries(breakdown(p, today)).map(([k, v]) => [k, Math.round(v.reduce((a, x) => a + x[1], 0) / v.length)]));

// won: 월 비용(만원), h: 월 시간, impact·proof: 1~5(편집자 판단)
export const ACTIONS = [
  ['walk', 'health', '주 150분 빠르게 걷기', 0, 10, 5, 5, '심혈관 질환과 조기 사망 위험을 낮춥니다.', 'https://www.who.int/news-room/fact-sheets/detail/physical-activity', p => p.activity < 150],
  ['quit', 'health', '금연 시작(보건소 클리닉 무료)', 0, 2, 5, 5, '흡연은 예방할 수 있는 사망의 큰 원인입니다.', 'https://www.who.int/news-room/fact-sheets/detail/tobacco', p => p.smoke],
  ['sleep', 'health', '기상 시각 고정하고 7시간 자기', 0, 0, 4, 4, '깨어 있는 시간의 질을 바꿉니다.', '', p => p.sleep < 7],
  ['checkup', 'health', '국가건강검진 받기', 0, 0.3, 4, 4, '대상자는 무료입니다.', 'https://www.nhis.or.kr/', p => !p.checkup],
  ['fund', 'money', '비상금 자동이체 만들기', 0, 0.2, 4, 3, '갑작스러운 지출이 고금리 빚이 되는 것을 막습니다.', 'https://finlife.fss.or.kr/', p => money(p).months < 6],
  ['refi', 'money', '대출 갈아타기 금리 비교', 0, 1, 4, 3, '금리 차이는 위험 없이 얻는 수익입니다.', 'https://finlife.fss.or.kr/', p => tot(p.debts) > 0],
  ['account', 'money', '잠든 계좌·카드 포인트 찾기', 0, 0.2, 2, 4, '한 번 조회로 끝납니다.', 'https://www.payinfo.or.kr/', () => true],
  ['insurance', 'money', '가입한 보험 모아 보고 중복 정리', 0, 0.5, 3, 3, '매달 나가는 고정비를 줄입니다.', 'https://cont.insure.or.kr/', () => true],
  ['benefit', 'money', '받을 수 있는 정부 혜택 조회', 0, 0.3, 3, 4, '신청하지 않으면 받지 못합니다.', 'https://www.gov.kr/', () => true],
  ['pension', 'money', '국민연금 예상액 확인하기', 0, 0.2, 3, 4, '은퇴 계산의 가장 큰 빈칸을 채웁니다.', 'https://www.nps.or.kr/', () => true],
  ['call', 'relation', '매주 한 사람에게 먼저 연락', 0, 2, 5, 4, '사회적 관계가 강한 사람의 생존 가능성이 더 높았습니다.', 'https://journals.plos.org/plosmedicine/article?id=10.1371/journal.pmed.1000316', () => true],
  ['meal', 'relation', '가까운 사람과 정기 식사', 6, 6, 4, 3, '약속을 고정하면 관계가 유지됩니다.', '', () => true],
  ['commute', 'time', '통근 하루 줄이기(재택·시차 협의)', 0, 1, 4, 3, '왕복 시간이 그대로 자유시간이 됩니다.', '', p => p.commuteMin >= 60],
  ['screen', 'time', '하루 30분 화면 시간 줄이기', 0, 0, 3, 2, '1년이면 약 180시간입니다.', '', () => true],
  ['learn', 'growth', '국비 훈련 과정 하나 듣기', 2, 16, 4, 3, '내일배움카드로 비용 대부분을 지원받습니다.', 'https://www.work24.go.kr/', p => p.learnH < 5],
  ['note', 'growth', '하루 한 문단 기록하기', 0, 5, 3, 3, '생각이 쌓여 나의 위키가 됩니다.', '#/wiki', () => true],
  ['volunteer', 'give', '한 달에 한 번 봉사', 0, 4, 3, 3, '가까운 봉사처를 찾을 수 있습니다.', 'https://www.1365.go.kr/', p => p.volunteer < 4],
  ['donate', 'give', '효과가 검증된 단체에 소액 기부', 3, 0.2, 5, 4, '같은 돈으로 더 많은 사람을 돕는 곳을 고릅니다.', 'https://www.givewell.org/', p => p.donation < p.income * 0.01],
  ['blood', 'give', '헌혈하기', 0, 1, 4, 4, '한 시간으로 할 수 있는 가장 직접적인 도움입니다.', 'https://www.bloodinfo.net/', p => ageOf(p, new Date().toISOString().slice(0, 10)) < 69],
].map(([id, dom, title, won, h, impact, proof, why, url, when]) => ({ id, dom, title, won, h, impact, proof, why, url, when }));
/** 가성비 = 영향 × 근거 × (1 + 영역 부족분) ÷ (1 + ln(1 + 월 총비용)). 시간은 시급의 절반으로 환산 */
export const rankActions = (p, today) => {
  const s = scores(p, today), w = timeBudget(p).wage;
  return ACTIONS.filter(a => a.when(p)).map(a => { const cost = a.won + a.h * w * 0.5; return { ...a, cost, value: a.impact * a.proof * (1 + (100 - s[a.dom]) / 100) / (1 + Math.log(1 + cost)) }; }).sort((a, b) => b.value - a.value);
};
