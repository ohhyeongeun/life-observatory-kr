import { h, card, btn, link, note, won, num, today, safeUrl } from '../ui.js';
import { me, edit } from '../store.js';
import { money, timeLeft, scores, DOMAINS } from '../lib/life.js';
export const QUESTIONS = ['오늘 하루가 한 번 더 주어진다면 무엇을 다르게 하겠습니까?', '지금 걱정하는 일 가운데 5년 뒤에도 중요할 일은 무엇입니까?', '최근 누군가에게 받은 도움은 무엇이었습니까?', '돈이 충분하다면 그만둘 일과 계속할 일은 무엇입니까?', '내가 틀렸을 가능성이 가장 큰 믿음은 무엇입니까?', '이번 주에 가장 살아 있다고 느낀 순간은 언제였습니까?', '미루고 있는 연락은 누구에게 할 연락입니까?', '내 소비 가운데 후회 없는 것과 후회하는 것은 무엇입니까?', '10년 뒤의 내가 지금의 나에게 고마워할 일은 무엇입니까?', '내 몸이 요즘 보내는 신호는 무엇입니까?', '내가 잘 모르면서 안다고 말한 것은 무엇입니까?', '오늘 세상을 조금 낫게 만든 일이 있었습니까?', '지금 내 시간을 가장 많이 가져가는 것은 그럴 만합니까?', '누구처럼 되고 싶고, 그 이유는 무엇입니까?'];
const TPL = { '나의 가치관': '## 지키고 싶은 것\n- \n\n## 하지 않을 것\n- \n\n[[나]]', '투자 원칙': '## 목표와 기간\n\n## 자산 비중과 조정 규칙\n- 목표에서 5%p 벗어나면 점검\n\n## 팔지 않을 조건\n\n[[나]]', '건강 기록': '## 가족력\n\n## 검진 결과와 날짜\n\n## 복용 중인 약\n\n[[나]]', '주거 기록': '## 계약일과 만기\n\n## 보증금 보호(전입신고, 확정일자, 보증보험)\n- [ ] \n\n[[나]]', '세상에 남길 것': '## 내가 풀고 싶은 문제\n\n## 올해 할 한 가지\n\n[[나]]', '비상시 안내': '## 연락할 사람\n\n## 계좌와 보험 목록(비밀번호는 적지 마세요)\n\n[[나]]' };
/** 안전한 최소 마크다운: innerHTML을 쓰지 않습니다 */
const inline = (s, go) => { const out = [], re = /\[\[([^\]\n]+)\]\]|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g; let i = 0, m; while ((m = re.exec(s))) { out.push(s.slice(i, m.index)); if (m[1]) { const t = m[1].trim(); out.push(h('a' + (t === '나' || me().notes[t] ? '' : '.red'), { href: '#/wiki/' + encodeURIComponent(t) }, t)); } else if (m[2]) out.push(h('strong', m[2])); else out.push(safeUrl(m[4]) ? link(m[4], m[3]) : m[3]); i = re.lastIndex; } out.push(s.slice(i)); return out; };
export const render = src => { const root = h('div.md'); let ul = null; for (const line of src.split('\n')) { let m; if ((m = line.match(/^\s*[-*] (?:\[([ x])\] )?(.*)/))) { ul ??= root.appendChild(h('ul')); ul.append(h('li', m[1] ? (m[1] === 'x' ? '☑ ' : '☐ ') : '', inline(m[2]))); continue; } ul = null; if ((m = line.match(/^(#{1,3}) (.*)/))) root.append(h('h' + (m[1].length + 1), inline(m[2]))); else if (line.trim()) root.append(h('p', inline(line))); } return root; };
const links = s => [...s.matchAll(/\[\[([^\]\n]+)\]\]/g)].map(m => m[1].trim());
export default (_, arg) => {
  const root = h('div.wiki'); let name = arg || '나', editing = false;
  const go = n => { location.hash = '#/wiki/' + encodeURIComponent(n); };
  const draw = () => {
    const N = me().notes, names = Object.keys(N).sort((a, b) => (N[b].at < N[a].at ? -1 : 1)), q = h('input', { type: 'search', placeholder: '문서 찾기 또는 새 제목', 'aria-label': '문서 찾기' }), list = h('ul.plain');
    const fill = () => list.replaceChildren(...['나', ...names.filter(n => n !== '나')].filter(n => (n + (N[n]?.body || '')).includes(q.value.trim())).map(n => h('li', h('a', { href: '#/wiki/' + encodeURIComponent(n), 'aria-current': n === name ? 'page' : null }, n)))); q.addEventListener('input', fill); fill();
    const side = h('aside', h('form.row', { onsubmit: e => { e.preventDefault(); if (q.value.trim()) go(q.value.trim().slice(0, 60)); } }, q), list, Object.keys(TPL).some(k => !N[k]) && [h('h3', '틀로 시작하기'), h('ul.plain', Object.keys(TPL).filter(k => !N[k]).map(k => h('li', btn(k, () => { edit(d => { d.notes[k] = { body: TPL[k], at: new Date().toISOString() }; }); go(k); }, 'quiet'))))]);
    const cur = N[name], back = names.filter(n => n !== name && links(N[n].body).includes(name));
    let body;
    if (editing) { const ta = h('textarea', { rows: 18, 'aria-label': '본문', value: cur?.body || (name === '나' ? '' : '\n\n[[나]]') }); body = [ta, note('[[문서 이름]]으로 다른 문서를 잇고, ## 제목, - 목록, **굵게**를 쓸 수 있습니다.'), h('div.row', btn('저장', () => { const v = ta.value; edit(d => { d.notes[name] = { body: v, at: new Date().toISOString() }; }); editing = false; draw(); }, 'primary'), btn('취소', () => { editing = false; draw(); }))]; }
    else body = [cur ? render(cur.body) : name === '나' ? h('p', '나를 소개하는 첫 문장을 적어 보세요. 다른 문서는 [[이름]]으로 이을 수 있습니다.') : h('p', '아직 없는 문서입니다. 편집을 눌러 만들어 보세요.'), h('div.row', btn('편집', () => { editing = true; draw(); }, 'primary'), cur && btn('삭제', () => { if (confirm(`'${name}' 문서를 삭제할까요? 되돌릴 수 없습니다.`)) { edit(d => { delete d.notes[name]; }); go('나'); draw(); } }, 'quiet')), back.length > 0 && [h('h3', '이 문서를 가리키는 문서'), h('ul.plain', back.map(n => h('li', h('a', { href: '#/wiki/' + encodeURIComponent(n) }, n))))]];
    root.replaceChildren(side, h('article.card', name === '나' && !editing && infobox(), h('h2', name), cur && h('p.fine', new Date(cur.at).toLocaleString('ko-KR') + ' 수정'), body));
  };
  draw();
  return [h('header.page', h('h1', '나의 위키'), h('p.lead', '나에 관한 사실, 원칙, 기록을 서로 이어진 문서로 쌓습니다.')), root];
};
function infobox() { const p = me(), t = today(), m = money(p), T = timeLeft(p, t), s = scores(p, t), row = (a, b) => h('div', h('dt', a), h('dd', b)); return h('dl.infobox', h('div.cap', p.example ? '예시 정보' : '나의 요약'), row('나이', `${Math.floor(T.age)}세`), row('순자산', won(m.net)), row('저축률', num(m.saveRate * 100) + '%'), row('기대여명', num(T.e, 1) + '년'), ...Object.entries(DOMAINS).map(([k, n]) => row(n, s[k] + '점')), row('가까운 사람', p.people.length + '명'), row('예측 기록', p.forecasts.length + '개')); }
