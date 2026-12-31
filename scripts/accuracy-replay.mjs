// 엔진 replay 측정 하네스 CLI (2026-12-20, 정확도 작업 1단계: 측정 통일)
//
// 실행: node scripts/accuracy-replay.mjs           (표 출력)
//       node scripts/accuracy-replay.mjs --json    (JSON 출력)
//       npm run measure:replay
//
// 풀 케이스를 엔진(computeEstimate)에 넣어 점추정 오차·구간 커버리지·
// 과소율(3층 지표)을 공종별·범위확인 여부별·동결 여부별·클러스터
// fold별·지역별로 낸다. 측정 전용 — 가격·계수를 바꾸지 않고, 동결셋으로
// 튜닝하지 않는다. 엔진 계수가 이 풀에서 보정됐으므로 in-sample 측정이며
// 어떤 분할도 진짜 holdout이 아니다. 풀에 날짜 필드가 없어 시간 분할 불가.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { FROZEN_VALIDATION_IDS, FROZEN_VALIDATION_META } from '../src/lib/frozenValidation.js';
import { measureFrozen } from '../src/lib/frozenMeasure.js';
import {
  REPLAY_HARNESS_VERSION, replayPool, summarizeReplay, groupReplay,
  clusterFoldOf, regionGroupOf, frozenMetaDrift, CONSTRUCTION_TRADES, shadowSlices,
} from '../src/lib/replayMeasure.js';

const jsonMode = process.argv.includes('--json');

function slices(results) {
  const partial = results.filter((r) => r.group === '부분철거');
  const measurable = results.filter((r) => r.group !== '부분철거');
  const out = {
    '전체(부분철거 포함)': summarizeReplay(results),
    '전체(부분철거 제외)': summarizeReplay(measurable),
    '부분철거만(품목 미투입 주의)': summarizeReplay(partial),
    '철거 합산(부분 제외)': summarizeReplay(measurable.filter((r) => r.trade === 'demolition')),
    '시공 합산(도배·욕실·주방)': summarizeReplay(results.filter((r) => CONSTRUCTION_TRADES.includes(r.trade))),
    '시공 합산 원가기준': summarizeReplay(results.filter((r) => CONSTRUCTION_TRADES.includes(r.trade)), 'cost'),
    '시공 합산 손님가기준': summarizeReplay(results.filter((r) => CONSTRUCTION_TRADES.includes(r.trade)), 'client'),
    '범위확인': summarizeReplay(results.filter((r) => r.detail)),
    '범위확인(부분 제외)': summarizeReplay(measurable.filter((r) => r.detail)),
    '범위미기록': summarizeReplay(results.filter((r) => !r.detail)),
    '범위미기록(부분 제외)': summarizeReplay(measurable.filter((r) => !r.detail)),
    '범위미기록 전체철거(full) 손님가': summarizeReplay(results.filter((r) => !r.detail && r.trade === 'demolition' && r.scope === 'full'), 'client'),
    '동결 v1': summarizeReplay(results.filter((r) => r.frozen)),
    '동결 v1(부분 제외)': summarizeReplay(measurable.filter((r) => r.frozen)),
    '비동결(부분 제외)': summarizeReplay(measurable.filter((r) => !r.frozen)),
    '마진0 소계 행(원가기준)': summarizeReplay(results.filter((r) => r.margin0)),
    '손님가 행': summarizeReplay(results.filter((r) => !r.margin0)),
  };
  for (const [k, v] of groupReplay(results, (r) => r.group)) out[`공종 ${k}`] = summarizeReplay(v);
  for (let f = 0; f < 4; f += 1) {
    out[`클러스터 fold${f}(부분 제외)`] = summarizeReplay(measurable.filter((r) => clusterFoldOf(r) === f));
  }
  for (const [k, v] of groupReplay(measurable, regionGroupOf)) out[`지역 ${k}(부분 제외)`] = summarizeReplay(v);
  for (const [k, v] of groupReplay(measurable, (r) => (r.place === 'c' ? '상가' : r.place === 'r' ? '주거' : '장소미기록'))) {
    out[`장소 ${k}(부분 제외)`] = summarizeReplay(v);
  }
  return out;
}

const report = {
  harness: REPLAY_HARNESS_VERSION,
  note: 'in-sample 엔진 replay. 동결셋 튜닝 금지·비교 전용. 시간 분할 불가(풀에 날짜 필드 없음).',
  poolMeta: POOL_META,
  frozenDrift: frozenMetaDrift(POOL_ROWS, POOL_META, FROZEN_VALIDATION_META, FROZEN_VALIDATION_IDS),
  frozenCellMedianBaseline: (() => {
    const m = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
    return { definition: m.definition, trainN: m.trainN, measured: m.measured, byTrade: m.byTrade, excludedNonPyungN: m.excludedNonPyungN };
  })(),
  modes: {},
};
const sharedCache = new Map();
const resultsByMode = {};
for (const mode of ['structured', 'oracle', 'note']) {
  const { results, excluded, uniqueInputs } = replayPool(POOL_ROWS, { mode, frozenIds: FROZEN_VALIDATION_IDS, cache: sharedCache });
  resultsByMode[mode] = results;
  const excludedByReason = {};
  excluded.forEach((e) => { excludedByReason[e.reason] = (excludedByReason[e.reason] || 0) + 1; });
  report.modes[mode] = {
    measuredN: results.length,
    uniqueInputs,
    excludedN: excluded.length,
    excludedByReason,
    slices: slices(results),
  };
}

// 병기(섀도/참고) 지표 — 대표 정의는 바꾸지 않고 나란히만 낸다.
report.shadow = shadowSlices(POOL_ROWS, resultsByMode.structured, resultsByMode.note);

if (jsonMode) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const fmt = (s) => `n=${String(s.n).padStart(3)} MAPE ${String(s.mape ?? '-').padStart(6)}% bias평균 ${String(s.biasMean ?? '-').padStart(7)}% bias중앙 ${String(s.biasMedian ?? '-').padStart(7)}% ±30% ${String(s.hit30 ?? '-').padStart(5)}% 과소 ${String(s.underShare ?? '-').padStart(5)}% 과소30+ ${String(s.under30 ?? '-').padStart(5)}% wMAPE2 ${String(s.wmape2 ?? '-').padStart(6)}% 구간보통 ${String(s.coverageTypical ?? '-').padStart(5)}% 구간넓은 ${String(s.coverageWide ?? '-').padStart(5)}% (커버리지 n=${s.coverageN})`;
  console.log(`엔진 replay 하네스 ${report.harness} — ${report.note}`);
  console.log(`풀: 수집 ${POOL_META.collected}·임베딩 ${POOL_META.embedded}·범위확인 ${POOL_META.detail}·범위미기록 ${POOL_META.nodetail}`);
  const d = report.frozenDrift;
  console.log(`동결 v1 drift: 동결 시점 수집 ${d.poolAtFreeze.collected}→현재 ${d.poolNow.collected} (Δ${d.collectedDelta}), 임베딩 ${d.poolAtFreeze.embedded}→${d.poolNow.embedded} (Δ${d.embeddedDelta}), 범위확인 ${d.poolAtFreeze.detail}→${d.poolNow.detail} (Δ${d.detailDelta}), 자격 행 ${d.eligibleAtFreeze}→${d.eligibleNow} (마진0 ${d.eligibleMargin0Now}·손님가 ${d.eligibleCustomerNow}), 동결 ID 풀 존재 ${d.frozenIdsInPool}/${d.frozenRows}·자격 유지 ${d.frozenIdsEligibleNow}/${d.frozenRows}`);
  const b = report.frozenCellMedianBaseline;
  console.log(`동결 셀 중앙값 기준선(엔진 오차 아님): n=${b.measured.n} MAPE ${b.measured.mape}% bias ${b.measured.bias}% ±30% ${b.measured.hit30}% (학습 ${b.trainN}, 비평당 제외 ${b.excludedNonPyungN})`);
  for (const [mode, m] of Object.entries(report.modes)) {
    console.log(`\n=== mode=${mode} 측정 ${m.measuredN}건 (고유 입력 ${m.uniqueInputs}) 제외 ${m.excludedN}건 ${JSON.stringify(m.excludedByReason)}`);
    for (const [name, s] of Object.entries(m.slices)) console.log(`  ${name.padEnd(28)} ${fmt(s)}`);
  }
  console.log(`\n=== 병기 지표 (${report.shadow.note}) — 대표 편입·가격 반영은 Don 결정, 부분범위 라벨 제외는 사전등록 전 참고`);
  console.log(`  부분범위 라벨 행 ${report.shadow.partialScopeLabel.flaggedN}건`);
  for (const [name, s] of Object.entries(report.shadow.slices)) {
    console.log(`  [${s.note}] ${name.padEnd(34)} ${fmt(s)}`);
  }
}
