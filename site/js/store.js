// 모든 개인 정보는 이 브라우저의 localStorage에만 저장됩니다. 네트워크로 보내는 코드는 없습니다.
const KEY = 'life-observatory.v1';
export const EXAMPLE = {
  example: true, birthYear: 1990, birthMonth: 6, sex: 'm', hazard: 1, city: '서울',
  income: 320, spend: 220, debtPay: 45, retireAge: 63, retiredSpend: 200, pension: 100, pensionAge: 65, targetRisk: 50, cover: 5000, familySpend: 0, familyYears: 0,
  assets: { cash: 1500, kr: 800, us: 1200, bond: 0, gold: 0, crypto: 0, pension: 900, home: 0, jeonse: 15000, other: 500 }, debts: { mortgage: 8000, credit: 300, other: 0 },
  workH: 42, workDays: 5, commuteMin: 80, sleep: 6.8, chore: 1.5, activity: 90, smoke: false, checkup: true, supSick: true, supTalk: true, supMoney: false, learnH: 2, volunteer: 0, donation: 1,
  parentAge: 63, parentSex: 'f', parentVisits: 6, self: { money: 50, health: 50, relation: 50, time: 50, growth: 50, give: 50 }, prices: { health: 0, relation: 0, free: 0 }, convert: false,
  history: [], people: [], habits: {}, forecasts: [], quiz: {}, notes: {}, events: [], guess: null,
};
const clone = o => JSON.parse(JSON.stringify(o));
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const BAD = new Set(['__proto__', 'constructor', 'prototype']);
/** 저장본을 기본 틀에 맞춰 정리합니다. 형식이 다른 값은 버립니다. */
export const merge = (base, x) => {
  const out = clone(base);
  if (!isObj(x)) return out;
  for (const k of Object.keys(base)) {
    const b = base[k], v = x[k];
    if (v === undefined) continue;
    if (['notes', 'habits', 'quiz'].includes(k)) { if (isObj(v)) out[k] = Object.fromEntries(Object.entries(clone(v)).filter(([n]) => !BAD.has(n))); }
    else if (Array.isArray(b)) { if (Array.isArray(v)) out[k] = clone(v).filter(isObj); }
    else if (isObj(b)) out[k] = merge(b, v);
    else if (k === 'guess') { if (v === null || Number.isFinite(v)) out[k] = v; }
    else if (typeof v === typeof b && (typeof v !== 'number' || Number.isFinite(v))) out[k] = v;
  }
  if (!['m', 'f'].includes(out.sex)) out.sex = 'm';
  if (!['m', 'f'].includes(out.parentSex)) out.parentSex = 'f';
  return out;
};
let data;
try { data = merge(EXAMPLE, JSON.parse(localStorage.getItem(KEY))); } catch { data = clone(EXAMPLE); }
const subs = new Set();
export const me = () => data;
export const onChange = f => { subs.add(f); return () => subs.delete(f); };
let recorder = null;
/** 저장할 때마다 변화 기록을 남기는 함수를 등록합니다. 예시 상태에서는 부르지 않습니다 */
export const setRecorder = f => { recorder = f; };
export const save = () => { if (recorder && !data.example) data.history = recorder(data); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { alert('브라우저 저장 공간에 쓰지 못했습니다. 파일로 내보내 두세요.'); } for (const f of [...subs]) f(); };
export const set = (path, v) => { const ks = path.split('.'), l = ks.pop(); let o = data; for (const k of ks) o = o[k]; o[l] = v; if (!['convert', 'guess', 'quiz'].includes(path)) data.example = false; save(); };
export const setMany = list => { for (const [path, v] of list) { const ks = path.split('.'), l = ks.pop(); let o = data; for (const k of ks) o = o[k]; o[l] = v; } data.example = false; save(); };
export const edit = f => { f(data); save(); };
export const replace = x => { data = merge(EXAMPLE, x); save(); };
export const reset = () => { data = clone(EXAMPLE); localStorage.removeItem(KEY); for (const f of [...subs]) f(); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
