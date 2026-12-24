import { h, card, btn, day, link, today, download, note, live } from '../ui.js';
import { me, edit, uid } from '../store.js';
import { upcoming, toICS, daysBetween } from '../lib/events.js';
export default () => {
  const t = today(); let kind = '전체';
  const date = h('input', { type: 'date', value: t, 'aria-label': '날짜' }), title = h('input', { type: 'text', maxlength: 60, placeholder: '예: 전세 만기', 'aria-label': '일정 이름' });
  const body = h('div'), all = () => upcoming(t, 365, me().events);
  const draw = () => {
    const list = all().filter(e => kind === '전체' || e.kind === kind), by = {};
    for (const e of list) (by[e.date.slice(0, 7)] ??= []).push(e);
    body.replaceChildren(h('div.filters', h('div.seg-btn', { role: 'group', 'aria-label': '종류' }, ['전체', ...new Set(all().map(e => e.kind))].map(k => h('button', { type: 'button', 'aria-pressed': String(k === kind), onclick: () => { kind = k; draw(); } }, k))), btn('캘린더 파일 받기', () => download('life-observatory.ics', toICS(list), 'text/calendar'))),
      ...Object.entries(by).map(([m, l]) => card(`${m.slice(0, 4)}년 ${+m.slice(5)}월`, null, h('ul.list', l.map(e => h('li', h('b.dd', daysBetween(t, e.date) ? 'D-' + daysBetween(t, e.date) : '오늘'), h('span', e.url ? link(e.url, e.title) : e.title, h('small', [day(e.date), e.kind, e.note].filter(Boolean).join(', '))), e.id && btn('삭제', () => { edit(d => { d.events = d.events.filter(x => x.id !== e.id); }); draw(); }, 'quiet')))))));
  };
  draw();
  return [h('header.page', h('h1', '금융·생활 일정'), h('p.lead', '앞으로 1년의 통화정책, 세금, 만기, 건강 일정입니다.')),
    card('내 일정 추가', '이 브라우저에만 저장됩니다', h('form.row', { onsubmit: e => { e.preventDefault(); if (!title.value.trim() || !date.value) return; edit(d => d.events.push({ id: uid(), date: date.value, title: title.value.trim() })); title.value = ''; draw(); } }, date, title, h('button.primary', { type: 'submit' }, '추가'))),
    body, note('세금 기한은 주말이면 다음 월요일로 옮겨 표시하지만 공휴일은 반영하지 않습니다. 물가·고용 통계 발표일은 ', link('https://www.mods.go.kr/lcofNewsPln.es?mid=a30302000000', '국가데이터처 공표일정'), '에서 확인하세요.')];
};
