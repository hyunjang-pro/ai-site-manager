// 엔진 replay 측정 하네스 v1 회귀 (2026-12-20, 정확도 작업 1단계: 측정 통일)
// - 동결셋 v1 정의(ID 43건) 고정, 메타는 동결 시점 스냅샷임을 고정
// - replay 수치 핀은 비교 전용이다. 수치가 바뀌면 왜 바뀌었는지(엔진 변경·
//   풀 변경·측정 정의 변경) 보고서에 분리해 적고 핀을 갱신한다. 동결셋으로
//   튜닝해 핀을 맞추는 것은 금지다.
// - in-sample 측정이다. 어떤 분할도 진짜 holdout이 아니다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { FROZEN_VALIDATION_IDS, FROZEN_VALIDATION_META } from '../src/lib/frozenValidation.js';
import { measureFrozen, decodePoolRow } from '../src/lib/frozenMeasure.js';
import {
  REPLAY_HARNESS_VERSION, replayPool, summarizeReplay, poolRowToCase,
  clusterFoldOf, clusterKeyOf, frozenMetaDrift, CONSTRUCTION_TRADES,
} from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

// 동결셋 v1 정의 고정: ID 목록 체크섬이 바뀌면 새 버전이어야 한다
{
  let h = 2166136261;
  for (const ch of FROZEN_VALIDATION_IDS.join(',')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  ok(FROZEN_VALIDATION_META.version === 'v1' && FROZEN_VALIDATION_IDS.length === 43 && Math.abs(h) === 222765409,
    '동결셋 v1 ID 43건 고정(체크섬)');
  ok(FROZEN_VALIDATION_META.poolAtFreeze.collected === 638 && FROZEN_VALIDATION_META.pool === undefined,
    '동결 메타는 동결 시점 스냅샷(poolAtFreeze), 현재 풀 아님');
  const drift = frozenMetaDrift(POOL_ROWS, POOL_META, FROZEN_VALIDATION_META, FROZEN_VALIDATION_IDS);
  ok(drift.collectedDelta === 335 && drift.embeddedDelta === 275 && drift.detailDelta === 297,
    `풀 drift 수치화 수집 Δ${drift.collectedDelta}·임베딩 Δ${drift.embeddedDelta}·범위확인 Δ${drift.detailDelta}`);
  ok(drift.eligibleAtFreeze === 199 && drift.eligibleNow === 458
    && drift.eligibleMargin0Now === 66 && drift.eligibleCustomerNow === 392,
    `자격 행 199→${drift.eligibleNow}(마진0 ${drift.eligibleMargin0Now}·손님가 ${drift.eligibleCustomerNow})`);
  ok(drift.frozenIdsInPool === 43 && drift.frozenIdsEligibleNow === 43, '동결 ID 43건 전부 풀 존재·자격 유지');
}

// 셀 중앙값 기준선은 엔진 오차와 분리된 시계열로 유지
{
  const m = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
  ok(m.measured.n === 33 && m.measured.mape === 55.2, '셀 중앙값 기준선 n=33 MAPE 55.2 (extra234·235 임베딩으로 학습 셀 중앙값 이동 54.7→55.2)(엔진 오차 아님)');
}

// 변환 규칙: 금액 역추론 라벨(-2)은 입력에 넣지 않고, 가정은 행에 남는다
{
  const rows = POOL_ROWS.map(decodePoolRow);
  const lowPrice = rows.find((r) => r.waste === -2);
  const { caseObj, assumptions } = poolRowToCase(lowPrice, 'structured');
  ok(caseObj.survey.wasteExcluded !== true && assumptions.some((a) => a.includes('-2')),
    '폐기물 추정별도(-2) 미투입·가정 기록(누출 차단)');
  const bath = rows.find((r) => r.trade === 'bathroom');
  ok(poolRowToCase(bath, 'structured').assumptions.some((a) => a.includes('1칸 가정')), '욕실 1칸 가정 기록');
  const kitchen = rows.find((r) => r.trade === 'kitchen');
  ok(poolRowToCase(kitchen, 'structured').assumptions.some((a) => a.includes('3.2m 가정')), '주방 3.2m 가정 기록');
  const nodetailRestore = rows.find((r) => !r.detail && r.scope === 'restore');
  ok(poolRowToCase(nodetailRestore, 'structured').caseObj.demolition.scopeConfirmed === false
    && poolRowToCase(nodetailRestore, 'oracle').caseObj.demolition.scopeConfirmed === true,
    '범위확인 행만 confirmed, oracle 모드에서만 전건 confirmed');
}

// 클러스터 분할: 같은 현장은 같은 fold
{
  const rows = POOL_ROWS.map(decodePoolRow).filter((r) => r.cluster);
  const byCluster = new Map();
  let split = 0;
  for (const r of rows) {
    const f = clusterFoldOf(r);
    if (byCluster.has(clusterKeyOf(r)) && byCluster.get(clusterKeyOf(r)) !== f) split += 1;
    byCluster.set(clusterKeyOf(r), f);
  }
  ok(split === 0 && byCluster.size >= 30, `클러스터 ${byCluster.size}개 fold 분리 없음`);
}

// structured replay 대표 수치 핀 (2026-12-24, 풀 973/712 기준, extra234·235 임베딩)
{
  ok(REPLAY_HARNESS_VERSION === 'replay-v1', '하네스 버전 replay-v1');
  const { results, excluded } = replayPool(POOL_ROWS, { mode: 'structured', frozenIds: FROZEN_VALIDATION_IDS });
  ok(results.length === 602 && excluded.length === 110, `측정 ${results.length}건·제외 ${excluded.length}건(규모변수부재·평수없음·구성미기록)`);
  const measurable = results.filter((r) => r.group !== '부분철거');
  const all = summarizeReplay(measurable);
  ok(all.n === 408 && all.mape === 44.3 && all.biasMedian === -22.1 && all.hit30 === 40.9
    && all.under30 === 41.7 && all.coverageTypical === 46.3 && all.coverageWide === 67,
    `부분 제외 전체 n=${all.n} MAPE ${all.mape} bias중앙 ${all.biasMedian} ±30% ${all.hit30} 과소30+ ${all.under30} 구간 ${all.coverageTypical}/${all.coverageWide}`);
  const partial = summarizeReplay(results.filter((r) => r.group === '부분철거'));
  ok(partial.n === 194 && partial.mape === 226.9 && partial.biasMedian === 79.6,
    `부분철거 품목 미투입 MAPE ${partial.mape} bias중앙 ${partial.biasMedian}(엔진 오차로 읽지 않음)`);
  const full = summarizeReplay(results.filter((r) => r.group === '전체철거'));
  ok(full.n === 142 && full.mape === 40.8 && full.under30 === 28.9, `전체철거 n=${full.n} MAPE ${full.mape} 과소30+ ${full.under30}`);
  const restore = summarizeReplay(results.filter((r) => r.group === '원복'));
  ok(restore.n === 76 && restore.mape === 37.3 && restore.biasMedian === -16.1, `원복 n=${restore.n} MAPE ${restore.mape} bias중앙 ${restore.biasMedian}`);
  const cons = results.filter((r) => CONSTRUCTION_TRADES.includes(r.trade));
  const consCost = summarizeReplay(cons, 'cost');
  ok(consCost.n === 183 && consCost.mape === 54.5 && consCost.biasMedian === -46.4,
    `시공 원가기준 n=${consCost.n} MAPE ${consCost.mape} bias중앙 ${consCost.biasMedian}(33.4와 표본·입력 정의 다름)`);
  const frozenSlice = summarizeReplay(measurable.filter((r) => r.frozen));
  ok(frozenSlice.n === 26 && frozenSlice.mape === 30.1, `동결 v1 부분 제외 n=${frozenSlice.n} MAPE ${frozenSlice.mape}(비교 전용)`);
  const nodetailFull = summarizeReplay(results.filter((r) => !r.detail && r.trade === 'demolition' && r.scope === 'full'), 'client');
  ok(nodetailFull.n === 80 && nodetailFull.mape === 36.3,
    `범위미기록 전체철거 full n=${nodetailFull.n} MAPE ${nodetailFull.mape}(기간 미답, 30.8과 정의 다름)`);
  // 결정성: 같은 입력 서명은 같은 예측
  const again = replayPool(POOL_ROWS.slice(0, 60), { mode: 'structured', frozenIds: FROZEN_VALIDATION_IDS });
  const byId = new Map(results.map((r) => [r.id, r.predClient]));
  ok(again.results.length > 0 && again.results.every((r) => byId.get(r.id) === r.predClient),
    'replay 결정적 재현');
  // 마진0 행은 원가 기준, 구간 커버리지에서 제외
  const m0 = summarizeReplay(results.filter((r) => r.margin0));
  ok(m0.n === 75 && m0.coverageN === 0 && m0.coverageTypical === null, '마진0 행 원가기준·커버리지 제외');
}

console.log(`accuracy-replay-v511: ${n} checks passed`);
