// 라운드36 회귀 — 며칠형 구간 커버리지 개선 (며칠형만 축소 δ 교체).
// 근거: 전체철거 102건 식별 완료 가정, 며칠형 넓은 커버리지 in-sample 72.4%·
// 교차적합 69.8%로 명목 80 아래. 기간별 원시 δ(보통 0.045/넓은 0.103)를 전역
// (0.017/0.031) 쪽으로 n/(n+15) 축소한 0.036/0.079를 며칠형에만 적용한다.
// 하루·이틀형 전역 δ(0.028/0.038)와 점추정 가격·중앙값은 무변경이어야 한다.
// 측정 상세는 interval.js 상단 주석과 ROUNDS.md 라운드36 기록 참조.
import { estimateInterval, CONFORMAL_DELTA, CONFORMAL_DELTA_MULTIDAY } from '../src/lib/engine/interval.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };

ok('전역 δ 유지', CONFORMAL_DELTA.typical === 0.028 && CONFORMAL_DELTA.wide === 0.038, JSON.stringify(CONFORMAL_DELTA));
ok('며칠형 축소 δ', CONFORMAL_DELTA_MULTIDAY.typical === 0.036 && CONFORMAL_DELTA_MULTIDAY.wide === 0.079, JSON.stringify(CONFORMAL_DELTA_MULTIDAY));
ok('며칠형 δ가 전역보다 큼(격차 해소 방향)',
  CONFORMAL_DELTA_MULTIDAY.typical > CONFORMAL_DELTA.typical && CONFORMAL_DELTA_MULTIDAY.wide > CONFORMAL_DELTA.wide);
ok('며칠형 δ가 원시 δ보다 작음(축소 적용, 과커버 방지)',
  CONFORMAL_DELTA_MULTIDAY.typical < 0.045 && CONFORMAL_DELTA_MULTIDAY.wide < 0.103);

const base = {
  trade: 'demolition', kind: 'full', pyung: 30, durationKnown: true,
  scopeConfirmed: true, breakingKnown: true, placeKnown: true, floorKnown: true,
  subsidyNeeded: true, price: 300, wasteKnown: true, wasteExcluded: false,
  subsidyKnown: true, subsidyBasis: 'gross',
};
// 견적 300만·전부 답 고정값 — 하루/이틀은 라운드34 값 그대로, 며칠만 넓어진다.
const PIN = {
  oneDay: [224, 360, 164, 452, 310],
  twoDay: [219, 375, 168, 415, 305],
  multiDay: [246, 373, 213, 455, 310],
};
for (const [dur, [tL, tH, wL, wH, med]] of Object.entries(PIN)) {
  const iv = estimateInterval({ ...base, durationKind: dur });
  ok(`${dur} 구간 고정`, iv.typicalLow === tL && iv.typicalHigh === tH && iv.wideLow === wL && iv.wideHigh === wH,
    `${iv.typicalLow}/${iv.typicalHigh}/${iv.wideLow}/${iv.wideHigh}`);
  ok(`${dur} 중앙값 무변경(점추정 불변)`, iv.median === med, String(iv.median));
  ok(`${dur} 구간 순서`, iv.wideLow <= iv.typicalLow && iv.typicalLow <= iv.median
    && iv.median <= iv.typicalHigh && iv.typicalHigh <= iv.wideHigh);
}

// 며칠형 넓은 폭배율이 하루·이틀보다 여전히 좁다 (과커버 아님)
const ratio = (dur) => { const iv = estimateInterval({ ...base, durationKind: dur }); return iv.wideHigh / iv.wideLow; };
ok('며칠형 넓은 폭배율 < 하루·이틀', ratio('multiDay') < ratio('oneDay') && ratio('multiDay') < ratio('twoDay'),
  `${ratio('multiDay').toFixed(2)}/${ratio('oneDay').toFixed(2)}/${ratio('twoDay').toFixed(2)}`);

// 폐기물 별도 식별 며칠형은 측정 표본 밖이라 전역 δ 유지 (조건부 분위수 구간 고정)
const we = estimateInterval({ ...base, durationKind: 'multiDay', wasteExcluded: true, subsidyBasis: 'net' });
ok('폐기물 별도 며칠형 구간 고정', we.typicalLow === 224 && we.typicalHigh === 381 && we.wideLow === 207 && we.wideHigh === 447,
  `${we.typicalLow}/${we.typicalHigh}/${we.wideLow}/${we.wideHigh}`);

// 타 공종은 conformal 대상 아님 — 기존 값 유지
const bath = estimateInterval({ trade: 'bathroom', price: 300 });
ok('욕실 구간 무변경', bath.typicalLow === 210 && bath.typicalHigh === 470 && bath.wideLow === 140 && bath.wideHigh === 650,
  `${bath.typicalLow}/${bath.typicalHigh}/${bath.wideLow}/${bath.wideHigh}`);

// 기간 미답 전체철거(평수 버킷)도 conformal 대상 아님 — 순서만 확인
const noDur = estimateInterval({ ...base, durationKind: undefined, durationKnown: false });
ok('기간 미답 구간 순서', noDur.wideLow <= noDur.typicalLow && noDur.typicalHigh <= noDur.wideHigh);

// 문구: 숫자 약속 없음, 며칠형 상태 문구는 넓게 본 이유만 말한다
const multi = estimateInterval({ ...base, durationKind: 'multiDay' });
ok('며칠형 문구', multi.notes.some((n) => n.includes('금액 편차가 커서 범위를 넓게 봤어요')), JSON.stringify(multi.notes));
ok('숫자 약속 문구 없음', ![...multi.notes, multi.confidence.reason].some((n) => /열 곳|여덟|다섯 곳/.test(n)));

if (errors.length) {
  console.error(`round36-v355 FAIL ${errors.length}/${count}`);
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log(`round36-v355 OK ${count} checks`);
