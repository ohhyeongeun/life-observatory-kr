import { REF } from './ref.js';
const W = REF.wealth;
// 공표된 분위 앵커. 0원과 -5,000만원 지점은 공표값이 없어 편집자가 둔 가정입니다.
const A = [[-20000, 0], [-5000, 0.005], [0, 0.04], [W.median, 0.5], [30000, W.under3], [100000, 1 - W.over10], [W.top10, 0.9]];
// 상위 10%는 평균(점유율 47% × 전체 평균 × 10)을 재현하는 파레토 꼬리
export const topMean = W.mean * W.top10Share * 10;
export const alpha = topMean / (topMean - W.top10);
/** 가구 순자산(만원) → 아래에 있는 가구 비율 0~1 */
export const wealthCdf = x => {
  if (x >= W.top10) return 1 - 0.1 * (W.top10 / x) ** alpha;
  if (x <= A[0][0]) return 0;
  const i = A.findIndex(p => x < p[0]), [x0, p0] = A[i - 1], [x1, p1] = A[i];
  return p0 + (p1 - p0) * (x - x0) / (x1 - x0);
};
export const wealthAt = p => {
  if (p >= 0.9) return W.top10 * (0.1 / (1 - p)) ** (1 / alpha);
  const i = Math.max(1, A.findIndex(a => p < a[1])), [x0, p0] = A[i - 1], [x1, p1] = A[i];
  return x0 + (x1 - x0) * (p - p0) / (p1 - p0);
};
/** 확률 예측의 브라이어 점수: 0이 완벽, 0.25는 동전던지기 */
export const brier = f => { const d = f.filter(x => x.outcome === 0 || x.outcome === 1); return d.length ? d.reduce((a, x) => a + (x.p / 100 - x.outcome) ** 2, 0) / d.length : null; };
