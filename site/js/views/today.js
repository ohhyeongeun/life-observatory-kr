import { h, live, card, table, badge, num, won, pct, signed, day, link, note, btn, today } from '../ui.js';
import { me, edit, set } from '../store.js';
import { spark } from '../charts.js';
import { money, timeLeft, timeBudget, due, parentMeet, rankActions, DOMAINS } from '../lib/life.js';
import { upcoming, daysBetween, addDays } from '../lib/events.js';
import { riskBand, payment } from '../lib/quant.js';
import { CITIES } from '../lib/ref.js';
import { moves, dayImpact } from '../lib/insight.js';
import { QUESTIONS } from './wiki.js';

const WMO = c => (c === 0 ? '맑음' : c < 3 ? '구름 조금' : c === 3 ? '흐림' : c < 50 ? '안개' : c < 60 ? '이슬비' : c < 70 ? '비' : c < 80 ? '눈' : c < 83 ? '소나기' : c < 90 ? '눈 소나기' : '뇌우');
const dust = v => (v <= 15 ? ['좋음', 'good'] : v <= 35 ? ['보통', 'neutral'] : v <= 75 ? ['나쁨', 'warning'] : ['매우 나쁨', 'critical']);
const cache = {};
const weather = () => {
  const box = h('div.weather', h('span', '날씨를 불러오는 중')), city = CITIES[me().city] ? me().city : '서울', [la, lo] = CITIES[city];
  cache[city] ??= Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1`).then(r => r.json()),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&current=pm2_5,pm10&timezone=Asia%2FSeoul`).then(r => r.json())]);
  cache[city].then(([w, a]) => { const [t, k] = dust(a.current.pm2_5); box.replaceChildren(h('strong', `${city} ${num(w.current.temperature_2m)}°`), h('span', `${WMO(w.current.weather_code)}, 체감 ${num(w.current.apparent_temperature)}°, 최저 ${num(w.daily.temperature_2m_min[0])}° / 최고 ${num(w.daily.temperature_2m_max[0])}°, 비 ${num(w.daily.precipitation_probability_max[0])}%`), badge(`초미세먼지 ${t} ${num(a.current.pm2_5)}`, k)); })
    .catch(() => { delete cache[city]; box.replaceChildren(h('span', '날씨를 불러오지 못했습니다.')); });
  return box;
};
const decision = (name, big, unit, desc, act, href) => h('article.decide', h('h3', name), h('p.big', h('strong', big), unit && h('span', unit)), h('p', desc), h('a.act', { href }, act));

export default ({ market: M, news }) => {
  const t = today(), S = M.series, R = M.risk;
  const decisions = () => {
    const p = me(), m = money(p), b = timeBudget(p), T = timeLeft(p, t), late = due(p.people, t).find(x => x.left <= 0), par = parentMeet(p);
    const perDay = Math.max(0, m.save > 0 ? p.spend / 30 : p.income / 30), loan = p.debts.mortgage, rate = S.mortgage?.last ?? 5;
    const up = payment(loan, (rate + 1) / 100, 360) - payment(loan, rate / 100, 360), gap = m.riskyShare * 100 - p.targetRisk, need = Math.max(0, (p.spend + p.debtPay) * 6 - p.assets.cash);
    return h('div.decisions',
      decision('시간', num(T.freeHours / 10000, 1), '만 시간', `건강하게 깨어 쓸 수 있는 자유시간의 기댓값입니다. 10년 안에 사망할 확률은 ${pct(T.q10)}${par ? `, 부모님과 남은 만남은 약 ${num(par.times)}번입니다.` : '입니다.'}`,
        late ? `오늘: ${late.name}에게 연락하기` : p.activity < 150 ? `오늘: ${Math.min(30, Math.ceil((150 - p.activity) / 5) * 5)}분 걷기` : '오늘: 자유시간 한 시간 비워 두기', late ? '#/capital' : '#/time'),
      decision('지출과 저축', won(perDay), '/ 하루', `저축률 ${pct(m.saveRate, 0)}, 비상금은 ${num(m.months, 1)}개월분입니다.`,
        m.save <= 0 ? '오늘: 소득보다 많이 쓰는 항목 하나 찾기' : need > 0 ? `오늘: 비상금 ${won(need)} 더 모을 계획 세우기` : '오늘: 고정비 하나 점검하기', '#/capital'),
      decision('투자', pct(m.riskyShare, 0), '위험자산', `시장 스트레스는 ${R?.score ?? '–'}점(${riskBand(R?.score)[0]})입니다. 스스로 정한 목표 비중은 ${num(p.targetRisk)}%입니다.`,
        Math.abs(gap) > 5 ? `오늘: 목표와 ${num(Math.abs(gap))}%p 차이, 충격 시나리오 확인` : '오늘: 할 일 없음, 목표 범위 안', '#/assets'),
      decision('집과 대출', num(rate, 2) + '%', '주담대 평균', loan > 0 ? `금리가 1%p 오르면 월 상환액이 약 ${won(up)} 늘어납니다. 소득의 ${pct(m.dsr, 0)}를 상환에 씁니다.` : `집값 지수는 1년 새 ${signed(yo(S.house), 1, '%')}, 전세는 ${signed(yo(S.jeonse), 1, '%')} 움직였습니다.`,
        loan > 0 ? '오늘: 갈아탈 금리 비교하기' : '오늘: 매수와 임차 비용 비교하기', '#/assets'));
  };
  const tiles = ['kospi', 'sp500', 'usdkrw', 'kr3y', 'us10y', 'oil', 'gold', 'btc'].filter(k => S[k]).map(k => { const x = S[k], rate = x.unit === '%', d = rate ? x.last - x.prev : (x.last / x.prev - 1) * 100, dg = x.last < 10 ? 2 : x.last < 1000 ? 1 : 0;
    return h('a.quote', { href: '#/macro' }, h('span.label', x.name), h('strong', num(x.last, rate ? 2 : dg)), h('span.delta', signed(d, 2, rate ? '%p' : '%')), spark((x.daily || x.hist).slice(-60)), h('span.note', x.date.slice(5).replace('-', '.') + (x.stale ? ' 갱신 지연' : ''))); });
  const ev = upcoming(t, 30, me().events).slice(0, 7), q = QUESTIONS[Math.floor(Date.parse(t) / 864e5) % QUESTIONS.length], key = '일기 ' + t;
  const ans = h('textarea', { rows: 3, 'aria-label': '오늘의 답', placeholder: '한두 문장이면 충분합니다.' });
  const saved = h('span.fine');
  return [
    h('header.hero', h('div', h('p.eyebrow', t.slice(0, 4) + '년'), h('h1', day(t))), weather()),
    live(decisions),
    live(() => changed(S)),
    h('section', h('h2', '시장과 물가'), h('div.quotes', tiles), h('p.lead', mood(M))),
    h('div.cols',
      card('다가오는 일정', '앞으로 30일', h('ul.list', ev.map(e => h('li', h('b.dd', daysBetween(t, e.date) === 0 ? '오늘' : 'D-' + daysBetween(t, e.date)), h('span', e.title, h('small', `${day(e.date)}, ${e.kind}`))))), h('a.more', { href: '#/calendar' }, '전체 일정')),
      live(() => { const p = me(), mine = rankActions(p, t).slice(0, 8), on = Object.keys(p.habits); const list = [...mine.filter(a => on.includes(a.id)), ...mine.filter(a => !on.includes(a.id))].slice(0, 5);
        return card('오늘의 실천', '내 부족한 영역에서 비용 대비 효과가 큰 순서', h('ul.list.checks', list.map(a => { const done = (p.habits[a.id] || []).includes(t); return h('li', h('label', h('input', { type: 'checkbox', checked: done, onchange: e => edit(d => { const l = d.habits[a.id] ??= []; d.habits[a.id] = e.target.checked ? [...l, t] : l.filter(x => x !== t); }) }), h('span', a.title, h('small', `${DOMAINS[a.dom]}, 누적 ${(p.habits[a.id] || []).length}회`)))); })), h('a.more', { href: '#/capital' }, '추천 기준 보기')); })),
    card('오늘의 질문', q, ans, h('div.row', btn('위키에 저장', () => { const v = ans.value.trim(); if (!v) return; edit(d => { const o = d.notes[key]?.body; d.notes[key] = { body: (o ? o + '\n\n' : '') + `**${q}**\n\n${v}\n\n[[나]]`, at: new Date().toISOString() }; }); ans.value = ''; saved.textContent = '저장했습니다.'; }, 'primary'), saved)),
    h('section', h('h2', '오늘의 뉴스'), news?.topics && Object.keys(news.topics).length ? h('div.newsgrid', Object.entries(news.topics).map(([k, l]) => h('div', h('h3', k), h('ul.news', l.slice(0, 3).map(n => h('li', link(n.url, n.title), h('small', n.src))))))) : note('뉴스를 불러오지 못했습니다.'), h('a.more', { href: '#/world' }, '사회·문화 흐름 보기')),
  ];
};
const size = z => (Math.abs(z) >= 3 ? ['매우 이례적', 'critical'] : Math.abs(z) >= 2 ? ['이례적', 'warning'] : Math.abs(z) >= 1 ? ['평소보다 큼', 'neutral'] : ['평소 수준', 'good']);
const changed = S => {
  const all = moves(S), odd = all.filter(m => Math.abs(m.z) >= 2), list = (odd.length >= 3 ? odd : all).slice(0, 4), p = me(), I = dayImpact(p.assets, S);
  if (!list.length) return null;
  return card('오늘 달라진 것', odd.length ? `최근 60거래일에 견줘 이례적인 움직임 ${odd.length}개` : '이례적인 움직임은 없습니다', table(['지표', '마지막 하루', '평소 폭의', '판단'], list.map(m => [m.name, signed(m.rate ? m.change : m.change * 100, 2, m.rate ? '%p' : '%'), num(Math.abs(m.z), 1) + '배', badge(...size(m.z))]), 'nums'),
    I.parts.length > 0 && h('p', `마지막 거래일의 시장 움직임이 내 투자자산에 준 영향은 약 `, h('b', I.total > 0 ? '+' + won(I.total) : won(I.total)), `입니다.`), note('국내 주식은 코스피, 해외 주식은 S&P 500과 환율로 대신 계산합니다. 하루의 움직임으로 매매를 결정하지 마세요.'));
};
const yo = s => { const h = s?.hist; return h?.length > 12 ? (h.at(-1)[1] / h.at(-13)[1] - 1) * 100 : NaN; };
export const mood = M => {
  const { growth: g, inflation: i } = M.regime || {}, S = M.series;
  const a = g == null || i == null ? '' : `최근 석 달 동안 경기 선행지수는 ${g > 0 ? '올랐고' : g < 0 ? '내렸고' : '그대로였고'} 물가 상승률은 ${i > 0 ? '높아졌습니다' : i < 0 ? '낮아졌습니다' : '그대로였습니다'}.`;
  const real = S.deposit && S.cpi ? S.deposit.last - S.cpi.last : null;
  return `${a} 기준금리는 ${num(S.base?.last, 2)}%, 물가 상승률은 ${num(S.cpi?.last, 1)}%입니다.${real == null ? '' : ` 예금 금리에서 물가를 빼면 ${signed(real, 1, '%p')}이므로 예금의 실질가치는 세금 전 기준으로 ${real >= 0 ? '조금씩 늘어납니다' : '줄어듭니다'}.`}`;
};
