import { h, num } from './ui.js';
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...k) => { const e = document.createElementNS(NS, tag); for (const [n, v] of Object.entries(a)) if (v != null) e.setAttribute(n, v); e.append(...k.filter(x => x != null)); return e; };
let tipEl;
const tip = (x, y, head, rows) => {
  tipEl ??= document.body.appendChild(h('div.tip', { role: 'status' }));
  tipEl.replaceChildren(h('div.th', head), ...rows.map(([n, v, c]) => h('div.tr', c && h('i.' + c), h('b', v), h('span', n))));
  tipEl.hidden = false;
  const w = tipEl.offsetWidth, ht = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px'; tipEl.style.top = Math.max(8, y - ht - 12) + 'px';
};
export const hideTip = () => { if (tipEl) tipEl.hidden = true; };
const ticks = (lo, hi, n = 4) => { const r = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(r)), q = [1, 2, 2.5, 5, 10].find(k => k * m >= r) * m, o = []; for (let v = Math.ceil(lo / q - 1e-9) * q; v <= hi + q * 1e-6; v += q) o.push(+v.toPrecision(12)); return o; };
/** 폭이 바뀌면 다시 그리는 틀 */
const responsive = (label, draw) => { const box = h('div.plot', { role: 'img', 'aria-label': label }); let last = 0;
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w > 0 && w !== last) { last = w; box.replaceChildren(draw(w)); } }).observe(box); return box; };
const tableView = (head, rows) => h('details.data', h('summary', '표로 보기'), h('div.scroll', h('table', h('thead', h('tr', head.map(x => h('th', x)))), h('tbody', rows.map(r => h('tr', r.map((c, i) => h(i ? 'td' : 'th', c))))))));
export const legend = items => h('div.legend', items.map(([n, c]) => h('span', h('i.' + c), n)));

/** series: [{name, cls, points:[[x,y]]}], x는 날짜 문자열 또는 숫자. band: [[x,lo,hi]] */
export const lineChart = ({ label, series, height = 190, fmt = v => num(v, 1), xf, refs = [], band, zero, marks = [], tab = true }) => {
  const isDate = typeof series[0].points[0]?.[0] === 'string', X = v => (isDate ? Date.parse(v + 'T00:00Z') : v);
  const xfmt = xf || (isDate ? v => v.slice(0, 7).replace('-', '.') : v => num(v));
  const draw = W => {
    const H = height, all = series.flatMap(q => q.points), xs = all.map(p => X(p[0]));
    let lo = Math.min(...all.map(p => p[1]), ...(band || []).map(b => b[1]), ...refs.map(r => r.y)), hi = Math.max(...all.map(p => p[1]), ...(band || []).map(b => b[2]), ...refs.map(r => r.y));
    if (zero) lo = Math.min(0, lo); if (lo === hi) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.08; if (!zero || lo < 0) lo -= pad; hi += pad;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), tk = ticks(lo, hi), L = Math.max(...tk.map(t => [...String(fmt(t))].reduce((a, c) => a + (c > '\u1100' ? 12.5 : 7), 0))) + 12, R = 14, T = 10, B = 24;
    const px = v => L + (X(v) - x0) / (x1 - x0 || 1) * (W - L - R), py = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const g = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
    for (const t of tk) g.append(s('line', { x1: L, x2: W - R, y1: py(t), y2: py(t), class: t === 0 ? 'base' : 'grid' }), s('text', { x: L - 6, y: py(t) + 4, class: 'ax end' }, fmt(t)));
    const base = series[0].points, n = Math.min(base.length, Math.max(2, Math.min(5, Math.floor((W - L) / 90))));
    for (let i = 0; i < n; i++) { const p = base[Math.round(i * (base.length - 1) / (n - 1 || 1))]; g.append(s('text', { x: px(p[0]), y: H - 6, class: 'ax ' + (i === 0 ? '' : i === n - 1 ? 'end' : 'mid') }, xfmt(p[0]))); }
    if (band) g.append(s('path', { d: 'M' + band.map(b => `${px(b[0])},${py(b[2])}`).join('L') + 'L' + [...band].reverse().map(b => `${px(b[0])},${py(b[1])}`).join('L') + 'Z', class: 'wash ' + series[0].cls }));
    for (const r of refs) g.append(s('line', { x1: L, x2: W - R, y1: py(r.y), y2: py(r.y), class: 'ref' }), s('text', { x: W - R, y: py(r.y) - 5, class: 'ax end' }, `${r.name} ${fmt(r.y)}`));
    for (const m of marks) g.append(s('line', { x1: px(m.x), x2: px(m.x), y1: T, y2: H - B, class: 'ref' }), s('text', { x: px(m.x) + 5, y: T + 10, class: 'ax' }, m.name));
    for (const q of series) if (q.points.length) { g.append(s('path', { d: 'M' + q.points.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join('L'), class: 'ln ' + q.cls })); const e = q.points.at(-1); g.append(s('circle', { cx: px(e[0]), cy: py(e[1]), r: 4, class: 'dot ' + q.cls })); }
    const cross = s('line', { y1: T, y2: H - B, class: 'cross', visibility: 'hidden' }); g.append(cross);
    const near = (pts, t) => pts.reduce((a, p) => (Math.abs(X(p[0]) - t) < Math.abs(X(a[0]) - t) ? p : a), pts[0]);
    const move = e => { const r = g.getBoundingClientRect(), t = x0 + ((e.clientX - r.left) - L) / (W - L - R) * (x1 - x0), k = near(series.reduce((a, q) => (q.points.length > a.length ? q.points : a), []), t);
      cross.setAttribute('x1', px(k[0])); cross.setAttribute('x2', px(k[0])); cross.setAttribute('visibility', 'visible');
      const rows = series.map(q => { const p = near(q.points, X(k[0])); return [q.name + (p[0] !== k[0] ? ` (${xfmt(p[0])})` : ''), fmt(p[1]), q.cls]; }); const b = band && near(band, X(k[0])); if (b) rows.push(['80% 범위', `${fmt(b[1])} ~ ${fmt(b[2])}`]);
      tip(e.clientX, e.clientY, isDate ? k[0] : xfmt(k[0]), rows); };
    g.addEventListener('pointermove', move); g.addEventListener('pointerdown', move); g.addEventListener('pointerleave', () => { hideTip(); cross.setAttribute('visibility', 'hidden'); });
    return g;
  };
  const xsAll = [...new Set(series.flatMap(q => q.points.map(p => p[0])))].sort((a, b) => (a < b ? 1 : -1)).slice(0, 80), maps = series.map(q => new Map(q.points));
  return h('div.chart', series.length > 1 && legend(series.map(q => [q.name, 'line.' + q.cls])), responsive(label, draw), tab && tableView([isDate ? '시점' : '구간', ...series.map(q => q.name)], xsAll.map(x => [isDate ? x : xfmt(x), ...maps.map(m => (m.has(x) ? fmt(m.get(x)) : '–'))])));
};
export const spark = pts => { const v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), X = i => 2 + i / (v.length - 1) * 92, Y = y => 24 - (y - lo) / (hi - lo || 1) * 20;
  return s('svg', { viewBox: '0 0 100 28', class: 'spark', 'aria-hidden': 'true' }, s('path', { d: 'M' + v.map((y, i) => `${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join('L') }), s('circle', { cx: X(v.length - 1), cy: Y(v.at(-1)), r: 3 })); };

/** rows: [{name, value, text, note, cls}] 0~max 가로 막대 */
export const bars = (rows, max = 100) => h('div.bars', rows.map(r => h('div.bar', { tabindex: 0, title: r.note || '', onpointermove: e => tip(e.clientX, e.clientY, r.name, [[r.note || '', r.text]]), onpointerleave: hideTip },
  h('span.nm', r.name), h('span.track', h('i.' + (r.cls || 's1'), { style: { width: Math.max(0, Math.min(100, r.value / max * 100)) + '%' } })), h('b', r.text))));
/** 전체를 나눈 막대. parts: [이름, 값] */
export const segments = (parts, fmt) => { const all = parts.filter(p => p[1] > 0), sorted = [...all].sort((a, b) => b[1] - a[1]), P = sorted.length > 6 ? [...sorted.slice(0, 5), ['나머지', sorted.slice(5).reduce((a, p) => a + p[1], 0)]] : sorted, T = P.reduce((a, p) => a + p[1], 0) || 1;
  return h('div.chart', h('div.seg', { role: 'img', 'aria-label': P.map(p => `${p[0]} ${fmt(p[1])}`).join(', ') }, P.map((p, i) => h('i.s' + (i + 1), { style: { 'flex-grow': p[1] / T }, onpointermove: e => tip(e.clientX, e.clientY, p[0], [[(p[1] / T * 100).toFixed(1) + '%', fmt(p[1]), 's' + (i + 1)]]), onpointerleave: hideTip }, p[1] / T > 0.09 ? Math.round(p[1] / T * 100) + '%' : ''))), legend(P.map((p, i) => [`${p[0]} ${fmt(p[1])}`, 's' + (i + 1)]))); };
/** 스스로 매긴 점수와 계산 점수의 간격 */
export const dumbbell = rows => h('div.chart', legend([['내가 매긴 점수', 's2'], ['계산된 점수', 's1']]), h('div.bars', rows.map(r => h('div.bar', { tabindex: 0, onpointermove: e => tip(e.clientX, e.clientY, r.name, [['내가 매긴 점수', num(r.a), 's2'], ['계산된 점수', num(r.b), 's1']]), onpointerleave: hideTip },
  h('span.nm', r.name), h('span.track.thin', h('u', { style: { left: Math.min(r.a, r.b) + '%', width: Math.abs(r.a - r.b) + '%' } }), h('em.s2', { style: { left: r.a + '%' } }), h('em.s1', { style: { left: r.b + '%' } })), h('b', (r.a > r.b ? '+' : r.a < r.b ? '−' : '') + Math.abs(r.a - r.b))))));
export const heat = (names, m) => h('div.scroll', h('table.heat', h('thead', h('tr', h('th'), names.map(n => h('th', n)))), h('tbody', m.map((r, i) => h('tr', h('th', { scope: 'row' }, names[i]), r.map(v => { const k = Math.min(1, Math.abs(v)), c = h('td' + (k > 0.55 ? '.strong' : ''), num(v, 2)); c.style.setProperty('--k', Math.round(k * 100) + '%'); c.classList.add(v >= 0 ? 'pos' : 'neg'); return c; }))))));
