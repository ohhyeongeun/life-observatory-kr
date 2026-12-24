import { h, table, num, won, card, form, btn, note, download, today, link } from '../ui.js';
import { me, setMany, replace, reset } from '../store.js';
import { CITIES } from '../lib/ref.js';
import { parseInput, TEMPLATE, INPUTS } from '../lib/insight.js';
export default ({ redraw }) => {
  const msg = h('p.fine', { role: 'status' }), file = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': '가져올 파일', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { const x = JSON.parse(await f.text()); if (!x || typeof x !== 'object' || !x.assets) throw 0; if (confirm('지금 저장된 내용을 이 파일로 바꿀까요?')) { replace(x); redraw(); } } catch { msg.textContent = '이 사이트에서 내보낸 파일이 아닙니다.'; } } });
  return [h('header.page', h('h1', '내 정보'), h('p.lead', '여기서 넣은 값이 모든 화면의 계산에 쓰입니다.')),
    quick(redraw),
    card('기본', null, form([['birthYear', '태어난 해', '년', { min: 1920, max: 2015 }], ['birthMonth', '태어난 달', '월', { min: 1, max: 12 }], ['sex', '성별(생명표 기준)', { m: '남성', f: '여성' }], ['city', '날씨 지역', Object.fromEntries(Object.keys(CITIES).map(c => [c, c]))]])),
    card('돈', '세후, 한 달 기준', form([['income', '소득', '만원'], ['spend', '생활비(상환 제외)', '만원'], ['debtPay', '대출 상환', '만원'], ['assets.cash', '현금·예금', '만원'], ['retireAge', '은퇴 나이', '세', { min: 20, max: 100 }], ['pension', '예상 국민연금', '만원/월']]), h('a.more', { href: '#/assets' }, '자산과 빚 자세히 입력')),
    card('시간', null, form([['workH', '주 근로시간', '시간', { max: 100 }], ['commuteMin', '하루 왕복 통근', '분', { max: 600 }], ['sleep', '하루 수면', '시간', { max: 14 }], ['chore', '하루 집안일', '시간', { max: 14 }]]), h('a.more', { href: '#/capital' }, '건강과 관계 입력')),
    card('보관과 이동', '모든 입력은 이 브라우저에만 있습니다', h('p', '브라우저 기록을 지우면 함께 사라지므로 가끔 파일로 내보내 두세요. 파일은 암호화되지 않으니 안전한 곳에 보관하세요.'), h('div.row', btn('파일로 내보내기', () => download(`life-observatory-${today()}.json`, JSON.stringify(me(), null, 1), 'application/json'), 'primary'), h('label.btn', '파일 가져오기', file), btn('모두 지우기', () => { if (confirm('이 브라우저에 저장된 내용을 모두 지울까요? 되돌릴 수 없습니다.')) { reset(); redraw(); } }, 'quiet')), msg),
    card('한계', null, h('p', '교육과 자기 점검을 위한 도구이며 투자, 세무, 보험, 의료 자문이 아닙니다. 중요한 결정은 원자료와 전문가에게 확인하세요.'), note(link('https://github.com/ohhyeongeun/life-observatory-kr', '소스 코드와 계산 방법')))];
};

const show = (path, v) => (typeof v === 'boolean' ? (v ? '예' : '아니오') : path === 'sex' ? (v === 'm' ? '남성' : '여성') : typeof v === 'string' ? v : /^(assets|debts)\.|^(income|spend|debtPay|retiredSpend|pension)$/.test(path) ? won(v) : path === 'birthYear' ? String(v) : num(v, v % 1 ? 1 : 0));
function quick(redraw) {
  const ta = h('textarea', { rows: 12, 'aria-label': '빠른 입력', value: TEMPLATE, spellcheck: 'false' }), out = h('div.quickout', { role: 'status' });
  const read = () => { const { ok, bad } = parseInput(ta.value, Object.keys(CITIES));
    out.replaceChildren(...[ok.length > 0 && table(['항목', '읽은 값'], ok.map(([k, n, v]) => [n, show(k, v)]), 'nums'), bad.length > 0 && h('p', '읽지 못한 줄: ', bad.join(' / ')), !ok.length && h('p', '읽은 값이 없습니다. 콜론(:) 뒤에 값을 적어 주세요.'), ok.length > 0 && btn(`${ok.length}개 값 저장하기`, () => { setMany(ok.map(([k, , v]) => [k, v])); redraw(); }, 'primary')].filter(Boolean)); };
  return card('빠른 입력', '아는 줄만 채우면 됩니다. 비운 줄은 지금 값을 그대로 둡니다', ta, h('div.row', btn('읽어 보기', read, 'primary'), btn('예시로 채우기', () => { ta.value = INPUTS.map(f => `${f[1]}: ${f[5]}`).join('\n'); }, 'quiet')), out, note('금액에 단위가 없으면 만원으로 읽습니다. 예: 3억 2000만원, 320만원, 1500'));
}
