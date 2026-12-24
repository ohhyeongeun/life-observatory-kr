import { me, set, onChange } from './store.js';
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const put = (el, kids) => { for (const k of kids.flat(Infinity)) if (k != null && k !== false && k !== '') el.append(k.nodeType ? k : String(k)); return el; };
export const h = (tag, props, ...kids) => {
  const [t, ...cls] = tag.split('.'), el = document.createElement(t);
  if (cls.length) el.className = cls.join(' ');
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (['value', 'checked', 'textContent'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  return put(el, kids);
};
export const safeUrl = u => (/^(https:\/\/|#\/)/.test(u || '') ? u : null);
export const link = (url, text, cls = 'a') => { const u = safeUrl(url); return u ? h(cls, u[0] === '#' ? { href: u } : { href: u, target: '_blank', rel: 'noopener noreferrer' }, text) : h('span', text); };
export const num = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d }) : '–');
/** 만원 → 읽기 쉬운 금액 */
export const won = x => {
  if (!Number.isFinite(x)) return '–';
  const s = x < 0 ? '−' : '', a = Math.abs(x);
  if (a >= 10000) { let e = Math.floor(a / 10000), m = Math.round(a % 10000 / 10) * 10; if (m >= 10000) { e++; m = 0; } return a >= 100000 || !m ? `${s}${num(a / 10000, a % 10000 && a >= 100000 ? 1 : 0)}억원` : `${s}${e}억 ${num(m)}만원`; }
  return a < 10 && a % 1 ? `${s}${num(Math.round(a * 100) * 100)}원` : `${s}${num(a)}만원`;
};
export const pct = (x, d = 1) => (Number.isFinite(x) ? num(x * 100, d) + '%' : '–');
export const signed = (x, d = 1, u = '') => (Number.isFinite(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), d) + u : '–');
export const day = s => { const d = new Date(s + 'T00:00'); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`; };
let cleanups = [];
export const onLeave = f => cleanups.push(f);
export const leave = () => { cleanups.forEach(f => f()); cleanups = []; };
/** 저장값이 바뀔 때마다 다시 그려지는 영역 */
export const live = (fn, tag = 'div.live') => { const el = h(tag); const draw = () => el.replaceChildren(...[fn()].flat(Infinity).filter(x => x != null && x !== false)); draw(); onLeave(onChange(draw)); return el; };
export const card = (title, sub, ...kids) => h('section.card', h('header', h('h3', title), sub && h('p.sub', sub)), ...kids);
export const tile = (label, value, note, cls = '') => h('div.tile' + (cls && '.' + cls), h('span.label', label), h('strong', value), note && h('span.note', note));
export const ICON = { good: '✓', neutral: '–', warning: '!', critical: '‼', none: '?' };
export const badge = (text, kind = 'neutral') => h('span.badge.' + kind, h('i', { 'aria-hidden': 'true' }, ICON[kind] || '–'), text);
export const table = (head, rows, cls = '') => h('div.scroll', h('table' + (cls && '.' + cls), h('thead', h('tr', head.map(x => h('th', x)))), h('tbody', rows.map(r => h('tr', r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
export const note = (...k) => h('p.fine', ...k);
export const source = r => note('출처: ', link(r.url, r.src), `, ${r.asOf} 기준`);
const at = path => path.split('.').reduce((o, k) => o[k], me());
/** [경로, 이름, 단위|선택지, {min,max,step,hint}] */
export const field = ([path, label, unit, o = {}]) => {
  const v = at(path);
  if (typeof v === 'boolean') return h('label.field.check', h('input', { type: 'checkbox', checked: v, 'data-path': path, onchange: e => set(path, e.target.checked) }), h('span', label));
  if (unit && typeof unit === 'object') return h('label.field', h('span', label), h('select', { 'data-path': path, onchange: e => set(path, e.target.value) }, Object.entries(unit).map(([k, t]) => { const x = h('option', { value: k }, t); x.selected = k === v; return x; })));
  const min = o.min ?? 0, max = o.max ?? 1e9;
  const inp = h('input', { type: 'number', inputmode: 'decimal', value: v, min, max, step: o.step ?? 'any', 'data-path': path, onchange: e => { const n = e.target.valueAsNumber; if (Number.isFinite(n)) { const c = Math.min(max, Math.max(min, n)); e.target.value = c; set(path, c); } else e.target.value = at(path); } });
  return h('label.field', h('span', label, o.hint && h('small', o.hint)), h('span.unit', inp, h('em', unit || '')));
};
export const form = defs => h('div.form', defs.map(field));
export const btn = (text, onclick, cls = '') => h('button' + (cls && '.' + cls), { type: 'button', onclick }, text);
export const download = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type })); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
