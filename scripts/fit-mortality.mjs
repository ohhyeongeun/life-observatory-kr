// 공표된 생명표 요약값(ANCHORS)에 매듭별 사망력을 맞춥니다.
// 실행: node scripts/fit-mortality.mjs → 결과를 site/js/lib/actuarial.js의 PARAMS에 옮겨 적습니다.
import { survival, lifeExp, ANCHORS, PARAMS } from '../site/js/lib/actuarial.js';
for (const sex of ['m', 'f']) {
  const a = ANCHORS[sex], n = PARAMS[sex].length;
  const loss = q => {
    const P = q.map(Math.exp);
    let L = 1e4 * Math.max(0, Math.log((sex === 'm' ? 3e-4 : 1.5e-4) / P[0])) ** 2; // 20세 사망력이 비현실적으로 낮아지지 않게 하한(편집 가정)
    for (const [x, e] of a.e) L += ((lifeExp(x, sex, 1, P) - e) / 0.05) ** 2;
    for (const [x, t, s] of a.s) L += ((survival(x, t, sex, 1, P) - s) / (t === 20 ? 0.002 : 0.01)) ** 2;
    return L;
  };
  let q = PARAMS[sex].map(Math.log), best = loss(q), step = 0.3;
  while (step > 1e-5) {
    let moved = false;
    const dirs = []; for (let i = 0; i < n; i++) { dirs.push([[i, 1]], [[i, -1]]); for (let j = 0; j < i; j++) dirs.push([[i, 1], [j, -1]], [[i, -1], [j, 1]]); }
    for (const dir of dirs) { const c = [...q]; for (const [i, d] of dir) c[i] += d * step; const l = loss(c); if (l < best) { best = l; q = c; moved = true; } }
    if (!moved) step /= 2;
  }
  const P = q.map(Math.exp);
  console.log(sex, JSON.stringify(P.map(x => +x.toPrecision(5))), 'loss', best.toFixed(3));
  console.log('  ', a.e.map(([x, e]) => `e${x} ${lifeExp(x, sex, 1, P).toFixed(2)}/${e}`).join('  '), a.s.map(([x, t, s]) => `${x}→${x + t} ${survival(x, t, sex, 1, P).toFixed(3)}/${s.toFixed(3)}`).join('  '));
}
