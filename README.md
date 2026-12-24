# 삶의 관측소

한국에 사는 개인이 매일 볼 만한 거시경제, 금융 일정, 자산, 시간, 건강, 관계, 사회 변화를 한곳에 모은 정적 웹사이트입니다.

**사이트: https://ohhyeongeun.github.io/life-observatory-kr/**

투자, 세무, 보험, 의료 자문이 아닌 교육과 자기 점검용 도구입니다.

## 화면

| 화면 | 내용 |
|---|---|
| 오늘 | 시간, 지출·저축, 투자, 집·대출 네 가지 결정과 오늘 할 일, 시장, 이례적인 변동과 내 자산에 준 영향, 날씨, 일정, 뉴스 |
| 거시·리스크 | 시장 스트레스 점수, 경기 국면, 28개 시계열, 상관관계, 낙폭, 한국은행 100대 지표 |
| 일정 | 금통위, FOMC, 세금, 옵션 만기, 내 일정. `.ics` 내보내기 |
| 내 자산 | 순자산, 미래 소득과 연금의 현재가치, 비재화 자산, 충격 시나리오, 위험 기여도, 평생 시뮬레이션, 무엇을 바꾸면 가장 달라지는지, 변화 기록, 매수·임차 비교 |
| 내 위치 | 순자산 분위(먼저 예상하고 확인), 자기 평가와 계산 점수의 차이, 확신 시험, 예측 일지 |
| 시간·계리 | 생존 곡선, 기간별 사망확률, 남은 자유시간과 그 현재가치, 인생 대차대조표(적립률), 보장 공백, 순보험료, 연금 가치 |
| 건강·관계 | 여섯 영역 점수, 건강 습관이 돌려주는 시간, 비용 대비 효과 순 실천 목록, 연락 주기 |
| 사회·지구촌 | 분야별 뉴스와 자주 나온 말, 세계은행 지표, 기여 계산 |
| 나의 위키 | `[[링크]]`와 역링크를 지원하는 개인 문서 |

## 개인정보

입력한 내용은 브라우저의 `localStorage`에만 저장되고 서버로 전송되지 않습니다. 화면이 직접 연락하는 외부 서비스는 날씨(Open-Meteo)뿐이며, 고른 도시의 좌표만 보냅니다. 콘텐츠 보안 정책(CSP)이 다른 곳으로의 연결을 막습니다. 내보낸 파일은 암호화되지 않으니 공개 저장소에 올리지 마세요.

## 실행

외부 패키지가 없습니다. Node 20 이상이면 됩니다.

```
npm test
npm run update
npm start
```

`http://localhost:8123`을 여세요.

## 자동 갱신과 배포

GitHub Actions가 매일 오전 7시 10분과 오후 5시 10분(한국시간) 무렵 자료를 모아 배포합니다. 일부 출처가 실패하면 이전 값을 유지하고 화면에 표시합니다.

한국은행 ECOS는 기본으로 공개 `sample` 키를 씁니다. 요청이 많아 불안정하면 [ECOS](https://ecos.bok.or.kr/)에서 무료 인증키를 받아 저장소 Secrets에 `ECOS_API_KEY`로 넣으세요.

포크할 때는 Settings → Pages에서 Source를 GitHub Actions로 바꾸고 Actions를 켜면 됩니다.

## 계산 방법

- **사망률**: 2025년 생명표의 공표 요약값(40·60·65·80세 기대여명과 생존확률)에 20·40·65·80·100세를 매듭으로 하는 구간 지수 사망력을 맞췄습니다. 기대여명 오차는 0.03년 이내이고, 40세부터의 생존확률 오차는 1%p 이내입니다. 연령별 원표를 옮긴 것이 아니며, 20세 근처의 값에는 편집 가정이 들어 있습니다. `scripts/fit-mortality.mjs`로 재현할 수 있습니다.
- **인생 대차대조표**: 순자산, 은퇴까지 소득의 현재가치, 국민연금의 현재가치를 자산으로, 남은 생애 생활비의 현재가치를 부채로 둡니다. 해마다 생존확률을 곱하고 실질 2%로 할인합니다. 적립률은 자산 ÷ 부채이고, 부족하면 은퇴 전까지 매달 더 모아야 할 돈을 생존 가중 연금 계수로 나눠 구합니다. `site/js/lib/ledger.js`
- **시간 자본**: 유병 기간이 생애 끝에 몰린다고 보고, 생존 연수의 기대값이 건강 기대여명과 같아지는 나이까지의 자유시간을 생존확률로 가중하고 할인합니다. 한 시간의 값은 통근까지 넣은 실질 시급입니다.
- **건강 습관의 시간 수익률**: 신체활동이 부족한 사람의 사망 위험이 20~30% 높다는 WHO 정리를 사망력 0.8배로 넣어 늘어나는 기대여명을 구하고, 남은 생애 동안 주 2.5시간을 들인다고 보고 나눕니다. 금연은 Jha 등(NEJM 2013)의 나이별 회복 연수를 씁니다. 관찰연구의 연관성이라 인과 효과는 더 작을 수 있습니다.
- **순보험료**: 정기보험 일시납 순보험료를 생존 연금으로 나눈 값입니다. 사업비와 가입 심사 효과는 없습니다.
- **순자산 분위**: 가계금융복지조사의 중앙값, 3억·10억원 구간 비율, 상위 10% 문턱을 직선으로 잇고 상위 10%는 점유율을 재현하는 파레토 분포로 둡니다. 순자산 0원 이하 지점은 가정입니다.
- **시장 스트레스**: 여덟 항목이 최근 5년 가운데 차지하는 백분위의 단순 평균입니다. 예측력이 검증된 지표가 아닙니다.
- **평생 시뮬레이션**: 실질 로그정규 수익률 2,000경로와 사망 시점을 함께 추첨합니다.
- **이례적인 변동**: 마지막 하루의 변화를 직전 60거래일 변화의 표준편차로 나눕니다. 2배 이상이면 이례적으로 봅니다.
- **무엇을 바꾸면**: 조건을 하나씩만 바꾸고 같은 난수로 다시 시뮬레이션해 차이를 봅니다. `site/js/lib/insight.js`
- **위험 기여도**: 자산 수익률과 전체 수익률의 공분산에 비중을 곱해 전체 분산으로 나눕니다. 합은 100%입니다.
- **영역 점수와 실천 순위**: 편집자가 정한 기준입니다. 근거와 식은 `site/js/lib/life.js`에 있습니다.

## 해마다 고칠 곳

- `site/js/lib/ref.js`: 가계금융복지조사, 생활시간조사, 사회조사 값
- `site/js/lib/events.js`: 금통위와 FOMC 날짜(현재 2027년까지)
- `site/js/lib/actuarial.js`의 `ANCHORS`: 새 생명표. 고친 뒤 `npm run fit` 결과를 `PARAMS`에 옮깁니다.

## 자료 출처

한국은행 ECOS, 국가데이터처, World Bank Open Data(CC BY 4.0), Open-Meteo(CC BY 4.0), Yahoo Finance, Google 뉴스 RSS. 뉴스는 제목과 링크만 표시합니다. MIT 라이선스는 코드에만 적용되고 자료의 권리는 각 제공처에 있습니다. Yahoo Finance와 Google 뉴스는 비공식 또는 개인용 경로이므로 상업적으로 쓰려면 정식 계약 자료로 바꾸세요.

## 기여

자세한 방법은 [CONTRIBUTING.md](CONTRIBUTING.md), 보안 문제 제보는 [SECURITY.md](SECURITY.md)를 보세요.

계산식이나 기준값을 바꾸는 제안에는 출처와 테스트를 함께 넣어 주세요. 개인 자산 화면을 이슈에 올릴 때는 숫자를 가려 주세요.

## English summary

**Life Observatory (삶의 관측소)** is a dependency-free static dashboard for people living in Korea. It brings together daily macro and market risk indicators (Bank of Korea ECOS, World Bank, Yahoo Finance), a calendar of monetary-policy and tax dates, a household balance sheet including real estate, deposits and non-monetary capital, and actuarial tools built on the 2025 Korean life table: survival curves, term-insurance net premiums, life-annuity values, a lifetime balance sheet with a funded ratio, the present value of healthy free time, and the life-expectancy return of health habits. A self-position view compares you with national wealth and time-use statistics and trains calibration with a prediction log; a wiki view keeps linked personal notes.

Personal inputs stay in the browser's `localStorage`; the only third-party request made by the page is a weather lookup for the city you pick. Data is refreshed twice a day by GitHub Actions and deployed to GitHub Pages. Run `npm test` (Node 20+) and `npm start`. This is an educational tool, not investment, tax, insurance or medical advice. Code is MIT-licensed; data belongs to its providers.
