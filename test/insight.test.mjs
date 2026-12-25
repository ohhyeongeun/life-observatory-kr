import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const I = await import('../site/js/lib/insight.js');
const { EXAMPLE, merge } = await import('../site/js/store.js');
const T = '2026-12-24', near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} vs ${b}`);
const day = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);

test('이상 변동은 평소 폭 대비 배수로 정렬된다', () => {
  const mk = last => { const d = [[day(0), 100]]; for (let i = 1; i < 80; i++) d.push([day(i), d[i - 1][1] * (i % 2 ? 1.01 : 1 / 1.01)]); d.push([day(80), d.at(-1)[1] * (1 + last)]); return { name: 'x', unit: 'pt', daily: d, date: day(80) }; };
  const m = I.moves({ a: mk(0.01), b: mk(-0.05), c: { ...mk(0.2), stale: true }, d: { name: 'no', unit: 'pt' } });
  assert.deepEqual(m.map(x => x.id), ['b', 'a']); near(m[0].z, -5, 0.2);
});
test('하루 영향은 환율을 곱해 계산한다', () => {
  const s = v => ({ daily: [['a', 100], ['b', v]] });
  near(I.dayImpact({ kr: 100, us: 100, gold: 0, crypto: 0 }, { kospi: s(99), sp500: s(110), usdkrw: s(90) }).total, -1 - 1, 1e-9);
});
test('위험 기여도의 합은 1이고 같은 자산이면 비중과 같다', () => {
  const a = Array.from({ length: 100 }, (_, i) => [day(i * 7), 100 * Math.exp(Math.sin(i * 1.7) / 20)]), b = Array.from({ length: 100 }, (_, i) => [day(i * 7), 100 * Math.exp(Math.cos(i * 2.3) / 10)]);
  const r = I.riskContribution({ kr: 30, us: 70 }, { kr: a, us: b }); near(r.rows.reduce((x, y) => x + y.risk, 0), 1, 1e-9); assert.ok(r.vol <= r.avgVol + 1e-9);
  const q = I.riskContribution({ kr: 30, us: 70 }, { kr: a, us: a }); near(q.rows[0].risk, 0.3, 1e-9);
  assert.equal(I.riskContribution({ kr: 0 }, { kr: a }), null);
});
test('바꿔 보기: 방향이 상식과 맞고 원본을 바꾸지 않는다', () => {
  const before = JSON.stringify(EXAMPLE), w = I.whatIf(EXAMPLE, T), g = id => w.rows.find(r => r.id === id);
  assert.equal(JSON.stringify(EXAMPLE), before);
  for (const id of ['spend', 'income', 'later', 'rspend']) { assert.ok(g(id).ruin <= 0, id); assert.ok(g(id).funded > 0, id); }
  assert.ok(g('move').years > 0); assert.ok(g('commute').free > 0); near(g('commute').ruin, 0, 1e-12); assert.ok(g('later').free < 0);
  assert.ok(!I.whatIf({ ...EXAMPLE, birthYear: 1950 }, T).rows.some(r => ['later', 'defer', 'commute'].includes(r.id)));
});
test('변화 기록은 하루 한 줄', () => { let h = []; h = I.addSnapshot(h, I.snapshot(EXAMPLE, T)); h = I.addSnapshot(h, { ...I.snapshot(EXAMPLE, T), net: 5 }); h = I.addSnapshot(h, I.snapshot(EXAMPLE, '2026-12-23')); assert.equal(h.length, 2); assert.equal(h[0].d, '2026-12-23'); assert.equal(h[1].net, 5); assert.equal(merge(EXAMPLE, { history: h }).history.length, 2); });
test('금액 읽기', () => { for (const [s, v] of [['3억 2,000만원', 32000], ['3억2000', 32000], ['320만원', 320], ['320', 320], ['3,200,000원', 320], ['1.5억', 15000], ['0', 0], ['5천만원', 5000], ['1억 5천', 15000], ['2억원', 20000], ['-100만원', -100], ['5천원', 0.5], ['1억 5000원', 10000.5], ['5천500원', 0.55], ['5천만5000원', 5000.5]]) assert.equal(I.parseMoney(s), v, s); for (const s of ['', '많음', '만원', '3억쯤']) assert.equal(I.parseMoney(s), null, s); });
test('붙여넣기: 예시 전체를 읽고, 빈 줄은 두고, 모르는 줄은 알린다', () => {
  const full = I.parseInput(I.INPUTS.map(f => `${f[1]}: ${f[5]}`).join('\n'), ['서울']); assert.deepEqual(full.bad, []); assert.equal(full.ok.length, I.INPUTS.length + 1);
  const m = Object.fromEntries(full.ok.map(x => [x[0], x[2]])); assert.equal(m.birthYear, 1990); assert.equal(m.birthMonth, 6); assert.equal(m.commuteMin, 80); assert.equal(m['assets.jeonse'], 15000); assert.equal(m.smoke, false); assert.equal(m.sex, 'm');
  assert.deepEqual(I.parseInput(I.TEMPLATE), { ok: [], bad: [] });
  const r = I.parseInput('월 소득: 400\n성별: ?\n이상한 줄\n은퇴 나이: 500\n사는 도시: 화성'); assert.equal(r.ok.length, 2 - 0); assert.equal(r.bad.length, 3);
  assert.deepEqual(I.parseInput('사는 도시: 서울특별시', ['서울']).ok[0][2], '서울'); assert.equal(I.parseInput('사는 도시: 화성', ['서울']).bad.length, 1);
});

test('하루 영향은 자산 구간과 같은 날짜의 환율만 곱한다', () => {
  const sp = { daily: [['2026-12-22', 100], ['2026-12-23', 110]] };
  const fx = { daily: [['2026-12-22', 100], ['2026-12-23', 90], ['2026-12-24', 180]] };
  near(I.dayImpact({ kr: 0, us: 100, gold: 0, crypto: 0 }, { sp500: sp, usdkrw: fx }).total, -1, 1e-9);
  const noFx = { daily: [['2026-12-23', 90], ['2026-12-24', 180]] };
  near(I.dayImpact({ kr: 0, us: 100, gold: 0, crypto: 0 }, { sp500: sp, usdkrw: noFx }).total, 10, 1e-9);
});

test('붙여넣기 금액의 끝 단위 만은 앞의 천에도 적용된다', () => {
  for (const [text, amount] of [
    ['5천500만원', 5500], ['5천500만', 5500], ['5천만500만원', 5500],
    ['1억 5천500만원', 15500], ['-5천500만원', -5500],
    ['5천500원', 0.55], ['5천만5000원', 5000.5],
  ]) assert.equal(I.parseMoney(text), amount, text);
  const { ok } = I.parseInput('현금·예금: 5천500만원');
  assert.ok(ok.some(([key, , value]) => key === 'assets.cash' && value === 5500));
});
