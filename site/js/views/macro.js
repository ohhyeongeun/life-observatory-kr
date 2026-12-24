import { h, card, badge, num, signed, pct, note, table, link } from '../ui.js';
import { lineChart, bars, heat } from '../charts.js';
import { riskBand, returns, corr, align } from '../lib/quant.js';
import { mood } from './today.js';
const REG = { '11': ['과열', '성장과 물가가 함께 오르는 국면'], '10': ['회복', '성장은 오르고 물가는 내리는 국면'], '01': ['물가 부담', '성장은 식고 물가는 오르는 국면'], '00': ['둔화', '성장과 물가가 함께 내리는 국면'] };
export default ({ market: M }) => {
  const S = M.series, R = M.risk, [band, kind] = riskBand(R?.score), groups = [...new Set(Object.values(S).map(s => s.group))];
  let g = groups.includes('금리') ? '금리' : groups[0], yrs = 5;
  const grid = h('div.grid2'), chips = h('div.filters');
  const draw = () => {
    chips.replaceChildren(h('div.seg-btn', { role: 'group', 'aria-label': '기간' }, [1, 3, 5].map(y => h('button', { type: 'button', 'aria-pressed': String(y === yrs), onclick: () => { yrs = y; draw(); } }, y + '년'))),
      h('div.seg-btn', { role: 'group', 'aria-label': '분류' }, groups.map(x => h('button', { type: 'button', 'aria-pressed': String(x === g), onclick: () => { g = x; draw(); } }, x))));
    const cut = new Date(Date.now() - yrs * 365.25 * 864e5).toISOString().slice(0, 10);
    grid.replaceChildren(...Object.values(S).filter(s => s.group === g).map(s => { const pts = s.hist.filter(p => p[0] >= cut), dg = s.last < 20 ? 2 : s.last < 1000 ? 1 : 0;
      return card(s.name, `${num(s.last, dg)} ${s.unit}, ${s.date}`, lineChart({ label: `${s.name} ${yrs}년 추이`, series: [{ name: s.name, cls: 's1', points: pts }], height: 170, fmt: v => num(v, Math.max(...pts.map(p => p[1])) < 20 ? 1 : 0), zero: s.unit === '% (전기비)' }), note(`출처: ${s.src}`, s.stale && ' (갱신 지연, 이전 값)')); }));
  };
  draw();
  const ids = ['kospi', 'sp500', 'usdkrw', 'gold', 'oil', 'btc', 'us10y', 'vix'].filter(k => S[k]?.freq === 'W'), al = align(ids.map(k => S[k].hist)), rr = al.values.map(v => returns(v).slice(-104));
  const rg = M.regime, key = rg?.growth == null || rg?.inflation == null ? null : REG[`${+(rg.growth > 0)}${+(rg.inflation > 0)}`];
  const q = h('input', { type: 'search', placeholder: '지표 이름으로 찾기', 'aria-label': '지표 찾기' }), kt = h('div');
  const keys = () => kt.replaceChildren(table(['지표', '분류', '값', '단위', '시점'], M.key.filter(k => (k.n + k.c).includes(q.value.trim())).map(k => [k.n, k.c, num(k.v, k.v % 1 ? 2 : 0), k.u, k.t]), 'nums'));
  q.addEventListener('input', keys); keys();
  const bad = M.status.filter(s => !s.ok);
  return [
    h('header.page', h('h1', '거시경제와 리스크'), h('p.lead', mood(M))),
    h('div.cols',
      card('시장 스트레스', '각 항목이 최근 5년 가운데 몇 번째로 높은지의 평균', h('p.big', h('strong', R?.score ?? '–'), h('span', '/ 100')), badge(band, kind), bars((R?.parts || []).map(p => ({ name: p.name, value: p.pct * 100, text: p.show, note: `5년 중 상위 ${num(100 - p.pct * 100)}%. ${p.why}` }))), note('막대가 길수록 최근 5년 가운데 부담이 큰 편입니다. 예측이 아니라 지금 상태의 요약입니다.'), R?.log?.length > 7 && lineChart({ label: '스트레스 점수 추이', series: [{ name: '점수', cls: 's1', points: R.log }], height: 120, fmt: v => num(v), tab: false })),
      card('경기 국면', '최근 석 달의 방향', key ? h('p.big', h('strong', key[0])) : note('자료 부족'), key && h('p', key[1] + '입니다.'), table(['', '석 달 변화', '최근 시점'], [['선행지수 순환변동치', signed(rg.growth, 1, 'p'), rg.growthDate?.slice(0, 7)], ['물가 상승률', signed(rg.inflation, 1, '%p'), rg.cpiDate?.slice(0, 7)]]), note('방향만 보는 단순한 분류입니다. 발표가 한두 달 늦으므로 현재와 다를 수 있습니다.'))),
    h('section', h('h2', '지표 추이'), chips, grid),
    card('함께 움직이는 정도', '최근 2년 주간 변화율의 상관계수', heat(ids.map(k => S[k].name), rr.map(a => rr.map(b => corr(a, b)))), note('1에 가까우면 같이, −1에 가까우면 반대로 움직입니다. 위기 때는 상관관계가 갑자기 높아집니다.')),
    card('자산별 위험', '일별 종가 기준, 현지 통화', table(['자산', '1년 수익률', '연 변동성', '고점 대비', '5년 최대 낙폭', '한 달 손실 한계(95%)'], Object.values(S).filter(s => s.stats && s.unit !== '%' && s.name !== 'VIX 변동성지수').map(s => [s.name, signed(s.stats.r1y * 100, 1, '%'), pct(s.stats.vol), pct(s.stats.dd), pct(s.stats.mdd5), '−' + pct(s.stats.var95m)]), 'nums'), note('손실 한계는 지난 5년의 한 달 수익률 가운데 하위 5% 값입니다. 더 큰 손실도 일어납니다.')),
    card('한국은행 100대 지표', `${M.key.length}개`, q, h('div.tall', kt), note(link('https://ecos.bok.or.kr/', '한국은행 경제통계시스템'))),
    card('자료 상태', `${new Date(M.generatedAt).toLocaleString('ko-KR')} 수집`, h('p', bad.length ? `${M.status.length}개 가운데 ${bad.length}개를 새로 받지 못해 이전 값을 씁니다: ${bad.map(b => S[b.id]?.name || M.world[b.id]?.name || b.id).join(', ')}` : `${M.status.length}개 자료를 모두 새로 받았습니다.`)),
  ];
};
