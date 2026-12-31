// 욕실 면적 적산 회귀 (2026-12-20, 정확도 작업 4단계)
// - 면적 미입력·모름·표준 면적(4.5㎡)에서는 현행 칸당 금액과 동일해야 한다
//   (폴백 동일성 — 기존 현장 금액이 조용히 바뀌면 안 됨)
// - 면적을 답하면 도기(칸당 고정)를 빼고 타일·노무·방수·철거·폐기물만
//   면적 곡선으로 조정된다. 단가 자체는 바꾸지 않았다.
// - 면적은 선택 입력이라 식별 완료 게이트에 들어가지 않는다.
// - 퍼널에 입력 여부·값 분포가 남고, 저장·백업·병합에서 소실되지 않는다.
import { computeEstimate } from '../src/lib/pricing.js';
import { bathroomAreaFactors, RATE_BOOK } from '../src/lib/engine/rate-book.js';
import { constructionQuestions, constructionPatch, applyConstructionPatch, resetConstructionAnswer } from '../src/lib/construction.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';
import { normalizeFunnelEvent, funnelCasePatch, funnelSnapshotEvent } from '../src/lib/identifyStage.js';
import { funnelAggregate, funnelCaseAggregate } from '../src/lib/metrics.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import { poolRowToCase } from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

const bath = (extra = {}, bathExtra = {}) => ({
  id: 'case-bath', trade: 'bathroom', sizeValue: '1', sizeUnit: '칸',
  notes: '욕실 1칸 올수리', rawInput: '욕실 1칸 올수리',
  bathroom: { method: 'full', methodAnswered: true, includeAnswered: true, extras: [], extrasAnswered: true, ...bathExtra },
  survey: { materialGrade: 'mid', materialGradeAnswered: true },
  ...extra,
});
const price = (c) => Math.round(computeEstimate(structuredClone(c)).clientPrice);
const itemMap = (c) => Object.fromEntries(computeEstimate(structuredClone(c)).items.map((i) => [i.id, i.amount]));

// 1. 폴백 동일성 — 면적 도입 전 금액 핀 (2026-12-20 수정 전 실측)
{
  const pins = [
    ['올수리 1칸', bath(), 389],
    ['올수리 2칸', bath({ sizeValue: '2', notes: '욕실 2칸 올수리' }), 778],
    ['덧방', bath({ tileRemain: true }, { method: 'overlay' }), 245],
    ['타일만', bath({}, { mode: 'tileOnly' }), 248],
    ['도기만+부분방수', bath({}, { mode: 'fixtureOnly', partialWaterproof: true }), 207],
    ['변기만', bath({}, { mode: 'singleFixture', fixture: 'toilet', fixtureCount: 1 }), 71],
    ['철거만', bath({ notes: '욕실 1칸 철거', rawInput: '욕실 1칸 철거' }, { method: '', methodAnswered: false, includeAnswered: false }), 117],
    ['프리미엄', bath({}, { premium: 'premium600' }), 807],
    ['UBR', bath({}, { method: 'ubr' }), 556],
    ['복합 도배+욕실', {
      id: 'case-comb', trade: 'combined', subScopes: ['wallpaper', 'bathroom'],
      sizeValue: '24', sizeUnit: '평', notes: '24평 도배 욕실 1칸 올수리',
      bathroom: { method: 'full', methodAnswered: true, includeAnswered: true },
      wallpaper: { baseTierAnswered: true },
    }, 475],
  ];
  for (const [label, c, expected] of pins) {
    ok(price(c) === expected, `폴백 동일성 ${label} ${expected}만 유지`);
  }
  // 모름·미답인데 옛 면적 값이 남아 있어도 금액은 현행과 같다
  ok(price(bath({}, { areaUnknown: true })) === 389, '면적 모름이면 현행 금액');
  ok(price(bath({}, { areaSqm: 9, areaAnswered: false })) === 389, '면적 미답(값만 잔존)이면 현행 금액');
  ok(price(bath({}, { areaSqm: '깨진값', areaAnswered: true })) === 389, '깨진 면적 값이면 현행 금액');
  // 표준 면적 입력 = 현행 금액 (곡선의 기준점)
  const std = RATE_BOOK.bathroom.area.standardSqm;
  ok(std === 4.5 && price(bath({}, { areaSqm: std, areaAnswered: true })) === 389,
    '표준 면적 4.5㎡ 입력 시 현행 금액과 일치');
  const f = bathroomAreaFactors(bath({}, { areaSqm: std, areaAnswered: true }));
  ok(f.tile === 1 && f.waterproof === 1 && f.demolition === 1 && f.waste === 1, '표준 면적에서 전 계수 1');
}

// 2. 면적 곡선 — 방향·고정 품목·상하한
{
  const small = price(bath({}, { areaSqm: 3.6, areaAnswered: true }));
  const mid = price(bath({}, { areaSqm: 4.5, areaAnswered: true }));
  const big = price(bath({}, { areaSqm: 6, areaAnswered: true }));
  ok(small === 344 && mid === 389 && big === 463, `면적 스윙 작음 ${small} < 보통 ${mid} < 큼 ${big}`);
  const itemsSmall = itemMap(bath({}, { areaSqm: 3.6, areaAnswered: true }));
  const itemsBig = itemMap(bath({}, { areaSqm: 6, areaAnswered: true }));
  ok(itemsSmall.fixture === 50 && itemsBig.fixture === 50, '도기는 면적과 무관하게 칸당 고정');
  ok(itemsBig.tile > itemsSmall.tile && itemsBig.labor > itemsSmall.labor
    && itemsBig.demolition > itemsSmall.demolition && itemsBig.waterproof > itemsSmall.waterproof,
    '타일·노무·철거·방수는 면적에 따라 움직임');
  // 오입력 상하한 — 비율이 잘려 금액이 폭발하지 않는다
  ok(bathroomAreaFactors(bath({}, { areaSqm: 999, areaAnswered: true })).ratio === 2.5, '면적 비율 상한 2.5');
  ok(bathroomAreaFactors(bath({}, { areaSqm: 0.5, areaAnswered: true })).ratio === 0.4, '면적 비율 하한 0.4');
  // 덧방·타일만·도기만(부분방수)·철거만도 같은 곡선을 탄다
  ok(price(bath({ tileRemain: true }, { method: 'overlay', areaSqm: 6, areaAnswered: true })) === 282, '덧방 큰 욕실 면적 반영');
  ok(price(bath({}, { mode: 'tileOnly', areaSqm: 3.6, areaAnswered: true })) === 212, '타일만 작은 욕실 면적 반영');
  ok(price(bath({}, { mode: 'fixtureOnly', partialWaterproof: true, areaSqm: 6, areaAnswered: true })) === 214,
    '도기만은 부분방수에만 면적 반영');
  ok(price(bath({}, { mode: 'fixtureOnly', areaSqm: 6, areaAnswered: true })) === price(bath({}, { mode: 'fixtureOnly' })),
    '도기만(부분방수 없음)은 면적이 금액을 바꾸지 않음');
  // 2칸이면 칸마다 같은 면적으로 본다
  ok(price(bath({ sizeValue: '2', notes: '욕실 2칸 올수리' }, { areaSqm: 6, areaAnswered: true })) > 778,
    '2칸 큰 욕실 면적 반영');
}

// 3. 복합 경로 — 하위 욕실 계산에 면적이 따라간다
{
  const comb = (bathExtra) => ({
    id: 'case-comb', trade: 'combined', subScopes: ['wallpaper', 'bathroom'],
    sizeValue: '24', sizeUnit: '평', notes: '24평 도배 욕실 1칸 올수리',
    bathroom: { method: 'full', methodAnswered: true, includeAnswered: true, extras: [], extrasAnswered: true, ...bathExtra },
  survey: { materialGrade: 'mid', materialGradeAnswered: true },
    wallpaper: { baseTierAnswered: true },
  });
  ok(price(comb({})) === 475 && price(comb({ areaSqm: 6, areaAnswered: true })) === 544,
    '복합 경로 면적 반영 (미입력 475 · 6㎡ 544)');
  ok(price(comb({ areaSqm: 4.5, areaAnswered: true })) === 475, '복합 표준 면적은 현행 동일');
}

// 4. 입력 패치 — 프리셋·가로×세로·모름·되돌리기·방식 변경 시 유지
{
  const c = bath();
  const preset = applyConstructionPatch(c, 'bathArea:6');
  ok(preset.bathroom.areaSqm === 6 && preset.bathroom.areaAnswered === true, '프리셋 면적 저장');
  const dims = applyConstructionPatch(c, 'bathAreaDims:1.8x2.5');
  ok(dims.bathroom.areaSqm === 4.5 && dims.bathroom.widthM === 1.8 && dims.bathroom.depthM === 2.5,
    '가로×세로 실측 → 면적 환산 저장');
  ok(price(dims) === 389, '가로 1.8×세로 2.5(4.5㎡)는 현행 금액');
  ok(Object.keys(constructionPatch(c, 'bathAreaDims:99x99')).length === 0, '범위 밖 가로×세로는 거부');
  ok(Object.keys(constructionPatch(c, 'bathArea:0')).length === 0, '0㎡ 면적은 거부');
  const unknown = applyConstructionPatch(preset, 'bathArea:unknown');
  ok(unknown.bathroom.areaUnknown === true && unknown.bathroom.areaSqm === 0 && price(unknown) === 389,
    '모름으로 돌리면 면적 값 삭제 + 현행 금액');
  const modeChanged = applyConstructionPatch(preset, 'bathMethod:overlay');
  ok(modeChanged.bathroom.areaSqm === 6 && modeChanged.bathroom.areaAnswered === true,
    '방식을 바꿔도 면적은 유지');
  const reset = resetConstructionAnswer(preset, 'bathroomArea');
  ok(reset.bathroom.areaSqm === 0 && reset.bathroom.areaAnswered === false && reset.bathroom.areaUnknown === false,
    '답한 것 바꾸기로 면적 초기화');
}

// 5. 질문 그룹·게이트 — 선택 입력이라 완료 판정·참고 개수를 막지 않는다
{
  const c = bath();
  const q = constructionQuestions(c, 'bathroom');
  const group = q.groups.find((g) => g.id === 'bathroomArea');
  ok(!!group && group.optional === true && group.answered === false, '욕실 면적 선택 질문 그룹 존재');
  ok(q.unansweredCount === 0, '면적 미답이어도 참고 개수에 세지 않음');
  ok(!identifyMissingAxes(c, { trade: 'bathroom' }).includes('욕실 면적'), '면적은 식별 완료 필수 축이 아님');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '면적 없이도 식별 완료 가능 (게이트 아님)');
  const answered = constructionQuestions(applyConstructionPatch(c, 'bathArea:6'), 'bathroom');
  ok(answered.answered.some((a) => a.id === 'bathroomArea' && a.label.includes('6㎡')), '답한 것 목록에 면적 표시');
  const fixtureQ = constructionQuestions(bath({}, { mode: 'fixtureOnly' }), 'bathroom');
  ok(!fixtureQ.groups.some((g) => g.id === 'bathroomArea'), '도기만 모드는 면적을 묻지 않음');
}

// 6. 퍼널 기록 — 입력 여부·값 분포 (기간 축 패턴 재사용)
{
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: 'case-bath', axis: 'bathroomArea', trade: 'bathroom',
    value: 'answered', answer: 'bathArea:6', areaSqm: 6, stage: 'survey', amountMan: 463,
  });
  ok(ev.areaSqm === 6 && ev.axis === 'bathroomArea', '퍼널 이벤트에 면적 값 보존');
  ok(normalizeFunnelEvent({ ...ev, areaSqm: 999 }).areaSqm === undefined, '범위 밖 면적 값은 퍼널에서 제외');
  let c = bath();
  c = { ...c, ...funnelCasePatch(c, ev) };
  ok(c.identifyFunnel.axes.bathroomArea.areaSqm === 6, '현장 미러에 면적 값 보존');
  const agg = funnelAggregate([
    { type: 'identify', id: 'a1', caseId: 'c1', axis: 'bathroomArea', value: 'answered', answer: 'bathArea:6', areaSqm: 6 },
    { type: 'identify', id: 'a2', caseId: 'c2', axis: 'bathroomArea', value: 'guessed', answer: 'bathArea:3.6', areaSqm: 3.6 },
    { type: 'identify', id: 'a3', caseId: 'c3', axis: 'bathroomArea', value: 'unknown', answer: 'bathArea:unknown' },
    { type: 'identify', id: 'a4', caseId: 'c4', axis: 'bathroomArea', value: 'skipped' },
  ]);
  ok(agg.bathroomArea.total === 4 && agg.bathroomArea.answerRate === 50
    && agg.bathroomArea.areaSqmN === 2 && agg.bathroomArea.areaSqmMedian === 4.8,
    '퍼널 집계: 입력률·면적 중앙값');
  const caseAgg = funnelCaseAggregate([c]);
  ok(caseAgg.bathroomArea.areaSqmMedian === 6, '미러 집계에서도 면적 값 분포');
  const snap = funnelSnapshotEvent({ c: bath(), trade: 'bathroom', identifyComplete: true, amountMan: 389 });
  ok(snap.axes.bathroomArea === 'skipped', '발송 스냅샷: 욕실 현장은 면적 무답을 기대 축으로 기록');
  const snapAnswered = funnelSnapshotEvent({ c, trade: 'bathroom', identifyComplete: true, amountMan: 463 });
  ok(snapAnswered.axes.bathroomArea === 'answered', '발송 스냅샷: 입력한 현장은 answered');
}

// 7. 저장·백업·병합 보존 (타축 파일 무수정 — 필드 구조로 보존)
{
  const c = { ...bath(), bathroom: { method: 'full', methodAnswered: true, includeAnswered: true, areaSqm: 6, areaAnswered: true, areaUnknown: false, widthM: 2, depthM: 3 } };
  const sanitized = sanitizeStoredCase(structuredClone(c));
  ok(sanitized.bathroom.areaSqm === 6 && sanitized.bathroom.areaAnswered === true
    && sanitized.bathroom.widthM === 2 && sanitized.bathroom.depthM === 3,
    '저장 정화에서 면적 필드 보존');
  ok(price(sanitized) === 463, '저장 정화 후에도 면적 반영 금액 유지');
  const backup = buildBackup({ cases: [structuredClone(c)], settings: {} });
  ok(backup.cases[0].bathroom.areaSqm === 6 && backupHasSecrets(backup) === false, '백업 파일에 면적 필드 보존');
  const mergedOnly = applyMerge([], [structuredClone(c)]);
  ok(mergedOnly[0].bathroom.areaSqm === 6, '병합: 한쪽에만 있는 현장 면적 보존');
  const other = { ...structuredClone(c), notes: '다른 메모', bathroom: { method: 'full', methodAnswered: true, includeAnswered: true } };
  const mergedConflict = applyMerge([structuredClone(c)], [other], { 'case-bath': 'current' });
  ok(mergedConflict[0].bathroom.areaSqm === 6 && price(mergedConflict[0]) === 463,
    '병합 충돌: 고른 쪽 면적 유지, 이중합산 없음');
}

// 8. replay 풀 — 면적 필드가 없어 1칸 가정 유지, 폴백으로 오차 불변
{
  const bathRows = POOL_ROWS.map(decodePoolRow).filter((r) => r.trade === 'bathroom');
  ok(bathRows.length === 47 && bathRows.every((r) => !('areaSqm' in r) && !('kans' in r)),
    '풀 욕실 행에 면적·칸수 구조화 필드 없음 (1칸 가정 유지)');
  const { caseObj, assumptions } = poolRowToCase(bathRows[0], 'structured');
  ok(assumptions.some((a) => a.includes('1칸 가정')) && bathroomAreaFactors(caseObj).known === false,
    'replay 케이스는 면적 미입력이라 계수 1 (오차 불변)');
}

console.log(`\naccuracy-bathroom-area-v514: ${n} checks passed`);
