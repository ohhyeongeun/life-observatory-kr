import { h, leave } from './ui.js';
import { hideTip } from './charts.js';
import { me, onChange, save, setRecorder } from './store.js';
import { snapshot, addSnapshot } from './lib/insight.js';
import { today as todayStr } from './ui.js';
import today from './views/today.js'; import macro from './views/macro.js'; import calendar from './views/calendar.js'; import assets from './views/assets.js'; import position from './views/position.js';
import time from './views/time.js'; import capital from './views/capital.js'; import world from './views/world.js'; import wiki from './views/wiki.js'; import mine from './views/me.js';
const V = { today: ['오늘', today], macro: ['거시·리스크', macro], calendar: ['일정', calendar], assets: ['내 자산', assets], position: ['내 위치', position], time: ['시간·계리', time], capital: ['건강·관계', capital], world: ['사회·지구촌', world], wiki: ['나의 위키', wiki], me: ['내 정보', mine] };
const main = document.getElementById('main'), nav = document.getElementById('nav'), ex = document.getElementById('example'), theme = document.getElementById('theme');
const T = ['자동', '밝게', '어둡게'], M = [null, 'light', 'dark']; let ti = Math.max(0, M.indexOf(localStorage.getItem('lo.theme')));
const paint = () => { M[ti] ? document.documentElement.setAttribute('data-theme', M[ti]) : document.documentElement.removeAttribute('data-theme'); theme.textContent = '화면: ' + T[ti]; };
theme.addEventListener('click', () => { ti = (ti + 1) % 3; M[ti] ? localStorage.setItem('lo.theme', M[ti]) : localStorage.removeItem('lo.theme'); paint(); }); paint();
setRecorder(p => addSnapshot(p.history, snapshot(p, todayStr())));
if (!me().example) save();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
const ctx = { redraw: () => draw() };
const draw = () => {
  const [, k = 'today', arg] = location.hash.split('/'), id = V[k] ? k : 'today';
  let a; try { a = arg && decodeURIComponent(arg); } catch { a = null; }
  leave(); hideTip();
  nav.replaceChildren(...Object.entries(V).map(([n, [t]]) => h('a', { href: '#/' + n, 'aria-current': n === id ? 'page' : null }, t)));
  nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  document.title = `${V[id][0]} | 삶의 관측소`;
  try { main.replaceChildren(...[V[id][1](ctx, a)].flat(Infinity).filter(x => x != null && x !== false)); } catch (e) { console.error(e); main.replaceChildren(h('p', '이 화면을 그리지 못했습니다. 새로 고쳐 주세요.')); }
  scrollTo(0, 0);
};
const flag = () => { ex.hidden = !me().example; }; onChange(flag); flag();
const get = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject(new Error(f))));
Promise.all([get('market.json'), get('news.json').catch(() => null)]).then(([m, n]) => { ctx.market = m; ctx.news = n; draw(); addEventListener('hashchange', draw); }).catch(e => { console.error(e); main.replaceChildren(h('p', '자료를 불러오지 못했습니다. 잠시 뒤 새로 고쳐 주세요.')); });
