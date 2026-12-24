import { h, live, card, tile, num, won, pct, signed, note, source, table, btn, field, today, badge } from '../ui.js';
import { me, set, edit, uid } from '../store.js';
import { lineChart, dumbbell } from '../charts.js';
import { wealthCdf, wealthAt, brier } from '../lib/position.js';
import { money, scores, breakdown, timeBudget, DOMAINS } from '../lib/life.js';
import { REF } from '../lib/ref.js';
export default ({ market: M }) => {
  const t = today(), S = M.series, W = M.world, last = (id, c = 'KOR') => W[id]?.data[c]?.at(-1)?.[1];
  const Q = [['base', '한국은행 기준금리', '%', S.base?.last], ['usd', '원/달러 환율', '원', S.usdkrw?.last], ['kospi', '코스피 지수', 'pt', S.kospi?.last], ['cpi', '소비자물가 상승률(전년비)', '%', S.cpi?.last], ['tfr', '한국 합계출산율', '명', last('SP.DYN.TFRT.IN')], ['old', '65세 이상 인구 비율', '%', last('SP.POP.65UP.TO.ZS')], ['med', '가구 순자산 중앙값', '만원', REF.wealth.median], ['iso', '도움받을 곳이 없는 사람 비율', '%', REF.social.isolated]].filter(q => Number.isFinite(q[3]));
  const guess = h('input', { type: 'range', min: 1, max: 99, value: me().guess ?? 50, 'aria-label': '예상 위치' }), gl = h('b', `상위 ${100 - guess.value}%`); guess.addEventListener('input', () => { gl.textContent = `상위 ${100 - guess.value}%`; });
  const where = live(() => {
    const p = me(), m = money(p), c = wealthCdf(m.net), top = Math.max(0.1, (1 - c) * 100), g = p.guess;
    if (g == null) return card('먼저 예상해 보세요', '내 가구의 순자산은 전국에서 어디쯤일까요?', h('div.row', guess, gl), btn('예상 확정하고 결과 보기', () => set('guess', +guess.value), 'primary'), note('예상과 실제의 차이가 자기 인식의 정확도입니다.'));
    const diff = Math.round(c * 100 - g), pts = []; for (let q = 0.02; q <= 0.985; q += 0.01) pts.push([Math.round(q * 100), wealthAt(q)]);
    return card('순자산으로 본 위치', '가구 기준', h('div.tiles', tile('실제 위치', `상위 ${num(top, top < 10 ? 1 : 0)}%`, `순자산 ${won(m.net)}`, 'hero'), tile('내 예상', `상위 ${100 - g}%`, Math.abs(diff) <= 5 ? '거의 정확합니다' : diff > 0 ? `실제보다 ${diff}%p 낮게 봤습니다` : `실제보다 ${-diff}%p 높게 봤습니다`), tile('중앙값과의 차이', won(m.net - REF.wealth.median), `중앙값 ${won(REF.wealth.median)}`)),
      lineChart({ label: '백분위별 가구 순자산', series: [{ name: '순자산', cls: 's1', points: pts }], fmt: won, xf: v => `하위 ${v}%`, marks: [{ x: Math.min(98, Math.max(2, Math.round(c * 100))), name: '나' }], refs: [{ y: REF.wealth.mean, name: '평균' }] }),
      note('공표된 중앙값, 3억·10억원 구간 비율, 상위 10% 문턱과 점유율을 이어 추정한 곡선입니다. 중앙값 아래쪽은 공표 지점이 적어 오차가 10%p 안팎까지 날 수 있습니다.'), source(REF.wealth), btn('다시 예상하기', () => set('guess', null), 'quiet'));
  });
  const compare = live(() => { const p = me(), m = money(p), b = timeBudget(p); return card('평균과 비교', '평균은 소수의 큰 값에 끌려 올라갑니다', table(['항목', '나', '한국', '차이'], [
    ['연 소득(세후, 가구 평균)', won(p.income * 12), won(REF.income.disposable), pct(p.income * 12 / REF.income.disposable - 1, 0)], ['가구 부채(평균)', won(m.debts), won(REF.wealth.meanDebt), won(m.debts - REF.wealth.meanDebt)],
    ['하루 수면', num(p.sleep, 1) + '시간', num(REF.time.sleep, 1) + '시간', signed(p.sleep - REF.time.sleep, 1, '시간')], ['하루 자유시간', num(b.free / 7, 1) + '시간', num(REF.time.leisure, 1) + '시간', signed(b.free / 7 - REF.time.leisure, 1, '시간')],
    ['아플 때 부탁할 사람', p.supSick ? '있음' : '없음', `${REF.social.sick}%가 있음`, ''], ['힘들 때 말할 사람', p.supTalk ? '있음' : '없음', `${REF.social.talk}%가 있음`, ''], ['돈을 빌릴 사람', p.supMoney ? '있음' : '없음', `${REF.social.money}%가 있음`, ''],
  ], 'nums'), source(REF.income), source(REF.time), source(REF.social)); });
  const dumb = live(() => { const p = me(), s = scores(p, t); return h('div', dumbbell(Object.entries(DOMAINS).map(([k, n]) => ({ name: n, a: p.self[k], b: s[k] }))), h('details.data', h('summary', '점수 계산 방법'), table(['항목', '점수', '기준'], Object.entries(breakdown(p, t)).flatMap(([k, l]) => l.map(x => [`${DOMAINS[k]}: ${x[0]}`, num(x[1]), x[2]]))))); });
  const quiz = live(() => { const p = me(), n = Q.length, done = Q.filter(q => p.quiz[q[0]]), hit = done.filter(q => { const [a, b] = p.quiz[q[0]]; return q[3] >= a && q[3] <= b; }).length;
    if (done.length === n) return [h('div.tiles', tile('맞힌 범위', `${n}개 중 ${hit}개`, `80% 확신이면 약 ${num(n * 0.8)}개가 정상`, 'hero')), h('p', hit / n < 0.6 ? '아는 것보다 확신이 큽니다. 중요한 결정에서는 범위를 더 넓게 잡으세요.' : hit === n ? '범위를 넓게 잡는 편입니다. 조금 더 좁혀도 됩니다.' : '확신의 크기가 실력과 비슷합니다.'), table(['문제', '내 범위', '실제', '결과'], Q.map(q => { const [a, b] = p.quiz[q[0]], ok = q[3] >= a && q[3] <= b; return [q[1], `${num(a, a % 1 ? 1 : 0)} ~ ${num(b, b % 1 ? 1 : 0)}`, `${num(q[3], q[3] < 100 ? 2 : 0)}${q[2]}`, badge(ok ? '맞음' : '벗어남', ok ? 'good' : 'warning')]; })), btn('다시 풀기', () => set('quiz', {}), 'quiet')];
    const rows = Q.map(q => { const a = h('input', { type: 'number', step: 'any', required: true, 'aria-label': q[1] + ' 최솟값' }), b = h('input', { type: 'number', step: 'any', required: true, 'aria-label': q[1] + ' 최댓값' }); return { q, a, b, el: h('div.quiz', h('span', q[1]), a, h('span', '~'), b, h('em', q[2])) }; });
    return h('form', { onsubmit: e => { e.preventDefault(); set('quiz', Object.fromEntries(rows.map(r => [r.q[0], [r.a.valueAsNumber, r.b.valueAsNumber].sort((x, y) => x - y)]))); } }, rows.map(r => r.el), h('button.primary', { type: 'submit' }, '채점하기')); });
  const ft = h('input', { type: 'text', maxlength: 80, required: true, placeholder: '예: 다음 금통위에서 금리를 올린다', 'aria-label': '예측' }), fp = h('input', { type: 'number', min: 1, max: 99, value: 70, required: true, 'aria-label': '확률' }), fd = h('input', { type: 'date', value: t, required: true, 'aria-label': '확인할 날' });
  const fc = live(() => { const l = me().forecasts, b = brier(l); return [b != null && h('div.tiles', tile('예측 점수(브라이어)', num(b, 3), '0이면 완벽, 0.25면 동전 던지기')), h('ul.list', l.map(f => h('li', h('b.dd', f.p + '%'), h('span', f.text, h('small', `${f.due} 확인`)), f.outcome === 0 || f.outcome === 1 ? badge(f.outcome ? '일어남' : '일어나지 않음') : [btn('일어남', () => edit(d => { d.forecasts.find(x => x.id === f.id).outcome = 1; })), btn('아님', () => edit(d => { d.forecasts.find(x => x.id === f.id).outcome = 0; }))], btn('삭제', () => edit(d => { d.forecasts = d.forecasts.filter(x => x.id !== f.id); }), 'quiet'))))]; });
  return [h('header.page', h('h1', '내 위치'), h('p.lead', '사회 안에서의 위치와, 내가 나를 얼마나 정확히 아는지를 함께 봅니다.')), where, compare,
    card('내 생각과 기록의 간격', '0~100점으로 스스로 매겨 보세요', h('div.form', Object.entries(DOMAINS).map(([k, n]) => field(['self.' + k, n, '점', { max: 100 }]))), dumb, note('간격이 큰 영역이 가장 먼저 들여다볼 곳입니다. 계산 점수의 기준은 편집자가 정한 것이며 사람의 가치를 뜻하지 않습니다.')),
    card('확신 시험', '정답이 80% 확률로 들어갈 범위를 적으세요. 찾아보지 마세요.', quiz),
    card('예측 일지', '확률로 적고 나중에 채점하면 판단력이 숫자로 보입니다', h('form.row', { onsubmit: e => { e.preventDefault(); edit(d => d.forecasts.unshift({ id: uid(), text: ft.value.trim(), p: Math.min(99, Math.max(1, fp.valueAsNumber || 50)), due: fd.value, outcome: null })); ft.value = ''; } }, ft, fp, h('span', '%'), fd, h('button.primary', { type: 'submit' }, '적기')), fc)];
};
