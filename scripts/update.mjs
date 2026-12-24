// 매일 한 번 공개 데이터를 모아 site/data/*.json을 만듭니다. 외부 패키지가 필요 없습니다.
// 일부 출처가 실패하면 직전 값을 그대로 두고 stale=true로 표시합니다.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pctRank, rollingVol, drawdowns, annVol, maxDrawdown, histVaR, returns, riskScore } from '../site/js/lib/quant.js';

const DIR = new URL('../site/data/', import.meta.url);
const KEY = process.env.ECOS_API_KEY || 'sample';
const now = new Date();
const kst = d => new Date(+d + 9 * 3600e3).toISOString().slice(0, 10);
const today = kst(now);

const limiter = n => { let act = 0; const q = []; const next = () => { if (act < n && q.length) { act++; q.shift()(); } };
  return f => new Promise((ok, no) => { q.push(() => f().then(ok, no).finally(() => { act--; next(); })); next(); }); };
const lim = { ecos: limiter(6), yahoo: limiter(4), wb: limiter(5), news: limiter(4) };
const get = async (url, as = 'json', tries = 3) => {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; life-observatory)' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r[as]();
    } catch (e) { if (i >= tries) throw e; await new Promise(s => setTimeout(s, 800 * i)); }
  }
};

/* ---------- 한국은행 ECOS ---------- */
// 'sample' 키는 요청당 10행 제한이라 나눠 받습니다. 개인 키가 있으면 한 번에 받습니다.
const ecosRows = async (path, svc, expect) => {
  const step = KEY === 'sample' ? 10 : 1000;
  const page = async a => {
    const d = await lim.ecos(() => get(`https://ecos.bok.or.kr/api/${svc}/${KEY}/json/kr/${a}/${a + step - 1}${path}`));
    if (!d[svc]) { if (d.RESULT?.CODE === 'INFO-200') return { list_total_count: 0, row: [] }; throw new Error(d.RESULT?.MESSAGE || 'ECOS 응답 오류'); }
    return d[svc];
  };
  const first = await page(1), total = Math.min(first.list_total_count, expect);
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(total / step) - 1) }, (_, i) => page(1 + step * (i + 1))));
  return [first, ...rest].flatMap(p => p.row);
};
const back = (months, f) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1));
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1; return f === 'Q' ? `${y}Q${Math.ceil(m / 3)}` : f === 'A' ? `${y}` : `${y}${String(m).padStart(2, '0')}`; };
const iso = t => /Q/.test(t) ? `${t.slice(0, 4)}-${String(t.slice(5) * 3).padStart(2, '0')}-01` : t.length === 6 ? `${t.slice(0, 4)}-${t.slice(4)}-01` : `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6)}`;
const ecos = async (code, f, item, months) => {
  const day = f === 'D';
  const from = day ? kst(new Date(+now - 40 * 864e5)).replaceAll('-', '') : back(months, f), to = day ? today.replaceAll('-', '') : back(0, f);
  const rows = await ecosRows(`/${code}/${f}/${from}/${to}/${item}`, 'StatisticSearch', 200);
  return rows.filter(r => r.DATA_VALUE != null && r.DATA_VALUE !== '').map(r => [iso(r.TIME), +r.DATA_VALUE]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
};
const yoy = s => { const m = new Map(s); return s.flatMap(([d, v]) => { const p = m.get(`${d.slice(0, 4) - 1}${d.slice(4)}`); return p ? [[d, +((v / p - 1) * 100).toFixed(2)]] : []; }); };

const ECOS = {
  base:     ['한국은행 기준금리', '%', '금리', ['722Y001', 'M', '0101000', 60]],
  kr3y:     ['국고채 3년', '%', '금리', ['721Y001', 'M', '5020000', 60], ['817Y002', 'D', '010200000']],
  kr10y:    ['국고채 10년', '%', '금리', ['721Y001', 'M', '5050000', 60], ['817Y002', 'D', '010210000']],
  corp:     ['회사채 3년 AA-', '%', '금리', ['721Y001', 'M', '7020000', 60], ['817Y002', 'D', '010300000']],
  mortgage: ['주택담보대출 금리', '%', '금리', ['121Y006', 'M', 'BECBLA0302', 60]],
  deposit:  ['예금 금리', '%', '금리', ['121Y002', 'M', 'BEABAA2', 60]],
  cpi:      ['소비자물가 상승률', '% (전년비)', '물가·경기', ['901Y009', 'M', '0', 73], null, yoy],
  leading:  ['선행지수 순환변동치', '2020=100', '물가·경기', ['901Y067', 'M', 'I16E', 60]],
  csi:      ['소비자심리지수', '100=장기평균', '물가·경기', ['511Y002', 'M', 'FME/99988', 60]],
  unemp:    ['실업률', '%', '물가·경기', ['901Y027', 'M', 'I61BC/I28A', 60]],
  gdp:      ['실질 GDP 성장률', '% (전기비)', '물가·경기', ['200Y102', 'Q', '10111', 72]],
  house:    ['주택 매매가격지수(KB)', '지수', '부동산·가계', ['901Y062', 'M', 'P63A', 60]],
  jeonse:   ['주택 전세가격지수(KB)', '지수', '부동산·가계', ['901Y063', 'M', 'P64A', 60]],
  credit:   ['가계신용 잔액', '조원', '부동산·가계', ['151Y001', 'Q', '1000000', 72], null, s => s.map(([d, v]) => [d, +(v / 1000).toFixed(1)])],
};
const YAHOO = {
  kospi: ['코스피', 'pt', '시장', '^KS11'], kosdaq: ['코스닥', 'pt', '시장', '^KQ11'], sp500: ['S&P 500', 'pt', '시장', '^GSPC'],
  nasdaq: ['나스닥', 'pt', '시장', '^IXIC'], nikkei: ['닛케이 225', 'pt', '시장', '^N225'], vix: ['VIX 변동성지수', 'pt', '시장', '^VIX'],
  usdkrw: ['원/달러', '원', '환율·원자재', 'KRW=X'], jpykrw: ['원/100엔', '원', '환율·원자재', 'JPYKRW=X', 100], dxy: ['달러인덱스', 'pt', '환율·원자재', 'DX-Y.NYB'],
  oil: ['WTI 유가', '달러', '환율·원자재', 'CL=F'], gold: ['금', '달러/온스', '환율·원자재', 'GC=F'], copper: ['구리', '달러/파운드', '환율·원자재', 'HG=F'],
  btc: ['비트코인', '달러', '시장', 'BTC-USD'], us10y: ['미국채 10년', '%', '금리', '^TNX'],
};
const sig = v => +(+v).toPrecision(6);
const weekly = s => { const m = new Map(); for (const [d, v] of s) { const t = new Date(d + 'T00:00Z'); t.setUTCDate(t.getUTCDate() + ((5 - t.getUTCDay() + 7) % 7)); m.set(t.toISOString().slice(0, 10), v); }
  const a = [...m]; if (a.length && a.at(-1)[0] > s.at(-1)[0]) a[a.length - 1][0] = s.at(-1)[0]; return a; };
const yahoo = async (sym, k = 1) => {
  const d = await lim.yahoo(() => get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5y&interval=1d`));
  const r = d.chart.result[0], off = r.meta.gmtoffset || 0, m = new Map();
  r.timestamp.forEach((t, i) => { const c = r.indicators.quote[0].close[i]; if (c > 0) m.set(new Date((t + off) * 1000).toISOString().slice(0, 10), c * k); });
  return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1));
};

/* ---------- 세계은행 ---------- */
const WB = {
  'SP.DYN.TFRT.IN': ['합계출산율', '명'], 'SP.DYN.LE00.IN': ['기대수명', '세'], 'SP.POP.65UP.TO.ZS': ['65세 이상 인구', '%'],
  'SH.STA.SUIC.P5': ['자살률', '10만명당'], 'SI.POV.GINI': ['지니계수', '0~100'], 'SG.GEN.PARL.ZS': ['여성 의원 비율', '%'],
  'NY.GDP.PCAP.PP.CD': ['1인당 GDP(PPP)', '달러'], 'EN.GHG.CO2.PC.CE.AR5': ['1인당 CO₂ 배출', '톤'], 'EG.FEC.RNEW.ZS': ['재생에너지 비중', '%'],
  'SH.DYN.MORT': ['5세 미만 사망률', '1천명당'], 'SI.POV.DDAY': ['극빈곤율(세계은행 기준선)', '%'], 'EG.ELC.ACCS.ZS': ['전기 이용 인구', '%'],
};
const wb = async id => {
  const d = await lim.wb(() => get(`https://api.worldbank.org/v2/country/KOR;WLD;OED;JPN;USA/indicator/${id}?format=json&per_page=500&date=2000:${now.getUTCFullYear()}`));
  const out = {};
  for (const r of d[1] || []) if (r.value != null) (out[r.countryiso3code] ??= []).push([r.date + '-01-01', sig(r.value)]);
  for (const k in out) out[k].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!out.KOR && !out.WLD) throw new Error('빈 응답');
  return out;
};

/* ---------- 뉴스(제목·링크만) ---------- */
const NEWS = { 경제: '한국은행 OR 물가 OR 환율 OR 경기', 부동산: '아파트 OR 전세 OR 주택공급', 노동: '고용 OR 임금 OR 노동시장', '인구·사회': '저출생 OR 고령화 OR 1인가구 OR 복지',
  건강: '건강보험 OR 감염병 OR 만성질환', '문화': '문화 트렌드 OR 전시 OR 출판', '국제': '국제정세 OR 관세 OR 분쟁', '기후·과학': '기후변화 OR 인공지능 OR 과학기술' };
const unxml = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const news = async q => {
  const x = await lim.news(() => get(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:1d')}&hl=ko&gl=KR&ceid=KR:ko`, 'text'));
  const seen = new Set(), out = [];
  for (const it of x.split('<item>').slice(1)) {
    const f = t => unxml((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '');
    const src = f('source'), title = f('title').replace(new RegExp(`\\s+-\\s+${src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), ''), url = f('link');
    const k = title.slice(0, 14);
    if (!/^https:\/\//.test(url) || !title || seen.has(k)) continue;
    seen.add(k); out.push({ title, url, src, at: new Date(f('pubDate')).toISOString() });
    if (out.length >= 10) break;
  }
  return out;
};

/* ---------- 실행 ---------- */
const read = async f => { try { return JSON.parse(await readFile(new URL(f, DIR), 'utf8')); } catch { return null; } };
await mkdir(DIR, { recursive: true });
const prev = await read('market.json') || {};
const series = {}, status = [], full = {};
const run = async (id, src, fn, keep) => {
  try { await fn(); status.push({ id, src, ok: true }); }
  catch (e) { const kept = keep(); status.push({ id, src, ok: false, kept, err: String(e.message).slice(0, 120) }); console.warn('실패', src, id, e.message); }
};
const keepSeries = id => () => { if (!prev.series?.[id]) return false; series[id] = { ...prev.series[id], stale: true }; return true; };
const jobs = [];
for (const [id, [name, unit, group, main, daily, map]] of Object.entries(ECOS)) jobs.push(run(id, '한국은행 ECOS', async () => {
  const [a, b] = await Promise.all([ecos(...main), daily ? ecos(...daily) : null]);
  const hist = map ? map(a) : a;
  if (hist.length < 2) throw new Error('자료 부족');
  const l = b?.length > 1 ? b : hist;
  series[id] = { name, unit, group, src: '한국은행 ECOS', freq: main[1], hist, last: l.at(-1)[1], prev: l.at(-2)[1], date: l.at(-1)[0], lastFreq: b?.length > 1 ? 'D' : main[1] };
}, keepSeries(id)));
for (const [id, [name, unit, group, sym, k]] of Object.entries(YAHOO)) jobs.push(run(id, 'Yahoo Finance', async () => {
  const s = await yahoo(sym, k); if (s.length < 300) throw new Error('자료 부족');
  full[id] = s; const v = s.map(x => x[1]), y = v.slice(-252);
  series[id] = { name, unit, group, src: 'Yahoo Finance', freq: 'W', hist: weekly(s).map(([d, x]) => [d, sig(x)]), daily: s.slice(-130).map(([d, x]) => [d, sig(x)]),
    last: sig(v.at(-1)), prev: sig(v.at(-2)), date: s.at(-1)[0], lastFreq: 'D',
    stats: { vol: +annVol(y).toFixed(4), mdd5: +maxDrawdown(v).toFixed(4), dd: +drawdowns(v).at(-1).toFixed(4), r1y: +(v.at(-1) / y[0] - 1).toFixed(4), var95m: +histVaR(monthly21(v)).var.toFixed(4) } };
}, keepSeries(id)));
function monthly21(v) { const o = []; for (let i = 21; i < v.length; i++) o.push(v[i] / v[i - 21] - 1); return o; }
let key = prev.key || []; const world = {};
jobs.push(run('key100', '한국은행 ECOS', async () => {
  const rows = await ecosRows('', 'KeyStatisticList', 200);
  key = rows.filter(r => r.DATA_VALUE).map(r => ({ c: r.CLASS_NAME, n: r.KEYSTAT_NAME, v: +r.DATA_VALUE, u: (r.UNIT_NAME || '').trim(), t: r.CYCLE }));
}, () => key.length > 0));
for (const [id, [name, unit]] of Object.entries(WB)) jobs.push(run(id, 'World Bank', async () => { world[id] = { name, unit, data: await wb(id) }; }, () => { if (!prev.world?.[id]) return false; world[id] = prev.world[id]; return true; }));
const topics = {};
for (const [t, q] of Object.entries(NEWS)) jobs.push(run('news:' + t, 'Google 뉴스', async () => { topics[t] = await news(q); }, () => false));
await Promise.all(jobs);
// 완료 순서와 무관하게 설정에 적은 순서로 정렬
const order = (o, keys) => { const c = { ...o }; for (const k in o) delete o[k]; for (const k of keys) if (c[k]) o[k] = c[k]; };
order(series, [...Object.keys(ECOS), ...Object.keys(YAHOO)]); order(world, Object.keys(WB)); order(topics, Object.keys(NEWS));

/* ---------- 파생: 스트레스 점수와 국면 ---------- */
let risk = prev.risk || null;
{
  const parts = [], add = (id, name, why, hist, x, show) => { if (hist?.length > 11 && Number.isFinite(x)) parts.push({ id, name, why, pct: +pctRank(hist, x).toFixed(3), show }); };
  const v = id => full[id]?.map(x => x[1]), pc = x => (x * 100).toFixed(1) + '%';
  if (full.vix) add('vix', 'VIX 변동성지수', '세계 투자자가 예상하는 주가 출렁임', v('vix'), v('vix').at(-1), v('vix').at(-1).toFixed(1));
  if (full.kospi) {
    const rv = rollingVol(v('kospi')), dd = drawdowns(v('kospi')).map(x => -x);
    add('kvol', '코스피 20일 변동성', '국내 주가의 실제 출렁임', rv, rv.at(-1), pc(rv.at(-1)));
    add('kdd', '코스피 고점 대비 하락', '최근 5년 고점에서 내려온 폭', dd, dd.at(-1), '-' + pc(dd.at(-1)));
  }
  if (full.usdkrw) { const w = v('usdkrw'), dev = w.slice(199).map((x, i) => x / (w.slice(i, i + 200).reduce((a, b) => a + b) / 200) - 1); add('fx', '원/달러 이탈', '200일 평균보다 원화가 약한 정도', dev, dev.at(-1), pc(dev.at(-1))); }
  if (full.oil) { const w = v('oil'), c = w.slice(63).map((x, i) => x / w[i] - 1); add('oil', '유가 3개월 변화', '수입물가와 생활비 압력', c, c.at(-1), pc(c.at(-1))); }
  const spread = (a, b) => { const m = new Map(series[b]?.hist); return (series[a]?.hist || []).filter(x => m.has(x[0])).map(x => x[1] - m.get(x[0])); };
  const cs = spread('corp', 'kr3y'), ts = spread('kr10y', 'kr3y').map(x => -x);
  if (cs.length) { const x = series.corp.last - series.kr3y.last; add('credit', '신용 스프레드(AA- − 국고 3년)', '기업이 돈 빌리기 어려운 정도', cs, x, x.toFixed(2) + '%p'); }
  if (ts.length) { const x = series.kr10y.last - series.kr3y.last; add('term', '장단기 금리차 축소', '10년−3년 차가 좁을수록 경기 둔화 신호', ts, -x, x.toFixed(2) + '%p'); }
  if (series.mortgage) add('mort', '주담대 금리', '가계 이자 부담', series.mortgage.hist.map(x => x[1]), series.mortgage.last, series.mortgage.last.toFixed(2) + '%');
  if (parts.length >= 4) {
    const score = riskScore(parts), log = (prev.risk?.log || []).filter(x => x[0] !== today);
    risk = { score, parts, log: [...log, [today, score]].slice(-400) };
  }
}
const chg = (id, n) => { const h = series[id]?.hist; return h?.length > n ? +(h.at(-1)[1] - h.at(-1 - n)[1]).toFixed(2) : null; };
const regime = { growth: chg('leading', 3), inflation: chg('cpi', 3), growthDate: series.leading?.date, cpiDate: series.cpi?.date };

const okCount = status.filter(s => s.ok).length;
console.log(`성공 ${okCount}/${status.length}, 스트레스 ${risk?.score}`);
if (!Object.keys(series).length) { console.error('쓸 수 있는 시계열이 없어 중단합니다.'); process.exit(1); }
const nonNews = status.filter(s => !s.id.startsWith('news:'));
await writeFile(new URL('market.json', DIR), JSON.stringify({ generatedAt: now.toISOString(), status: nonNews, risk, regime, series, key, world }));
await writeFile(new URL('news.json', DIR), JSON.stringify({ generatedAt: now.toISOString(), topics }));
