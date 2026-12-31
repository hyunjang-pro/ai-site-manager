// 벽·마감 식별 축 신설 회귀 (2026-12-23, 정확도 착수 4탄)
// 철거 물량 축(칸막이 벽 종류·마감재)을 답사 단계 축으로 신설한다.
// - 게이트는 기간·품수 축 전례: 가견적 비차단, 최종만 차단. 무답·모름은
//   미완료, 추측 답은 완료 인정 + 퍼널 guessed 기록.
// - 조건부: 벽은 뜯기·복구·건물 전체, 마감재는 마감만·뜯기·복구·건물
//   전체 범위에서만 묻는다. 집기만·범위 미확정은 제외.
// - 부분철거 제외: 품목 선택·수량이 벽·마감 물량을 품목별로 이미 정하고,
//   기간·품수 축과 같은 블록 제외 구조라 얹지 않는다.
// - 가격 계수·가격 반영 무변경: 답해도 금액은 그대로다(기록·표시까지만).
//   섀도는 기존 중량 폐기물 단가 대입으로 폐기물 줄 차이만 잰다(하한).
//   성상 축 섀도와 같은 차량 차이라 합산하면 이중합산이다.
// 통합 주의: 기존에 식별완료로 단정하던 철거 픽스처(범위 확정 뜯기·복구)는
// 벽·마감 답이 없으면 이제 미완료다. 완료 단정 픽스처는 두 축 답을 넣거나
// 미완료 기대값으로 바꿔야 한다 (v566 answeredAll이 그 예다).
import { readFileSync } from 'node:fs';
import { computeEstimate } from '../src/lib/pricing.js';
import {
  constructionPatch, applyConstructionPatch, resetConstructionAnswer,
  demolitionWallKnown, demolitionFinishKnown, demolitionWallShadow,
  demolitionWallApplicable, demolitionFinishApplicable,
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

// 기존 축은 전부 답 완료, 벽·마감만 없는 주거 전체철거(뜯기) 30평
const base = (extra = {}) => ({
  id: 'case-demo', trade: 'demolition', sizeValue: '30', sizeUnit: '평',
  notes: '30평 아파트 전체 철거', rawInput: '30평 아파트 전체 철거',
  place: 'residential', placeAnswer: 'residential', calibrationVersion: 3,
  demolition: {
    scopeKind: 'strip', scopeConfirmed: true, durationKind: 'multiDay',
    laborPeople: 3, laborDays: 2, laborAnswered: true,
    wasteVehicleCount: 2, wasteVehiclesAnswered: true,
    wasteCharacter: 'mixed', wasteCharacterAnswered: true,
  },
  survey: { wasteIncluded: true, wasteExcluded: false },
  lifting: { floor: 1, elevator: 'no' },
  ...extra,
});
const answeredAll = () => {
  let c = applyConstructionPatch(base(), 'demoWall:masonry');
  c = applyConstructionPatch(c, 'demoFinish:tile');
  return c;
};

// 1. 게이트 — 무답·모름 미완료, 답하면 완료, 원문 인정, 조건부 제외
{
  const missing = identifyMissingAxes(base());
  ok(missing.includes('벽 종류') && missing.includes('마감재'),
    '무답이면 최종 게이트에 벽 종류·마감재 (기존 완료 단정 픽스처 영향)');
  let c = applyConstructionPatch(base(), 'demoWall:unknown');
  c = applyConstructionPatch(c, 'demoFinish:unknown');
  const unknownMissing = identifyMissingAxes(c);
  ok(unknownMissing.includes('벽 종류') && unknownMissing.includes('마감재'),
    "'모름'은 완료로 인정하지 않는다 (기간 축 전례)");
  ok(computeEstimate(structuredClone(answeredAll())).identifyComplete === true, '두 축 답하면 식별 완료');
  // 원문 인정
  ok(demolitionWallKnown(base({ notes: '가벽 철거 포함' })) === 'partition', '원문 가벽 답 인정');
  ok(demolitionWallKnown(base({ notes: '조적벽이 많아요' })) === 'masonry', '원문 조적벽 답 인정');
  ok(demolitionWallKnown(base({ notes: '콘크리트벽 철거' })) === 'concrete', '원문 콘크리트벽 답 인정');
  ok(demolitionWallKnown(base({ notes: '칸막이 벽 없음' })) === 'none', '원문 칸막이 없음 답 인정');
  ok(demolitionWallKnown(base({ notes: '벽돌이 많아요' })) === '', '벽돌 많음은 성상 답이지 벽 종류 답이 아니다');
  ok(demolitionFinishKnown(base({ notes: '벽 타일이 많아요' })) === 'tile', '원문 타일 많음 답 인정');
  ok(demolitionFinishKnown(base({ notes: '대리석 마감 철거' })) === 'stone', '원문 대리석 답 인정');
  ok(demolitionFinishKnown(base({ notes: '도배·장판 위주 마감' })) === 'wallpaper', '원문 도배·장판 위주 답 인정');
  ok(demolitionFinishKnown(base({ notes: '접착 마루 철거' })) === 'wood', '원문 접착 마루 답 인정');
  // 조건부 — 마감만 범위는 마감재만, 집기만·범위 미확정은 둘 다 제외
  const finishOnly = base({ demolition: { ...base().demolition, scopeKind: 'finish' } });
  const finishMissing = identifyMissingAxes(finishOnly);
  ok(!finishMissing.includes('벽 종류') && finishMissing.includes('마감재'),
    '마감만 범위면 벽 축 제외·마감재만');
  const fixtureOnly = base({ demolition: { ...base().demolition, scopeKind: 'fixture' } });
  const fixtureMissing = identifyMissingAxes(fixtureOnly);
  ok(!fixtureMissing.includes('벽 종류') && !fixtureMissing.includes('마감재'),
    '집기만 범위면 벽·마감 축 제외');
  const unconfirmed = base({ demolition: { ...base().demolition, scopeConfirmed: false, scopeKind: 'unknown' } });
  const unconfirmedMissing = identifyMissingAxes(unconfirmed);
  ok(!unconfirmedMissing.includes('벽 종류') && !unconfirmedMissing.includes('마감재'),
    '범위 미확정이면 벽·마감 축 제외 (범위 답이 먼저)');
  ok(demolitionWallApplicable(base()) && demolitionFinishApplicable(base()), '뜯기 범위는 두 축 모두 적용');
  // 부분철거는 기간·품수 축과 같은 구조로 제외 (품목이 물량을 정한다)
  const partialMissing = identifyMissingAxes(base(), { partialDemolition: true });
  ok(!partialMissing.includes('벽 종류') && !partialMissing.includes('마감재'),
    '부분철거는 벽·마감 축 제외 (품목 선택이 물량을 정함)');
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
  const bypass = { ...fin, gateBypass: makeGateBypass(fin, calc, '손님이 급해 벽 확인 전 발송') };
  ok(docGate(bypass, calc, 'quote', quoteText(buildQuote(bypass, calc), calc)).ok === true,
    '사유 우회 기록으로 최종 열림 (소프트 게이트)');
}

// 3. 금액 불변 핀 + 섀도 수치 (가격 반영 아님, 폐기물 줄 하한)
{
  ok(price(base()) === 267, '금액 핀 주거 전체철거 30평 267만');
  ok(price(answeredAll()) === 267, '조적벽·타일 마감 답해도 금액 불변');
  let c = applyConstructionPatch(base(), 'demoWall:partition');
  c = applyConstructionPatch(c, 'demoFinish:wallpaper');
  ok(price(c) === 267, '가벼운 답이어도 금액 불변');
  ok(price(applyConstructionPatch(base(), 'demoWall:unknown')) === 267, '모름이어도 금액 불변');
  // 섀도: 지금 가정은 혼합 단가 35만, 폐기물 2대. 중량 단가 52만과의
  // 차이 2대×17만=34만이 폐기물 줄 과소 방향 하한이다(품수분 미정량).
  const calc = computeEstimate(structuredClone(base()));
  const shadow = demolitionWallShadow(answeredAll(), calc, DEFAULT_RATES);
  ok(shadow.wall.answer === 'masonry' && shadow.wall.pricedTrucks === 2
    && shadow.wall.diffMan === 34, '섀도 벽: 조적이면 2대×(52-35)=+34만 과소 방향');
  ok(shadow.finish.answer === 'tile' && shadow.finish.diffMan === 34,
    '섀도 마감: 타일이면 +34만 과소 방향');
  ok(shadow.combinedDiffMan === 34 && shadow.overlapsCharacterShadow === true,
    '섀도 합산 주의: 둘 다 무거워도 같은 차량 차이라 한 번만, 성상 섀도와 합산 금지');
  const lightShadow = demolitionWallShadow(c, calc, DEFAULT_RATES);
  ok(lightShadow.wall.diffMan === 0 && lightShadow.finish.diffMan === 0
    && lightShadow.combinedDiffMan === 0, '섀도 반대 방향: 가벽·도배 위주면 현행 가정과 같아 차이 0');
  const noneShadow = demolitionWallShadow(
    applyConstructionPatch(base(), 'demoWall:none'), calc, DEFAULT_RATES);
  ok(noneShadow.wall.diffMan === 0, '섀도: 칸막이 없음도 차이 0 (과대 방향은 품수 축이 잰다)');
}

// 4. 패치·되돌리기·배치 (답사 전용 — 가견적 탭 질문 없음)
{
  ok(Object.keys(constructionPatch(base(), 'demoWall:round')).length === 0, '없는 벽 종류 거부');
  ok(Object.keys(constructionPatch(base(), 'demoFinish:round')).length === 0, '없는 마감재 거부');
  const reset = resetConstructionAnswer(answeredAll(), 'demolitionWall');
  ok(reset.demolition.wallKind === '' && reset.demolition.wallAnswered === false, '답한 것 바꾸기로 벽 초기화');
  const resetFinish = resetConstructionAnswer(answeredAll(), 'demolitionFinish');
  ok(resetFinish.demolition.finishKind === '' && resetFinish.demolition.finishAnswered === false,
    '답한 것 바꾸기로 마감재 초기화');
  ok(!src('../src/components/tabs/EstimateTab.jsx').includes('demoWall:'), '가견적 탭에 벽 질문 없음');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(survey.includes("act('demolitionWall'") && survey.includes("act('demolitionFinish'"),
    '답사 탭에 벽·마감 행 배선');
}

// 5. 퍼널 기록 — 추측 인정+기록, 값 분포, 스냅샷 무답·조건부 처리
{
  ok(funnelValue('answered', true) === 'guessed', '추측 토글 답은 guessed로 기록');
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: 'case-demo', axis: 'demolitionWall', trade: 'demolition',
    value: 'guessed', answer: 'demoWall:masonry', stage: 'survey', amountMan: 267,
  });
  ok(ev.answer === 'demoWall:masonry' && ev.value === 'guessed', '퍼널 이벤트에 벽 답·추측 보존');
  let c = answeredAll();
  c = { ...c, ...funnelCasePatch(c, ev) };
  ok(c.identifyFunnel.axes.demolitionWall.answer === 'demoWall:masonry'
    && c.identifyFunnel.axes.demolitionWall.status === 'guessed', '현장 미러에 벽·추측 보존');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '추측 답도 완료 인정 (기록으로 분리)');
  const agg = funnelAggregate([
    { type: 'identify', id: 'w1', caseId: 'c1', axis: 'demolitionWall', value: 'answered', answer: 'demoWall:partition' },
    { type: 'identify', id: 'w2', caseId: 'c2', axis: 'demolitionWall', value: 'guessed', answer: 'demoWall:masonry' },
    { type: 'identify', id: 'w3', caseId: 'c3', axis: 'demolitionWall', value: 'unknown', answer: 'demoWall:unknown' },
    { type: 'identify', id: 'w4', caseId: 'c4', axis: 'demolitionWall', value: 'skipped' },
    { type: 'identify', id: 'f1', caseId: 'c1', axis: 'demolitionFinish', value: 'answered', answer: 'demoFinish:tile' },
    { type: 'identify', id: 'f2', caseId: 'c2', axis: 'demolitionFinish', value: 'answered', answer: 'demoFinish:wallpaper' },
  ]);
  ok(agg.demolitionWall.total === 4 && agg.demolitionWall.answerRate === 50
    && agg.demolitionWall.answers['demoWall:masonry'] === 1, '퍼널 집계: 벽 응답률·답 분포');
  ok(agg.demolitionFinish.answers['demoFinish:tile'] === 1, '퍼널 집계: 마감재 답 분포');
  ok(funnelCaseAggregate([c]).demolitionWall.answers['demoWall:masonry'] === 1, '미러 집계에서도 벽 답 분포');
  const snap = funnelSnapshotEvent({
    c: base(), trade: 'demolition', identifyMissing: ['벽 종류', '마감재'], amountMan: 267,
  });
  ok(snap.axes.demolitionWall === 'skipped' && snap.axes.demolitionFinish === 'skipped',
    '발송 스냅샷: 무답은 skipped');
  const snapGuessed = funnelSnapshotEvent({ c, trade: 'demolition', identifyComplete: true, amountMan: 267 });
  ok(snapGuessed.axes.demolitionWall === 'guessed', '발송 스냅샷: 추측 완료는 guessed로 남음');
  const snapFixture = funnelSnapshotEvent({
    c: base({ demolition: { ...base().demolition, scopeKind: 'fixture' } }),
    trade: 'demolition', identifyMissing: [], amountMan: 100,
  });
  ok(!('demolitionWall' in snapFixture.axes) && !('demolitionFinish' in snapFixture.axes),
    '발송 스냅샷: 집기만 범위면 벽·마감 기대 축 없음');
}

// 6. 저장·백업·병합 합집합 보존
{
  let c = answeredAll();
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: c.id, axis: 'demolitionWall', value: 'answered',
    answer: 'demoWall:masonry', stage: 'survey',
  });
  c = { ...c, ...funnelCasePatch(c, ev) };
  const sanitized = sanitizeStoredCase(structuredClone(c));
  ok(sanitized.demolition.wallKind === 'masonry' && sanitized.demolition.wallAnswered === true
    && sanitized.demolition.finishKind === 'tile' && sanitized.demolition.finishAnswered === true,
    '저장 정화에서 벽·마감 필드 보존');
  const broken = sanitizeStoredCase({
    ...structuredClone(c),
    demolition: { ...c.demolition, wallKind: '깨진값', finishKind: '깨진값' },
  });
  ok(broken.demolition.wallKind === '' && broken.demolition.wallAnswered === false
    && broken.demolition.finishKind === '' && broken.demolition.finishAnswered === false,
    '깨진 값은 미답으로 정화 (다시 묻는다)');
  const backup = buildBackup({ cases: [structuredClone(c)], settings: {} });
  ok(backup.cases[0].demolition.wallKind === 'masonry'
    && backup.cases[0].identifyFunnel.axes.demolitionWall.answer === 'demoWall:masonry'
    && backupHasSecrets(backup) === false, '백업 파일에 벽·미러 보존');
  // 병합 합집합: 오래된 본이 미답(false 기본값 포함)이어도 다른 쪽 답이 채워진다
  const other = { ...structuredClone(c), updatedAt: '2026-12-23T10:00:00.000Z' };
  const chosenBlank = {
    ...structuredClone(c), notes: '다른 메모', updatedAt: '2026-12-23T09:00:00.000Z',
    demolition: {
      ...c.demolition,
      wallKind: '', wallAnswered: false, wallUnknown: false,
      finishKind: '', finishAnswered: false, finishUnknown: false,
    },
    identifyFunnel: undefined,
  };
  const merged = applyMerge([chosenBlank], [other]);
  ok(merged[0].demolition.wallKind === 'masonry' && merged[0].demolition.wallAnswered === true
    && merged[0].demolition.finishKind === 'tile' && merged[0].demolition.finishAnswered === true,
    '병합 합집합: 다른 쪽 벽·마감 답이 채워짐');
  ok(merged[0].identifyFunnel?.axes?.demolitionWall?.answer === 'demoWall:masonry',
    '병합 합집합: 퍼널 미러 축 보존');
  ok(price(merged[0]) === price(c), '병합 후에도 금액 이중합산·변화 없음');
}

console.log(`\naccuracy-identify-wall-v567: ${n} checks passed`);
