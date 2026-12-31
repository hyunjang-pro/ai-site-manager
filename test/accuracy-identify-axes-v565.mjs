// 규모 식별 축 신설 회귀 (2026-12-23, 정확도 착수 2탄)
// 욕실 칸수·도배 방 개수·천장 포함·주방 형태를 답사 단계 축으로 신설한다.
// - 게이트는 기간 축 전례: 가견적 비차단, 최종만 차단. 무답·모름은 미완료,
//   추측 답은 완료 인정 + 퍼널 guessed 기록.
// - 가격 계수·가격 반영 무변경: 답해도 금액은 그대로다(기록·표시까지만).
//   칸수 2칸인데 금액이 1칸 가정이면 그 차이(섀도)를 수치로 고정한다.
// - 퍼널 기록·현장 미러·백업·병합 합집합에서 소실되지 않는다.
import { readFileSync } from 'node:fs';
import { computeEstimate } from '../src/lib/pricing.js';
import {
  constructionQuestions, constructionPatch, applyConstructionPatch, resetConstructionAnswer,
  bathroomKansKnown, bathroomKansPriced, wallpaperRoomsKnown, wallpaperCeilingKnown, kitchenShapeKnown,
} from '../src/lib/construction.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';
import { normalizeFunnelEvent, funnelCasePatch, funnelSnapshotEvent, funnelValue } from '../src/lib/identifyStage.js';
import { funnelAggregate, funnelCaseAggregate } from '../src/lib/metrics.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { docGate, buildQuote, quoteText } from '../src/lib/docs.js';
import { makeGateBypass } from '../src/lib/gateBypass.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const price = (c) => Math.round(computeEstimate(structuredClone(c)).clientPrice);

// 칸수 미상 욕실 (방식·포함은 답 완료, 규모는 평수라 칸수 정보 없음)
const bathNoKans = (bathExtra = {}) => ({
  id: 'case-bath', trade: 'combined', subScopes: ['wallpaper', 'bathroom'],
  sizeValue: '24', sizeUnit: '평', notes: '24평 도배 욕실 올수리', rawInput: '24평 도배 욕실 올수리',
  bathroom: { method: 'full', methodAnswered: true, includeAnswered: true, extras: [], extrasAnswered: true, ...bathExtra },
  wallpaper: { baseTierAnswered: true, rooms: 3, roomsAnswered: true, ceiling: 'included', ceilingAnswered: true, extras: [], extrasAnswered: true },
  // 부가공정·등급 축(착수 5탄) 답 포함 — 이 테스트의 완료 단정은 규모 축 기준이다
  survey: { materialGrade: 'mid', materialGradeAnswered: true },
});
const wp = (wpExtra = {}, extra = {}) => ({
  id: 'case-wp', trade: 'wallpaper', sizeValue: '32', sizeUnit: '평',
  notes: '32평 도배', rawInput: '32평 도배',
  wallpaper: { baseTier: 'basic', baseTierAnswered: true, extras: [], extrasAnswered: true, ...wpExtra },
  survey: { materialGrade: 'mid', materialGradeAnswered: true }, ...extra,
});
const kit = (kitExtra = {}, extra = {}) => ({
  id: 'case-kit', trade: 'kitchen', sizeValue: '3.6', sizeUnit: 'm',
  notes: '싱크대 3.6m 교체', rawInput: '싱크대 3.6m 교체',
  kitchen: { lengthM: 3.6, lengthAnswered: true, extras: [], extrasAnswered: true, ...kitExtra },
  survey: { materialGrade: 'mid', materialGradeAnswered: true }, ...extra,
});

// 1. 게이트 — 무답·모름 미완료, 답하면 완료, 원문·규모 값은 답 인정
{
  ok(identifyMissingAxes(bathNoKans()).includes('욕실 칸수'), '칸수 무답이면 최종 게이트에 욕실 칸수');
  ok(identifyMissingAxes(applyConstructionPatch(bathNoKans(), 'bathKans:unknown')).includes('욕실 칸수'),
    "칸수 '모름'은 완료로 인정하지 않는다 (기간 축 전례)");
  const answered = applyConstructionPatch(bathNoKans(), 'bathKans:2');
  ok(!identifyMissingAxes(answered).includes('욕실 칸수'), '칸수 답하면 게이트 통과');
  ok(computeEstimate(structuredClone(answered)).identifyComplete === true, '전 축 답하면 식별 완료');
  // 규모(칸)·원문 칸수는 이미 아는 정보라 다시 묻지 않는다
  const sized = { id: 'b', trade: 'bathroom', sizeValue: '2', sizeUnit: '칸', notes: '욕실 올수리',
    bathroom: { method: 'full', methodAnswered: true, includeAnswered: true } };
  ok(bathroomKansKnown(sized) === 2 && !identifyMissingAxes(sized).includes('욕실 칸수'), '규모 2칸이면 칸수 답 인정');
  const noted = { ...bathNoKans(), notes: '24평 도배 욕실 2칸 올수리' };
  ok(bathroomKansKnown(noted) === 2 && !identifyMissingAxes(noted).includes('욕실 칸수'), '원문 욕실 2칸이면 답 인정');
  // 단독 도기는 개수가 규모라 칸수 축 제외
  const single = { id: 'b', trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '변기만 교체',
    bathroom: { mode: 'singleFixture', fixture: 'toilet', fixtureCount: 1, methodAnswered: true, includeAnswered: true } };
  ok(!identifyMissingAxes(single).includes('욕실 칸수'), '단독 도기는 칸수 축 제외');
  // 면적 축과 공존 — 면적 답이 칸수를 대신하지 않는다
  const areaOnly = applyConstructionPatch(bathNoKans(), 'bathArea:6');
  ok(identifyMissingAxes(areaOnly).includes('욕실 칸수'), '면적 답해도 칸수는 별도 축으로 남음');
}
{
  const missing = identifyMissingAxes(wp());
  ok(missing.includes('도배 방 개수') && missing.includes('도배 천장'), '방 개수·천장 무답이면 최종 게이트');
  let c = applyConstructionPatch(wp(), 'wpRooms:3');
  ok(!identifyMissingAxes(c).includes('도배 방 개수') && identifyMissingAxes(c).includes('도배 천장'),
    '방 개수만 답하면 천장만 남음');
  c = applyConstructionPatch(c, 'wpCeiling:excluded');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '방 개수·천장 답하면 식별 완료');
  ok(identifyMissingAxes(applyConstructionPatch(wp(), 'wpRooms:unknown')).includes('도배 방 개수'),
    "방 개수 '모름'은 미완료");
  ok(wallpaperRoomsKnown(wp({}, { notes: '32평 방 3개 도배' })) === 3, '원문 방 3개 답 인정');
  ok(wallpaperRoomsKnown(wp({}, { notes: '투룸 도배' })) === 2, '원문 투룸 답 인정');
  ok(wallpaperCeilingKnown(wp({}, { notes: '32평 천장까지 도배' })) === 'included', '원문 천장까지 답 인정');
  ok(wallpaperCeilingKnown(wp({}, { notes: '32평 도배 천장은 빼고' })) === 'excluded', '원문 천장 제외 답 인정');
}
{
  ok(identifyMissingAxes(kit()).includes('주방 형태'), '형태 무답이면 최종 게이트');
  const c = applyConstructionPatch(kit(), 'kitchenShape:lShape');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '형태 답하면 식별 완료');
  ok(identifyMissingAxes(applyConstructionPatch(kit(), 'kitchenShape:unknown')).includes('주방 형태'),
    "형태 '모름'은 미완료");
  ok(kitchenShapeKnown(kit({}, { notes: '아일랜드 싱크대 3.6m' })) === 'island', '원문 아일랜드 답 인정');
  ok(kitchenShapeKnown(kit({}, { notes: 'ㄱ자 싱크대 3.6m' })) === 'lShape', '원문 ㄱ자 답 인정');
  // 상판만 교체는 형태 축 제외
  const counter = kit({ mode: 'counterOnly' }, { notes: '싱크대 상판만 교체 3.6m' });
  ok(!identifyMissingAxes(counter).includes('주방 형태'), '상판만 교체는 형태 축 제외');
}

// 2. 가견적 비차단·최종만 차단 (기간 축 전례) + 우회 출구
{
  const c = wp();
  const calc = computeEstimate(structuredClone(c));
  ok(calc.identifyComplete === false && calc.clientPrice > 0
    && calc.estimateStage?.key === 'tentative', '미답이어도 확인 전 가견적 금액은 나간다');
  ok(docGate(c, calc, 'quote', quoteText(buildQuote(c, calc), calc)).ok === true,
    '가견적 발송은 막지 않는다');
  const fin = { ...c, finalQuote: true };
  ok(docGate(fin, calc, 'quote', quoteText(buildQuote(fin, calc), calc)).ok === false,
    '최종 발송만 차단');
  const bypass = { ...fin, gateBypass: makeGateBypass(fin, calc, '손님이 급해 방 개수 확인 전 발송') };
  ok(docGate(bypass, calc, 'quote', quoteText(buildQuote(bypass, calc), calc)).ok === true,
    '사유 우회 기록으로 최종 열림 (소프트 게이트)');
}

// 3. 금액 불변 — 답·모름·되돌리기 어느 쪽도 금액을 바꾸지 않는다 (계수 무변경)
{
  const pins = [
    ['복합 도배+욕실(칸수 미상)', bathNoKans(), price(bathNoKans())],
    ['도배 32평', wp(), 138],
    ['주방 3.6m', kit(), 392],
  ];
  for (const [label, c, expected] of pins) ok(price(c) === expected, `금액 핀 ${label} ${expected}만`);
  ok(price(applyConstructionPatch(bathNoKans(), 'bathKans:2')) === price(bathNoKans()),
    '칸수 2칸 답해도 금액 불변 (가격 반영 없음)');
  ok(price(applyConstructionPatch(bathNoKans(), 'bathKans:1')) === price(bathNoKans()), '칸수 1칸 답해도 금액 불변');
  let c = applyConstructionPatch(wp(), 'wpRooms:4');
  c = applyConstructionPatch(c, 'wpCeiling:included');
  ok(price(c) === 138, '방 4개·천장 포함 답해도 금액 불변');
  ok(price(applyConstructionPatch(kit(), 'kitchenShape:island')) === 392, '아일랜드 답해도 금액 불변');
  ok(price(applyConstructionPatch(kit(), 'kitchenShape:unknown')) === 392, '형태 모름이어도 금액 불변');
  // 섀도 수치 — 2칸인데 1칸 가정인 금액의 과소 방향·크기
  const bath1 = { id: 'b', trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리',
    bathroom: { method: 'full', methodAnswered: true, includeAnswered: true } };
  const bath2 = { ...bath1, sizeValue: '2', notes: '욕실 2칸 올수리' };
  ok(price(bath1) === 389 && price(bath2) === 778, '섀도: 올수리 1칸 가정 389 vs 2칸 규모 778 (-389만, -50%)');
  const comb2 = { ...bathNoKans(), notes: '24평 도배 욕실 2칸 올수리' };
  ok(price(bathNoKans()) === 475 && price(comb2) === 838, '섀도: 복합 1칸 가정 475 vs 원문 2칸 838 (-363만, -43%)');
  ok(bathroomKansPriced(bathNoKans()) === 1 && bathroomKansKnown(applyConstructionPatch(bathNoKans(), 'bathKans:2')) === 2,
    '표시 대조: 답 2칸 vs 금액 기준 1칸을 가려낸다');
}

// 4. 패치·되돌리기·질문 그룹 (답사 배치 — 가견적 참고 개수 불변)
{
  ok(Object.keys(constructionPatch(bathNoKans(), 'bathKans:0')).length === 0, '칸수 0은 거부');
  ok(Object.keys(constructionPatch(wp(), 'wpRooms:99')).length === 0, '방 개수 범위 밖 거부');
  ok(Object.keys(constructionPatch(kit(), 'kitchenShape:round')).length === 0, '없는 형태 거부');
  const reset = resetConstructionAnswer(applyConstructionPatch(bathNoKans(), 'bathKans:2'), 'bathroomKans');
  ok(reset.bathroom.kans === 0 && reset.bathroom.kansAnswered === false, '답한 것 바꾸기로 칸수 초기화');
  const q = constructionQuestions(wp(), 'wallpaper');
  const rooms = q.groups.find((g) => g.id === 'wallpaperRooms');
  ok(!!rooms && rooms.surveyOnly === true && rooms.answered === false, '방 개수 그룹은 답사 전용 표시');
  ok(q.unansweredCount === 0, '규모 축 미답이어도 가견적 참고 개수에 세지 않음');
  const answeredQ = constructionQuestions(applyConstructionPatch(bathNoKans(), 'bathKans:2'), 'combined');
  ok(answeredQ.answered.some((a) => a.id === 'bathroomKans' && a.label === '2칸'), '답한 것 목록에 칸수 표시');
  // 가견적 탭에는 새 질문이 없다 (꼭 질문 부담 금지) — 답사 행만 존재
  ok(!src('../src/components/tabs/EstimateTab.jsx').includes('bathKans:'), '가견적 탭에 칸수 질문 없음');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(survey.includes("act('bathroomKans'") && survey.includes("act('wallpaperRooms'")
    && survey.includes("act('wallpaperCeiling'") && survey.includes("act('kitchenShape'"),
    '답사 탭에 규모 축 행 4개 배선');
}

// 5. 퍼널 기록 — 추측 인정+기록, 값 분포, 스냅샷 무답 처리
{
  ok(funnelValue('answered', true) === 'guessed', '추측 토글 답은 guessed로 기록');
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: 'case-bath', axis: 'bathroomKans', trade: 'combined',
    value: 'guessed', answer: 'bathKans:2', kans: 2, stage: 'survey', amountMan: 475,
  });
  ok(ev.kans === 2 && ev.value === 'guessed', '퍼널 이벤트에 칸수 값·추측 보존');
  ok(normalizeFunnelEvent({ ...ev, kans: 99 }).kans === undefined, '범위 밖 칸수는 퍼널에서 제외');
  let c = applyConstructionPatch(bathNoKans(), 'bathKans:2');
  c = { ...c, ...funnelCasePatch(c, ev) };
  ok(c.identifyFunnel.axes.bathroomKans.kans === 2
    && c.identifyFunnel.axes.bathroomKans.status === 'guessed', '현장 미러에 칸수·추측 보존');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '추측 답도 완료 인정 (기록으로 분리)');
  const agg = funnelAggregate([
    { type: 'identify', id: 'k1', caseId: 'c1', axis: 'bathroomKans', value: 'answered', answer: 'bathKans:1', kans: 1 },
    { type: 'identify', id: 'k2', caseId: 'c2', axis: 'bathroomKans', value: 'guessed', answer: 'bathKans:2', kans: 2 },
    { type: 'identify', id: 'k3', caseId: 'c3', axis: 'bathroomKans', value: 'unknown', answer: 'bathKans:unknown' },
    { type: 'identify', id: 'k4', caseId: 'c4', axis: 'bathroomKans', value: 'skipped' },
    { type: 'identify', id: 'r1', caseId: 'c1', axis: 'wallpaperRooms', value: 'answered', answer: 'wpRooms:3', rooms: 3 },
    { type: 'identify', id: 's1', caseId: 'c1', axis: 'kitchenShape', value: 'answered', answer: 'kitchenShape:lShape' },
    { type: 'identify', id: 't1', caseId: 'c1', axis: 'wallpaperCeiling', value: 'answered', answer: 'wpCeiling:included' },
  ]);
  ok(agg.bathroomKans.total === 4 && agg.bathroomKans.answerRate === 50
    && agg.bathroomKans.kansMedian === 1.5 && agg.bathroomKans.twoPlusRate === 50,
    '퍼널 집계: 칸수 응답률·중앙값·2칸 이상 비율');
  ok(agg.wallpaperRooms.roomsMedian === 3 && agg.kitchenShape.answers['kitchenShape:lShape'] === 1
    && agg.wallpaperCeiling.answers['wpCeiling:included'] === 1, '퍼널 집계: 방 개수·형태·천장 답 분포');
  ok(funnelCaseAggregate([c]).bathroomKans.kansMedian === 2, '미러 집계에서도 칸수 값 분포');
  const snap = funnelSnapshotEvent({
    c: bathNoKans(), trade: 'combined', identifyMissing: ['욕실 칸수'], amountMan: 475,
  });
  ok(snap.axes.bathroomKans === 'skipped', '발송 스냅샷: 칸수 무답은 skipped');
  const snapGuessed = funnelSnapshotEvent({ c, trade: 'combined', identifyComplete: true, amountMan: 475 });
  ok(snapGuessed.axes.bathroomKans === 'guessed', '발송 스냅샷: 추측 완료는 guessed로 남음');
}

// 6. 저장·백업·병합 합집합 보존
{
  let c = applyConstructionPatch(bathNoKans(), 'bathKans:2');
  c = applyConstructionPatch(c, 'wpRooms:4');
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: c.id, axis: 'bathroomKans', value: 'answered', answer: 'bathKans:2', kans: 2, stage: 'survey',
  });
  c = { ...c, ...funnelCasePatch(c, ev) };
  const sanitized = sanitizeStoredCase(structuredClone(c));
  ok(sanitized.bathroom.kans === 2 && sanitized.bathroom.kansAnswered === true
    && sanitized.wallpaper.rooms === 4 && sanitized.wallpaper.roomsAnswered === true,
    '저장 정화에서 규모 축 필드 보존');
  const broken = sanitizeStoredCase({ ...structuredClone(c), bathroom: { ...c.bathroom, kans: '깨진값' } });
  ok(broken.bathroom.kans === 0 && broken.bathroom.kansAnswered === false, '깨진 칸수는 미답으로 정화 (다시 묻는다)');
  const backup = buildBackup({ cases: [structuredClone(c)], settings: {} });
  ok(backup.cases[0].bathroom.kans === 2 && backup.cases[0].identifyFunnel.axes.bathroomKans.kans === 2
    && backupHasSecrets(backup) === false, '백업 파일에 규모 축·미러 보존');
  // 병합 합집합: 오래된 본이 미답이어도 다른 쪽 답이 채워진다
  // (명시 선택 시 비움 존중은 기존 병합 규칙 그대로다)
  const other = { ...structuredClone(c), updatedAt: '2026-12-23T10:00:00.000Z' };
  const chosenBlank = {
    ...structuredClone(c), notes: '다른 메모', updatedAt: '2026-12-23T09:00:00.000Z',
    bathroom: { method: 'full', methodAnswered: true, includeAnswered: true },
    wallpaper: { baseTierAnswered: true },
    identifyFunnel: undefined,
  };
  const merged = applyMerge([chosenBlank], [other]);
  ok(merged[0].bathroom.kans === 2 && merged[0].bathroom.kansAnswered === true,
    '병합 합집합: 다른 쪽 칸수 답이 채워짐');
  ok(merged[0].wallpaper.rooms === 4 && merged[0].wallpaper.roomsAnswered === true
    && merged[0].wallpaper.ceiling === 'included' && merged[0].wallpaper.ceilingAnswered === true,
    '병합 합집합: 방 개수·천장 답이 채워짐');
  ok(merged[0].identifyFunnel?.axes?.bathroomKans?.kans === 2, '병합 합집합: 퍼널 미러 축 보존');
  ok(price(merged[0]) === price(c), '병합 후에도 금액 이중합산·변화 없음');
  // 주방 형태도 같은 합집합
  const kitAnswered = { ...applyConstructionPatch(kit(), 'kitchenShape:island'), updatedAt: '2026-12-23T10:00:00.000Z' };
  const kitBlank = { ...structuredClone(kitAnswered), notes: '다른 메모', updatedAt: '2026-12-23T09:00:00.000Z', kitchen: { lengthM: 3.6, lengthAnswered: true } };
  const kitMerged = applyMerge([kitBlank], [structuredClone(kitAnswered)]);
  ok(kitMerged[0].kitchen.shape === 'island' && kitMerged[0].kitchen.shapeAnswered === true,
    '병합 합집합: 주방 형태 답이 채워짐');
}

console.log(`\naccuracy-identify-axes-v565: ${n} checks passed`);
