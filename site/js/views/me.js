import { h, card, form, btn, note, download, today, link } from '../ui.js';
import { me, set, replace, reset } from '../store.js';
import { CITIES } from '../lib/ref.js';
export default ({ redraw }) => {
  const msg = h('p.fine', { role: 'status' }), file = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': '가져올 파일', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { const x = JSON.parse(await f.text()); if (!x || typeof x !== 'object' || !x.assets) throw 0; if (confirm('지금 저장된 내용을 이 파일로 바꿀까요?')) { replace(x); redraw(); } } catch { msg.textContent = '이 사이트에서 내보낸 파일이 아닙니다.'; } } });
  return [h('header.page', h('h1', '내 정보'), h('p.lead', '여기서 넣은 값이 모든 화면의 계산에 쓰입니다.')),
    card('기본', null, form([['birthYear', '태어난 해', '년', { min: 1920, max: 2015 }], ['birthMonth', '태어난 달', '월', { min: 1, max: 12 }], ['sex', '성별(생명표 기준)', { m: '남성', f: '여성' }], ['city', '날씨 지역', Object.fromEntries(Object.keys(CITIES).map(c => [c, c]))]])),
    card('돈', '세후, 한 달 기준', form([['income', '소득', '만원'], ['spend', '생활비(상환 제외)', '만원'], ['debtPay', '대출 상환', '만원'], ['assets.cash', '현금·예금', '만원'], ['retireAge', '은퇴 나이', '세', { min: 20, max: 100 }], ['pension', '예상 국민연금', '만원/월']]), h('a.more', { href: '#/assets' }, '자산과 빚 자세히 입력')),
    card('시간', null, form([['workH', '주 근로시간', '시간', { max: 100 }], ['commuteMin', '하루 왕복 통근', '분', { max: 600 }], ['sleep', '하루 수면', '시간', { max: 14 }], ['chore', '하루 집안일', '시간', { max: 14 }]]), h('a.more', { href: '#/capital' }, '건강과 관계 입력')),
    card('보관과 이동', '모든 입력은 이 브라우저에만 있습니다', h('p', '브라우저 기록을 지우면 함께 사라지므로 가끔 파일로 내보내 두세요. 파일은 암호화되지 않으니 안전한 곳에 보관하세요.'), h('div.row', btn('파일로 내보내기', () => download(`life-observatory-${today()}.json`, JSON.stringify(me(), null, 1), 'application/json'), 'primary'), h('label.btn', '파일 가져오기', file), btn('모두 지우기', () => { if (confirm('이 브라우저에 저장된 내용을 모두 지울까요? 되돌릴 수 없습니다.')) { reset(); redraw(); } }, 'quiet')), msg),
    card('한계', null, h('p', '교육과 자기 점검을 위한 도구이며 투자, 세무, 보험, 의료 자문이 아닙니다. 중요한 결정은 원자료와 전문가에게 확인하세요.'), note(link('https://github.com/ohhyeongeun/life-observatory-kr', '소스 코드와 계산 방법')))];
};
