// 품수·차량 식별 축 신설 회귀 (2026-12-23, 정확도 착수 3탄)
// 철거 품수(인원×일수)·폐기물 차량 대수·성상을 답사 단계 축으로 신설한다.
// - 게이트는 기간 축 전례: 가견적 비차단, 최종만 차단. 무답·모름은 미완료,
//   추측 답은 완료 인정 + 퍼널 guessed 기록.
// - 가격 계수·가격 반영 무변경: 답해도 금액은 그대로다(기록·표시까지만).
//   답이 지금 금액 가정과 다르면 그 차이(섀도)를 원가 줄 기준으로 고정한다.
// - 퍼널 기록·현장 미러·백업·병합 합집합에서 소실되지 않는다.
// 통합 주의: 기존에 식별완료로 단정하던 철거 픽스처는 품수·차량·성상
// 답이 없으면 이제 미완료다(아래 base가 그 예다). 완료 단정 픽스처는
// 세 축 답을 넣거나 미완료 기대값으로 바꿔야 한다.
import { readFileSync } from 'node:fs';
import { computeEstimate } from '../src/lib/pricing.js';
import {
  constructionPatch, applyConstructionPatch, resetConstructionAnswer,
  demolitionLaborKnown, wasteVehiclesKnown, wasteCharacterKnown, demolitionIdentifyShadow,
} from '../src/lib/construction.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';
import { normalizeFunnelEvent, funnelCasePatch, funnelSnapshotEvent, funnelValue } from '../src/lib/identifyStage.js';
import { funnelAggregate, funnelCaseAggregate } from '../src/lib/metrics.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { docGate, buildQuote, quoteText } from '../src/lib/docs.js';
import { makeGateBypass } from '../src/lib/gateBypass.js';
import { DEFAULT_RATES } from '../src/lib/rates.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const price = (c) => Math.round(computeEstimate(structuredClone(c)).clientPrice);

// 기존 축은 전부 답 완료, 품수·차량·성상만 없는 주거 전체철거 30평
const base = (extra = {}) => ({
  id: 'case-demo', trade: 'demolition', sizeValue: '30', sizeUnit: '평',
  notes: '30평 아파트 전체 철거', rawInput: '30평 아파트 전체 철거',
  place: 'residential', placeAnswer: 'residential', calibrationVersion: 3,
  demolition: { scopeKind: 'strip', scopeConfirmed: true, durationKind: 'multiDay' },
  survey: { wasteIncluded: true, wasteExcluded: false },
  lifting: { floor: 1, elevator: 'no' },
  ...extra,
});
const answeredAll = () => {
  let c = applyConstructionPatch(base(), 'demoLabor:3x2');
  c = applyConstructionPatch(c, 'wasteVehicles:4');
  c = applyConstructionPatch(c, 'wasteCharacter:heavy');
  // 착수 4탄 벽·마감 축도 답해야 완료다 (v567) — 완료 픽스처 통합 영향.
  c = applyConstructionPatch(c, 'demoWall:partition');
  c = applyConstructionPatch(c, 'demoFinish:wallpaper');
  return c;
};

// 1. 게이트 — 무답·모름 미완료, 답하면 완료, 원문·기존 입력은 답 인정
{
  const missing = identifyMissingAxes(base());
  ok(missing.includes('철거 품수') && missing.includes('폐기물 차량') && missing.includes('폐기물 성상'),
    '무답이면 최종 게이트에 품수·차량·성상 (기존 완료 단정 픽스처 영향)');
  let c = applyConstructionPatch(base(), 'demoLabor:unknown');
  c = applyConstructionPatch(c, 'wasteVehicles:unknown');
  c = applyConstructionPatch(c, 'wasteCharacter:unknown');
  const unknownMissing = identifyMissingAxes(c);
  ok(unknownMissing.includes('철거 품수') && unknownMissing.includes('폐기물 차량')
    && unknownMissing.includes('폐기물 성상'), "'모름'은 완료로 인정하지 않는다 (기간 축 전례)");
  ok(computeEstimate(structuredClone(answeredAll())).identifyComplete === true, '세 축 답하면 식별 완료');
  // 원문 인정
  ok(demolitionLaborKnown(base({ notes: '30평 철거 3명이 이틀 걸려요' })).manDays === 6, '원문 "3명이 이틀" 답 인정');
  ok(demolitionLaborKnown(base({ notes: '인부 4명 3일 철거' })).manDays === 12, '원문 "4명 3일" 답 인정');
  ok(demolitionLaborKnown(base({ notes: '이틀에 3명 투입' })).manDays === 6, '원문 "이틀에 3명" 답 인정');
  ok(demolitionLaborKnown(base({ notes: '연인원 12명 철거' })).manDays === 12, '원문 연인원 답 인정');
  ok(wasteVehiclesKnown(base({ notes: '폐기물 차 2대 나올듯' })) === 2, '원문 "차 2대" 답 인정');
  ok(wasteVehiclesKnown(base({ notes: '폐기물 두 차는 나올듯' })) === 2, '원문 "두 차" 답 인정');
  ok(wasteCharacterKnown(base({ notes: '벽돌이 많아요' })) === 'heavy', '원문 벽돌 많음 답 인정');
  ok(wasteCharacterKnown(base({ notes: '목재·석고가 많아요' })) === 'light', '원문 목재·석고 많음 답 인정');
  // 기존 입력 인정 — 차량 대수 칸·중량 토글은 이미 금액에 닿는 입력이다
  ok(wasteVehiclesKnown(base({ waste: { trucks: 3 } })) === 3, '기존 차량 대수 칸 답 인정');
  ok(wasteCharacterKnown(base({ waste: { heavy: true } })) === 'heavy', '기존 중량 토글 답 인정');
  // 폐기물을 손님이 치우면 차량·성상은 묻지 않는다 (품수는 남는다)
  const excluded = base({ survey: { wasteIncluded: false, wasteExcluded: true } });
  const exMissing = identifyMissingAxes(excluded);
  ok(exMissing.includes('철거 품수') && !exMissing.includes('폐기물 차량')
    && !exMissing.includes('폐기물 성상'), '폐기물 별도면 차량·성상 축 제외');
  // 부분철거는 기간 축과 같은 구조로 제외
  const partialMissing = identifyMissingAxes(base(), { partialDemolition: true });
  ok(!partialMissing.includes('철거 품수') && !partialMissing.includes('폐기물 차량'),
    '부분철거는 품수·차량 축 제외 (기간 축 전례)');
}

// 2. 가견적 비차단·최종만 차단 + 우회 출구
{
  const c = base();
  const calc = computeEstimate(structuredClone(c));
  ok(calc.identifyComplete === false && calc.clientPrice > 0
    && calc.estimateStage?.key === 'tentative', '미답이어도 확인 전 가견적 금액은 나간다');
  ok(docGate(c, calc, 'quote', quoteText(buildQuote(c, calc), calc)).ok === true, '가견적 발송은 막지 않는다');
  const fin = { ...c, finalQuote: true };
  ok(docGate(fin, calc, 'quote', quoteText(buildQuote(fin, calc), calc)).ok === false, '최종 발송만 차단');
  const bypass = { ...fin, gateBypass: makeGateBypass(fin, calc, '손님이 급해 품수 확인 전 발송') };
  ok(docGate(bypass, calc, 'quote', quoteText(buildQuote(bypass, calc), calc)).ok === true,
    '사유 우회 기록으로 최종 열림 (소프트 게이트)');
}

// 3. 금액 불변 핀 + 섀도 수치 (가격 반영 아님, 원가 줄 기준)
{
  ok(price(base()) === 267, '금액 핀 주거 전체철거 30평 267만');
  ok(price(answeredAll()) === 267, '품수 3명×2일·차 4대·중량 성상 답해도 금액 불변');
  let c = applyConstructionPatch(base(), 'demoLabor:2x1');
  c = applyConstructionPatch(c, 'wasteVehicles:1');
  c = applyConstructionPatch(c, 'wasteCharacter:light');
  ok(price(c) === 267, '가벼운 답이어도 금액 불변');
  ok(price(applyConstructionPatch(base(), 'demoLabor:unknown')) === 267, '모름이어도 금액 불변');
  // 섀도: 지금 가정은 2명×2.5일(5품)·노무 98만, 폐기물 2대×35만=70만
  const calc = computeEstimate(structuredClone(base()));
  const shadow = demolitionIdentifyShadow(answeredAll(), calc, DEFAULT_RATES);
  ok(shadow.labor.pricedManDays === 5 && shadow.labor.answerManDays === 6
    && shadow.labor.answerCostMan === 112 && shadow.labor.pricedCostMan === 98
    && shadow.labor.diffMan === 14, '섀도 품수: 답 6품 112만 vs 가정 5품 98만 (+14만 과소 방향)');
  ok(shadow.vehicles.answer === 4 && shadow.vehicles.priced === 2
    && shadow.vehicles.diffMan === 70, '섀도 차량: 답 4대 vs 가정 2대 (+70만 과소 방향)');
  ok(shadow.character.answer === 'heavy' && shadow.character.diffMan === 34,
    '섀도 성상: 중량이면 2대×(52-35)=+34만 과소 방향');
  ok(shadow.labor.diffMan + shadow.vehicles.diffMan + shadow.character.diffMan === 118,
    '섀도 합계 +118만 (노무·폐기물 줄 168만 대비 +70%, 손님가 267만 대비 +44%)');
  const lightShadow = demolitionIdentifyShadow(c, calc, DEFAULT_RATES);
  ok(lightShadow.labor.diffMan === -59 && lightShadow.vehicles.diffMan === -35
    && lightShadow.character.diffMan === 0, '섀도 반대 방향: 2명×1일·1대·경량이면 -94만 과대 방향');
  // 상가 원복은 평당 인건비 하한이 품수 차이를 가린다 — 섀도 해석 주의
  const restore = {
    id: 'case-restore', trade: 'demolition', sizeValue: '30', sizeUnit: '평',
    notes: '30평 상가 원상복구 철거', rawInput: '30평 상가 원상복구 철거',
    place: 'commercial', placeAnswer: 'commercial', calibrationVersion: 3,
    demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish', durationKind: 'multiDay' },
    survey: { wasteIncluded: true, wasteExcluded: false, subsidyBasis: 'none' },
    lifting: { floor: 1, elevator: 'no' },
  };
  ok(price(restore) === 500, '금액 핀 상가 원복 30평 500만');
  const restoreShadow = demolitionIdentifyShadow(
    applyConstructionPatch(restore, 'demoLabor:4x3'),
    computeEstimate(structuredClone(restore)), DEFAULT_RATES);
  ok(restoreShadow.labor.answerManDays === 12 && restoreShadow.labor.pricedManDays === 6
    && restoreShadow.labor.diffMan === -21,
    '섀도 주의: 원복은 하한(240만)이 품수 2배(219만)를 가려 diff가 음수로 보인다');
}

// 4. 패치·되돌리기·배치 (답사 전용 — 가견적 탭 질문 없음)
{
  ok(Object.keys(constructionPatch(base(), 'demoLabor:0x2')).length === 0, '인원 0 거부');
  ok(Object.keys(constructionPatch(base(), 'demoLabor:3x0')).length === 0, '일수 0 거부');
  ok(Object.keys(constructionPatch(base(), 'wasteVehicles:0')).length === 0, '차량 0대 거부');
  ok(Object.keys(constructionPatch(base(), 'wasteCharacter:round')).length === 0, '없는 성상 거부');
  const reset = resetConstructionAnswer(answeredAll(), 'demolitionLabor');
  ok(reset.demolition.laborPeople === 0 && reset.demolition.laborAnswered === false, '답한 것 바꾸기로 품수 초기화');
  ok(!src('../src/components/tabs/EstimateTab.jsx').includes('demoLabor:'), '가견적 탭에 품수 질문 없음');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(survey.includes("act('demolitionLabor'") && survey.includes("act('wasteVehicles'")
    && survey.includes("act('wasteCharacter'"), '답사 탭에 품수·차량·성상 행 배선');
}

// 5. 퍼널 기록 — 추측 인정+기록, 값 분포, 스냅샷 무답 처리
{
  ok(funnelValue('answered', true) === 'guessed', '추측 토글 답은 guessed로 기록');
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: 'case-demo', axis: 'demolitionLabor', trade: 'demolition',
    value: 'guessed', answer: 'demoLabor:3x2', laborPeople: 3, laborDays: 2, manDays: 6,
    stage: 'survey', amountMan: 267,
  });
  ok(ev.laborPeople === 3 && ev.manDays === 6 && ev.value === 'guessed', '퍼널 이벤트에 품수 값·추측 보존');
  ok(normalizeFunnelEvent({ ...ev, manDays: 99999 }).manDays === undefined, '범위 밖 품수는 퍼널에서 제외');
  ok(normalizeFunnelEvent({ type: 'identify', caseId: 'x', axis: 'wasteVehicles', value: 'answered', answer: 'wasteVehicles:4', vehicles: 4 }).vehicles === 4,
    '퍼널 이벤트에 차량 대수 보존');
  let c = answeredAll();
  c = { ...c, ...funnelCasePatch(c, ev) };
  ok(c.identifyFunnel.axes.demolitionLabor.manDays === 6
    && c.identifyFunnel.axes.demolitionLabor.status === 'guessed', '현장 미러에 품수·추측 보존');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '추측 답도 완료 인정 (기록으로 분리)');
  const agg = funnelAggregate([
    { type: 'identify', id: 'l1', caseId: 'c1', axis: 'demolitionLabor', value: 'answered', answer: 'demoLabor:2x2', laborPeople: 2, laborDays: 2, manDays: 4 },
    { type: 'identify', id: 'l2', caseId: 'c2', axis: 'demolitionLabor', value: 'guessed', answer: 'demoLabor:3x2', laborPeople: 3, laborDays: 2, manDays: 6 },
    { type: 'identify', id: 'l3', caseId: 'c3', axis: 'demolitionLabor', value: 'unknown', answer: 'demoLabor:unknown' },
    { type: 'identify', id: 'l4', caseId: 'c4', axis: 'demolitionLabor', value: 'skipped' },
    { type: 'identify', id: 'v1', caseId: 'c1', axis: 'wasteVehicles', value: 'answered', answer: 'wasteVehicles:2', vehicles: 2 },
    { type: 'identify', id: 'v2', caseId: 'c2', axis: 'wasteVehicles', value: 'answered', answer: 'wasteVehicles:4', vehicles: 4 },
    { type: 'identify', id: 'h1', caseId: 'c1', axis: 'wasteCharacter', value: 'answered', answer: 'wasteCharacter:heavy' },
  ]);
  ok(agg.demolitionLabor.total === 4 && agg.demolitionLabor.answerRate === 50
    && agg.demolitionLabor.manDaysMedian === 5, '퍼널 집계: 품수 응답률·중앙값');
  ok(agg.wasteVehicles.vehiclesMedian === 3 && agg.wasteVehicles.vehiclesTwoPlusRate === 100
    && agg.wasteCharacter.answers['wasteCharacter:heavy'] === 1, '퍼널 집계: 차량 중앙값·2대 이상 비율·성상 분포');
  ok(funnelCaseAggregate([c]).demolitionLabor.manDaysMedian === 6, '미러 집계에서도 품수 값 분포');
  const snap = funnelSnapshotEvent({
    c: base(), trade: 'demolition',
    identifyMissing: ['철거 품수', '폐기물 차량', '폐기물 성상'], amountMan: 267,
  });
  ok(snap.axes.demolitionLabor === 'skipped' && snap.axes.wasteVehicles === 'skipped'
    && snap.axes.wasteCharacter === 'skipped', '발송 스냅샷: 무답은 skipped');
  const snapGuessed = funnelSnapshotEvent({ c, trade: 'demolition', identifyComplete: true, amountMan: 267 });
  ok(snapGuessed.axes.demolitionLabor === 'guessed', '발송 스냅샷: 추측 완료는 guessed로 남음');
  const snapExcluded = funnelSnapshotEvent({
    c: base({ survey: { wasteIncluded: false, wasteExcluded: true } }),
    trade: 'demolition', identifyMissing: ['철거 품수'], amountMan: 200,
  });
  ok(!('wasteVehicles' in snapExcluded.axes) && !('wasteCharacter' in snapExcluded.axes),
    '발송 스냅샷: 폐기물 별도면 차량·성상 기대 축 없음');
}

// 6. 저장·백업·병합 합집합 보존
{
  let c = answeredAll();
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: c.id, axis: 'demolitionLabor', value: 'answered',
    answer: 'demoLabor:3x2', laborPeople: 3, laborDays: 2, manDays: 6, stage: 'survey',
  });
  c = { ...c, ...funnelCasePatch(c, ev) };
  const sanitized = sanitizeStoredCase(structuredClone(c));
  ok(sanitized.demolition.laborPeople === 3 && sanitized.demolition.laborDays === 2
    && sanitized.demolition.laborAnswered === true
    && sanitized.demolition.wasteVehicleCount === 4 && sanitized.demolition.wasteVehiclesAnswered === true
    && sanitized.demolition.wasteCharacter === 'heavy' && sanitized.demolition.wasteCharacterAnswered === true,
    '저장 정화에서 품수·차량·성상 필드 보존');
  const broken = sanitizeStoredCase({
    ...structuredClone(c),
    demolition: { ...c.demolition, laborPeople: '깨진값', wasteCharacter: '깨진값' },
  });
  ok(broken.demolition.laborPeople === 0 && broken.demolition.laborAnswered === false
    && broken.demolition.wasteCharacter === '' && broken.demolition.wasteCharacterAnswered === false,
    '깨진 값은 미답으로 정화 (다시 묻는다)');
  const backup = buildBackup({ cases: [structuredClone(c)], settings: {} });
  ok(backup.cases[0].demolition.laborPeople === 3
    && backup.cases[0].identifyFunnel.axes.demolitionLabor.manDays === 6
    && backupHasSecrets(backup) === false, '백업 파일에 품수·미러 보존');
  // 병합 합집합: 오래된 본이 미답(false 기본값 포함)이어도 다른 쪽 답이 채워진다
  const other = { ...structuredClone(c), updatedAt: '2026-12-23T10:00:00.000Z' };
  const chosenBlank = {
    ...structuredClone(c), notes: '다른 메모', updatedAt: '2026-12-23T09:00:00.000Z',
    demolition: {
      scopeKind: 'strip', scopeConfirmed: true, durationKind: 'multiDay',
      laborPeople: 0, laborDays: 0, laborAnswered: false,
      wasteVehicleCount: 0, wasteVehiclesAnswered: false,
      wasteCharacter: '', wasteCharacterAnswered: false,
    },
    identifyFunnel: undefined,
  };
  const merged = applyMerge([chosenBlank], [other]);
  ok(merged[0].demolition.laborPeople === 3 && merged[0].demolition.laborDays === 2
    && merged[0].demolition.laborAnswered === true, '병합 합집합: 다른 쪽 품수 답이 채워짐');
  ok(merged[0].demolition.wasteVehicleCount === 4 && merged[0].demolition.wasteVehiclesAnswered === true
    && merged[0].demolition.wasteCharacter === 'heavy' && merged[0].demolition.wasteCharacterAnswered === true,
    '병합 합집합: 차량·성상 답이 채워짐');
  ok(merged[0].identifyFunnel?.axes?.demolitionLabor?.manDays === 6, '병합 합집합: 퍼널 미러 축 보존');
  ok(price(merged[0]) === price(c), '병합 후에도 금액 이중합산·변화 없음');
}

console.log(`\naccuracy-identify-labor-v566: ${n} checks passed`);
