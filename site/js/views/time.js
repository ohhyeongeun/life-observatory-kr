import { h, live, card, tile, form, num, won, pct, note, source, today, table } from '../ui.js';
import { me } from '../store.js';
import { lineChart, segments } from '../charts.js';
import { survival, lifeExp, deathAgeAt, termMonthly, annuity } from '../lib/actuarial.js';
import { timeLeft, timeBudget, parentMeet, money } from '../lib/life.js';
import { REF } from '../lib/ref.js';
let price = 100;
export default () => {
  const t = today(), out = h('p.lead'), pr = h('input', { type: 'number', min: 0, value: price, 'aria-label': '가격', oninput: e => { price = e.target.valueAsNumber || 0; conv(); } });
  const conv = () => { const w = timeBudget(me()).wage; out.textContent = w > 0 ? `${won(price)}은 내 시간 ${num(price / w, 1)}시간입니다. 하루 8시간 일하면 ${num(price / w / 8, 1)}일입니다.` : '소득과 근로시간을 입력하면 계산됩니다.'; };
  conv();
  return [h('header.page', h('h1', '시간과 계리'), h('p.lead', '남은 시간을 생명표로 추정하고, 보험사가 쓰는 방식으로 위험의 값을 매깁니다.')),
    live(() => { conv(); const p = me(), T = timeLeft(p, t), a = T.age, pts = []; for (let x = Math.floor(a); x <= 105; x++) pts.push([x, survival(a, x - a, p.sex, p.hazard) * 100]);
      const par = parentMeet(p), b = timeBudget(p), n = Math.floor(T.endAge), hEnd = a + T.healthy;
      const m = money(p), need = p.familySpend * 12 * p.familyYears + m.debts, have = p.cover + p.assets.cash + p.assets.kr + p.assets.us + p.assets.bond + p.assets.gold + p.assets.crypto, gap = Math.max(0, need - have), term = Math.max(1, Math.min(30, Math.round(p.familyYears || 20))), i = 0.025;
      return [
        h('div.tiles', tile('기대여명', `${num(T.e, 1)}년`, `평균 ${num(T.endAge)}세까지`, 'hero'), tile('건강하게 남은 시간', `약 ${num(T.healthy)}년`, '평균 유병 기간을 뺀 근사'), tile('자유시간', `${num(T.freeHours)}시간`, '건강하고 깨어 있는 시간'), tile('자유시간의 값', won(T.freeHours * b.wage), `실질 시급 ${num(b.wage * 10000)}원으로 환산`)),
        card('생존 곡선', `${num(a, 1)}세 ${p.sex === 'm' ? '남성' : '여성'}, 위험 배수 ${num(p.hazard, 1)}`, lineChart({ label: '나이별 생존확률', series: [{ name: '생존확률', cls: 's1', points: pts }], fmt: v => num(v) + '%', xf: v => v + '세', zero: true, marks: [{ x: Math.min(105, Math.round(deathAgeAt(a, p.sex, 0.5, p.hazard))), name: '절반이 생존' }] }),
          table(['기간', '사망할 확률', '100명 가운데'], [1, 5, 10, 20, 30].map(y => { const q = 1 - survival(a, y, p.sex, p.hazard); return [`${y}년 안`, pct(q, q < 0.01 ? 2 : 1), num(q * 100, q < 0.01 ? 1 : 0) + '명']; }), 'nums'),
          h('p', `네 명 중 한 명은 ${num(deathAgeAt(a, p.sex, 0.75, p.hazard))}세 전에 사망하고, 네 명 중 한 명은 ${num(deathAgeAt(a, p.sex, 0.25, p.hazard))}세를 넘깁니다.`), note('개인의 진단이나 가족력은 반영하지 않는 인구 평균입니다. 의료 판단에 쓰지 마세요.'), source(REF.life)),
        card('한 칸이 1년인 인생', null, h('div.years', { role: 'img', 'aria-label': `${Math.floor(a)}년을 살았고 기대수명은 ${n}세입니다` }, Array.from({ length: 100 }, (_, y) => h('i.' + (y < Math.floor(a) ? 'past' : y === Math.floor(a) ? 'now' : y < hEnd ? 'good' : y < n ? 'ill' : 'rest')))), h('div.legend', [['past', '지나온 해'], ['now', '올해'], ['good', '건강할 해'], ['ill', '아플 수 있는 해'], ['rest', '기대수명 이후']].map(([c, l]) => h('span', h('i.yr.' + c), l)))),
        card('일주일 168시간', null, segments([['수면', b.sleep], ['일', b.work], ['자유시간', b.free], ['집안일', b.chore], ['통근', b.commute]], v => num(v, 1) + '시간')),
        par && card('부모님과 남은 시간', null, h('div.tiles', tile('남은 만남', `약 ${num(par.times)}번`, `해마다 ${num(p.parentVisits)}번 만난다면`, 'hero'), tile('한 번 더 만나면', `+${num(par.years)}번`, '해마다 한 번씩 늘릴 때'))),
        card('보장 공백과 적정 보험료', '내가 없을 때 가족에게 필요한 돈', h('div.tiles', tile('필요한 돈', won(need), '생활비와 남은 빚'), tile('준비된 돈', won(have), '사망보험금과 금융자산'), tile('공백', won(gap), gap ? '정기보험으로 메울 크기' : '추가 사망보장이 필요하지 않습니다')), table(['사망보험금 1억원', '월 순보험료'], [10, 20, 30].map(y => [`${y}년 만기`, num(termMonthly(a, y, p.sex, i, p.hazard) * 1e8) + '원']), 'nums'), gap > 0 && h('p', `공백 ${won(gap)}을 ${term}년 동안 메우는 순보험료는 한 달에 약 ${num(gap * 1e4 * termMonthly(a, term, p.sex, i, p.hazard))}원입니다.`), note('순보험료는 사망확률과 이율 2.5%만으로 계산한 원가입니다. 실제 보험료에는 사업비가 붙고, 가입 심사를 거친 사람의 사망률은 인구 평균보다 낮습니다. 견적이 이 값의 몇 배인지 비교해 보세요.')),
        card('평생 받는 돈의 값', '생명연금의 현재가치', h('p', `지금부터 평생 매달 100만원(오늘 물가)을 받을 권리의 값은 실질 할인율 2%로 약 ${won(1200 * annuity(a, p.sex, 0.02, { k: p.hazard }))}입니다. 연금 상품의 일시납 가격이나 연금 대신 받는 일시금과 비교할 수 있습니다.`)),
      ]; }),
    card('가격을 시간으로 바꾸기', '통근까지 넣은 실질 시급 기준', h('div.row', pr, h('span', '만원')), out),
    card('계산에 쓰는 내 정보', '이 브라우저에만 저장됩니다', form([['birthYear', '태어난 해', '년', { min: 1920, max: 2015 }], ['birthMonth', '태어난 달', '월', { min: 1, max: 12 }], ['sex', '성별(생명표 기준)', { m: '남성', f: '여성' }], ['hazard', '위험 배수', '배', { min: 0.3, max: 5, step: 0.1, hint: '1이 평균, 흡연은 대략 2' }], ['workH', '주 근로시간', '시간', { max: 100 }], ['workDays', '주 출근일', '일', { max: 7 }], ['commuteMin', '하루 왕복 통근', '분', { max: 600 }], ['sleep', '하루 수면', '시간', { max: 14 }], ['chore', '하루 집안일', '시간', { max: 14 }], ['parentAge', '부모님 나이', '세', { max: 110, hint: '0이면 숨김' }], ['parentSex', '부모님 성별', { f: '어머니', m: '아버지' }], ['parentVisits', '한 해 만나는 횟수', '번'], ['familySpend', '가족에게 필요한 월 생활비', '만원'], ['familyYears', '필요한 기간', '년', { max: 60 }], ['cover', '가입한 사망보험금', '만원']]))];
};
