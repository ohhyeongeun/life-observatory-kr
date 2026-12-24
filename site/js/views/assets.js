import { h, live, card, tile, form, num, won, pct, signed, note, table, btn, link, badge, today } from '../ui.js';
import { me, set, save } from '../store.js';
import { segments, lineChart } from '../charts.js';
import { ASSETS, DEBTS, money, timeLeft, timeBudget, scores, ageOf } from '../lib/life.js';
import { humanCapital, annuity, lifetimeSim } from '../lib/actuarial.js';
import { krwWeekly, riskContribution, whatIf, simInput } from '../lib/insight.js';
import { buyVsRent, breakEvenGrowth, quantile } from '../lib/quant.js';
// 자산별 충격 폭(편집자가 정한 가상 시나리오)
const SHOCK = [
  ['세계 금융위기형', '주식 급락, 원화 약세, 집값 하락', { kr: -0.45, us: -0.3, crypto: -0.6, gold: 0.1, bond: 0.02, pension: -0.25, home: -0.1 }],
  ['물가·금리 급등형', '주식과 채권이 함께 하락', { kr: -0.2, us: -0.2, crypto: -0.5, gold: 0.05, bond: -0.12, pension: -0.15, home: -0.08 }],
  ['국내 부동산 급락형', '집값 30% 하락, 보증금 일부 미회수', { kr: -0.15, home: -0.3, jeonse: -0.1, pension: -0.05 }],
  ['여섯 달 소득 중단', '모든 자산은 그대로, 생활비만 지출', {}],
];
const local = { price: 60000, loan: 30000, rate: 4.98, years: 8, deposit: 35000, rent: 0, alt: 4, growth: 2 }, sim = { mu: 3, sigma: 12 };
const mini = (o, defs, go) => h('div.form', defs.map(([k, l, u, step]) => h('label.field', h('span', l), h('span.unit', h('input', { type: 'number', step: step || 'any', value: o[k], onchange: e => { const v = e.target.valueAsNumber; if (Number.isFinite(v)) { o[k] = v; go(); } } }), h('em', u)))));

export default ({ market: M }) => {
  const t = today(), S = M.series; if (S.mortgage && local.rate === 4.98) local.rate = S.mortgage.last;
  const summary = () => {
    const p = me(), m = money(p), T = timeLeft(p, t), age = T.age, r = 0.02;
    const hc = humanCapital({ age, sex: p.sex, k: p.hazard, retireAge: p.retireAge, annualIncome: p.income * 12, r, g: 0.005 });
    const np = p.pension * 12 * annuity(Math.floor(age), p.sex, r, { defer: Math.max(0, Math.round(p.pensionAge - age)), k: p.hazard });
    const sc = scores(p, t), conv = [['건강', sc.health * p.prices.health], ['관계', sc.relation * p.prices.relation], ['자유시간', T.freeHours * p.prices.free / 10000]], extra = conv.reduce((a, c) => a + c[1], 0);
    return [
      h('div.tiles', tile('순자산', won(m.net), `자산 ${won(m.assets)}, 빚 ${won(m.debts)}`, 'hero'), tile('앞으로 벌 소득의 현재가치', won(hc), `${num(p.retireAge)}세까지, 생존확률과 실질 할인율 2% 반영`), tile('국민연금의 현재가치', won(np), `월 ${won(p.pension)}, ${num(p.pensionAge)}세부터 평생`), tile('확장 순자산', won(m.net + hc + np), '위 세 값의 합')),
      card('자산 구성', null, m.assets > 0 ? segments(Object.entries(ASSETS).map(([k, n]) => [n, p.assets[k]]), won) : note('아래에 자산을 입력하면 구성이 나타납니다.')),
      card('숫자로 치환되지 않은 자산', '단위가 다른 것은 기본적으로 더하지 않습니다',
        h('div.tiles', tile('건강', `${sc.health}점`, '생활습관 기준'), tile('관계', `${sc.relation}점`, `등록한 사람 ${p.people.length}명`), tile('건강한 자유시간', `${num(T.freeHours)}시간`, '기댓값')),
        h('label.switch', h('input', { type: 'checkbox', checked: p.convert, onchange: e => set('convert', e.target.checked) }), h('span', '원화로 환산해 보기')),
        p.convert && h('div', h('p', '1점 또는 1시간을 얼마와도 바꾸지 않겠습니까? 그 최소 금액을 넣어 보세요. 정답은 없고, 합계는 여러분의 가치관을 비추는 숫자입니다.'), form([['prices.health', '건강 1점', '만원'], ['prices.relation', '관계 1점', '만원'], ['prices.free', '자유시간 1시간', '원']]),
          h('div.tiles', ...conv.map(c => tile(c[0], won(c[1]))), tile('환산 포함 총합', won(m.net + hc + np + extra), extra ? `비재화 ${pct(extra / (m.net + hc + np + extra), 0)}` : '단가를 입력하세요')), note(`참고: 통근을 포함한 지금의 실질 시급은 ${num(timeBudget(p).wage * 10000)}원입니다.`))),
      card('충격이 오면', '지금 자산에 가상의 충격을 적용', table(['시나리오', '순자산 변화', '충격 뒤 순자산', '비상금으로 버티는 기간'], SHOCK.map(([n, d, sh], i) => { const loss = Object.entries(sh).reduce((a, [k, v]) => a + p.assets[k] * v, 0) - (i === 3 ? (p.spend + p.debtPay) * 6 : 0), burn = p.spend + p.debtPay; return [h('span', n, h('small', d)), won(loss), won(m.net + loss), burn ? num(p.assets.cash / burn, 1) + '개월' : '–']; }), 'nums'), note('충격 폭은 과거 위기를 참고해 편집자가 정한 가정입니다. 해외 자산은 원화 약세로 일부 상쇄된 값입니다. 버티는 기간은 생활비와 대출 상환을 모두 현금으로 낼 때입니다.')),
      contribution(p, M),
      vaR(p, M),
    ];
  };
  const house = h('div'), drawHouse = () => { const L = local, a = { price: L.price, loan: Math.min(L.loan, L.price), loanRate: L.rate / 100, years: L.years, deposit: L.deposit, monthlyRent: L.rent, altReturn: L.alt / 100 }, r = buyVsRent({ ...a, growth: L.growth / 100 }), be = breakEvenGrowth(a), cheap = r.buyCost < r.rentCost;
    house.replaceChildren(h('div.tiles', tile('매수 총비용', won(r.buyCost), `월 상환 ${won(r.pay)}`), tile('임차 총비용', won(r.rentCost), '보증금의 기회비용 포함'), tile('손익분기 집값 상승률', `연 ${signed(be * 100, 1, '%')}`, '이보다 오르면 매수가 유리')), h('p', `집값이 해마다 ${num(L.growth, 1)}% 오른다고 보면 ${L.years}년 동안 ${cheap ? '매수' : '임차'} 쪽 비용이 ${won(Math.abs(r.buyCost - r.rentCost))} 적습니다.`)); };
  drawHouse();
  const life = live(() => { const p = me(), age = ageOf(p, t);
    const s = lifetimeSim(simInput(p, t, sim.mu / 100, sim.sigma / 100));
    return [h('div.tiles', tile('살아 있는 동안 돈이 바닥날 확률', pct(s.ruin, 0), s.ruinAge ? `바닥나는 나이의 중앙값 ${num(s.ruinAge)}세` : '2,000번 가운데 없음', 'hero')), lineChart({ label: '나이별 금융자산 전망', series: [{ name: '중앙값', cls: 's1', points: s.fan.map(f => [f.age, f.mid]) }], band: s.fan.map(f => [f.age, f.lo, f.hi]), fmt: won, xf: v => v + '세', zero: true, marks: p.retireAge > age ? [{ x: Math.round(p.retireAge), name: '은퇴' }] : [] })]; });
  const simForm = mini(sim, [['mu', '물가를 뺀 연 수익률', '%'], ['sigma', '연 변동성', '%']], save);
  return [
    h('header.page', h('h1', '내 자산'), h('p.lead', '금융자산과 부동산에 미래 소득, 연금, 건강, 관계, 시간까지 나란히 놓습니다.')),
    live(summary),
    live(trend),
    h('div.cols', card('가진 것', '현재 시세', form(Object.entries(ASSETS).map(([k, n]) => ['assets.' + k, n, '만원']))), card('빚과 흐름', '한 달 기준', form([...Object.entries(DEBTS).map(([k, n]) => ['debts.' + k, n, '만원']), ['debtPay', '월 대출 상환액', '만원'], ['income', '월 소득(세후)', '만원'], ['spend', '월 생활비(상환 제외)', '만원'], ['targetRisk', '목표 위험자산 비중', '%', { max: 100 }]]))),
    card('평생 자산 시뮬레이션', '2,000가지 수익률 경로와 사망 시점을 함께 추첨합니다', simForm, form([['retireAge', '은퇴 나이', '세', { min: 20, max: 100 }], ['retiredSpend', '은퇴 뒤 월 지출', '만원'], ['pension', '예상 국민연금', '만원/월'], ['pensionAge', '연금 시작 나이', '세', { min: 55, max: 75 }]]), life, note('모두 오늘의 물가 기준입니다. 띠는 80% 범위이며 부동산과 보증금은 쓰지 않는다고 봅니다. 연금 예상액은 ', link('https://www.nps.or.kr/', '국민연금공단'), '에서 조회할 수 있습니다.')),
    live(() => levers(t)),
    card('집을 살까, 빌릴까', '같은 기간의 총비용을 기회비용까지 넣어 비교', mini(local, [['price', '집값', '만원'], ['loan', '대출', '만원'], ['rate', '대출 금리', '%'], ['years', '거주 기간', '년'], ['deposit', '임차 보증금', '만원'], ['rent', '월세', '만원'], ['alt', '돈을 굴릴 때 수익률', '%'], ['growth', '집값 연 상승률', '%']], drawHouse), house, note('취득 비용 2%, 연 보유 비용 0.4%, 매도 비용 0.5%, 30년 원리금균등을 가정합니다. 양도세와 세액공제는 넣지 않았습니다. 실거래가는 ', link('https://rt.molit.go.kr/', '국토교통부'), '에서 확인하세요.')),
  ];
};
const sgn = (x, f, eps) => (Math.abs(x) < eps ? '변화 없음' : (x > 0 ? '+' : '−') + f(Math.abs(x)));
function levers(t) {
  const { base, rows } = whatIf(me(), t, { mu: sim.mu / 100, sigma: sim.sigma / 100 });
  return card('무엇을 바꾸면 가장 많이 달라질까', '한 번에 하나만 바꿨을 때의 차이, 돈이 바닥날 확률이 많이 줄어드는 순서', table(['바꾸는 것', '돈이 바닥날 확률', '적립률', '건강한 자유시간', '기대여명'], [['지금 계획', pct(base.ruin, 0), Number.isFinite(base.funded) ? pct(base.funded, 0) : '–', num(base.free) + '시간', num(base.years, 1) + '년'],
    ...rows.map(r => [r.name, sgn(r.ruin, x => pct(x, 0) + 'p', 0.005), sgn(r.funded, x => pct(x, 0) + 'p', 0.005), sgn(r.free, x => num(x) + '시간', 1), sgn(r.years, x => num(x, 1) + '년', 0.05)])], 'nums'),
    note('운동은 관찰연구의 연관성이라 실제 효과가 더 작을 수 있습니다. 오래 살수록 돈이 더 필요하므로 바닥날 확률은 오를 수 있습니다. 연금을 늦게 받으면 한 해에 7.2%씩 늘어나는 규칙(최대 5년)을 넣었습니다. 800가지 경로로 계산해 1~2%p는 오차입니다. ', link('https://www.npsonair.kr/dictionary/3498', '연기연금 안내')));
}
function trend() {
  const H = me().history; if (me().example) return null;
  if (H.length < 2) return card('내 변화', '오늘부터 하루에 한 줄씩 저절로 쌓입니다', note('자산이 바뀔 때마다 값을 고쳐 두면 내일부터 여기에 추이가 나타납니다.'));
  const a = H[0], b = H.at(-1);
  return card('내 변화', `${a.d}부터 ${H.length}일 기록`, h('div.tiles', tile('순자산 변화', sgn(b.net - a.net, won, 1)), tile('저축률 변화', signed(b.save - a.save, 1, '%p'))), lineChart({ label: '순자산 추이', series: [{ name: '순자산', cls: 's1', points: H.map(x => [x.d, x.net]) }], fmt: won, height: 170, xf: d => d.slice(5).replace('-', '.') }));
}
function contribution(p, M) {
  const c = riskContribution(p.assets, krwWeekly(M.series)); if (!c || c.rows.length < 2) return null;
  const top = [...c.rows].sort((a, b) => (b.risk - b.weight) - (a.risk - a.weight))[0];
  return card('위험은 어디에서 오나', '금액 비중과 위험 비중은 다릅니다', table(['자산', '금액 비중', '위험 비중'], c.rows.map(r => [ASSETS[r.k], pct(r.weight, 0), pct(r.risk, 0)]), 'nums'), h('p', `${ASSETS[top.k]}은 금액의 ${pct(top.weight, 0)}지만 출렁임의 ${pct(top.risk, 0)}를 만듭니다. 나눠 담은 덕분에 전체 변동성은 단순 평균 ${pct(c.avgVol, 0)}가 아니라 ${pct(c.vol, 0)}입니다.`), note('최근 5년 주간 수익률을 원화로 바꿔 계산했습니다. 현금, 채권, 연금 계좌, 부동산은 뺐습니다.'));
}
function vaR(p, M) {
  const mk = krwWeekly(M.series);
  const ks = Object.keys(mk).filter(k => p.assets[k] > 0 && mk[k]?.length > 60); if (!ks.length) return null;
  const maps = ks.map(k => new Map(mk[k])), dates = [...maps[0].keys()].filter(d => maps.every(m => m.has(d))), T = ks.reduce((a, k) => a + p.assets[k], 0), out = [];
  for (let i = 4; i < dates.length; i++) out.push(ks.reduce((a, k, j) => a + p.assets[k] * (maps[j].get(dates[i]) / maps[j].get(dates[i - 4]) - 1), 0));
  return card('내 투자자산의 한 달 손실', '지난 5년의 시장이 그대로 되풀이된다면', h('div.tiles', tile('스무 달에 한 번꼴', won(-Math.max(0, -quantile(out, 0.05))), `투자자산 ${won(T)}의 하위 5% 결과`), tile('5년 중 최악의 4주', won(Math.min(...out)), pct(Math.min(...out) / T))), note('국내 주식은 코스피, 해외 주식은 S&P 500, 가상자산은 비트코인으로 대신 계산하며 환율을 반영합니다.'));
}
