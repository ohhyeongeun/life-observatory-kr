import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { EXAMPLE } = await import('../site/js/store.js');
const A = await import('../site/js/lib/actuarial.js');
const G = await import('../site/js/lib/ledger.js');
const { timeLeft } = await import('../site/js/lib/life.js');
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} vs ${b}`);
const D = '2026-12-24', P = structuredClone(EXAMPLE);

test('건강 마감 나이까지의 생존 연수가 건강 기대여명과 같다', () => {
  for (const sex of ['m', 'f']) {
    const p = { ...P, sex }, T = timeLeft(p, D), x = T.age, cut = G.healthyCutoff(x, sex, 1, T.healthy);
    let s = 0; for (let t = 0; t < cut - x; t += 0.01) s += A.survival(x, t + 0.005, sex) * 0.01;
    near(s, T.healthy, 0.05, sex); assert.ok(cut < x + T.e + 30 && cut > x + T.healthy - 1e-6);
  }
});
test('시간 자본: 할인율 0이면 현재가치 = 기대값, 할인율이 오르면 줄어든다', () => {
  const a = G.timeCapital(P, D, 0), b = G.timeCapital(P, D, 0.02), c = G.timeCapital(P, D, 0.05);
  near(a.pvHours, a.hours, 1e-6); assert.ok(a.pv > b.pv && b.pv > c.pv && c.pv > 0);
  near(b.value, b.hours * b.wage, 1e-6);
});
test('시간 자본: 자유시간이 늘면 커지고, 사망력이 높으면 작아진다', () => {
  const base = G.timeCapital(P, D);
  assert.ok(G.timeCapital({ ...P, commuteMin: 20 }, D).hours > base.hours);
  assert.ok(G.timeCapital({ ...P, hazard: 2 }, D).hours < base.hours);
});
test('인생 대차대조표 항등식과 부족분 메우기', () => {
  const L = G.lifeBalance(P, D);
  near(L.assets, L.net + L.hc + L.pension, 1e-6); near(L.gap, L.assets - L.liab, 1e-6); near(L.funded, L.assets / L.liab, 1e-12);
  // 매달 extraMonthly를 더 모으는 것은 같은 돈만큼 생활비를 줄이는 것과 같아 부족분이 정확히 메워진다
  const poor = { ...P, income: 150, assets: { ...P.assets, cash: 0, us: 0, kr: 0, pension: 0, jeonse: 0, other: 0 } }, Lp = G.lifeBalance(poor, D);
  assert.ok(Lp.gap < 0 && Lp.extraMonthly > 0);
  const fixed = G.lifeBalance({ ...poor, spend: poor.spend - Lp.extraMonthly }, D);
  near(fixed.gap, 0, 1e-6);
  assert.equal(G.lifeBalance({ ...P, income: 5000 }, D).extraMonthly, 0);
});
test('은퇴 뒤에는 인적자본이 0이고 부족분을 저축으로 메울 수 없다', () => {
  const old = { ...P, birthYear: 1950, retireAge: 60, assets: { ...P.assets, cash: 0, us: 0, kr: 0, pension: 0, jeonse: 0, other: 0 } }, L = G.lifeBalance(old, D);
  assert.equal(L.hc, 0); near(L.spendPre, 0, 1e-9); assert.ok(L.gap < 0); assert.equal(L.extraMonthly, null);
});
test('사망력이 낮아지면 기대여명이 늘고, 1배면 그대로다', () => {
  near(G.hazardGain(P, D, 1).years, 0, 1e-9);
  const g = G.hazardGain(P, D, G.ACTIVITY_HR); assert.ok(g.years > 1 && g.years < 5, g.years);
  assert.ok(G.hazardGain(P, D, 0.6).years > g.years);
});
test('운동의 시간 수익률이 계산되고, 금연은 흡연자에게만 나온다', () => {
  const r = G.habitReturns(P, D); assert.equal(r.length, 1); assert.ok(r[0].ratio > 1, r[0].ratio);
  const s = G.habitReturns({ ...P, smoke: true }, D); assert.equal(s[1].id, 'quit'); assert.equal(s[1].years, 9);
  assert.deepEqual([20, 30, 40, 50, 60, 70].map(G.quitGain), [10, 10, 9, 6, 4, 0]);
});
test('은퇴까지 남은 기간에 소수점이 있어도 소득과 생활비를 같은 햇수로 센다', () => {
  // 소득과 생활비가 같으면 은퇴 전 두 현재가치도 거의 같아야 합니다(남은 차이는 나이를 정수로 자른 몫).
  // 예전에는 남은 기간의 소수부가 0.5 이상이면 생활비만 한 해 더 세어 약 3% 벌어졌습니다.
  for (let m = 1; m <= 12; m++) {
    const p = { ...P, birthMonth: m, income: 300, spend: 300 }, L = G.lifeBalance(p, D, { g: 0 });
    near(L.spendPre / L.hc, 1, 0.005, `태어난 달 ${m}`);
  }
});
