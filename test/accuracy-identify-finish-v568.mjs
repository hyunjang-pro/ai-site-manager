// 부가공정·등급 식별 축 신설 회귀 (2026-12-23, 정확도 착수 5탄)
// 시공 과소(-33.5%)의 큰 몫인 범위·등급 미식별 중, 기존 축이 없는 것만
// 답사 단계에 신설한다. 중복 확인: 욕실 덧방 여부(방식 축)·방수 포함
// (포함 범위 축)·도배 바탕 티어·욕실 600각 프리미엄 토글은 이미 있어
// 다시 묻지 않는다. 신설은 공종별 부가공정(도배 몰딩·걸레받이·보양,
// 욕실 젠다이·샤워부스·욕조, 주방 후드·싱크볼·벽타일·상판)과 자재
// 등급(기본/중급/고급)이다.
// - 게이트는 기간·품수·벽 축 전례: 가견적 비차단, 최종만 차단. 무답·
//   모름은 미완료, 추측 답은 완료 인정 + 퍼널 guessed 기록.
// - 조건부: 해당 공종이 아니면 뜨지 않는다. 욕실은 방식 답 뒤(도기만·
//   단독 도기 제외), 주방은 철거만·상판만 제외.
// - 가격 계수·가격 반영 무변경: 답해도 금액은 그대로다(기록·표시까지만).
//   섀도는 기존 단가 대입으로 가정과의 차이만 잰다. 단가 없는 항목
//   (젠다이·싱크볼, 도배·주방 등급 차이)은 미정량으로 명시한다.
// 통합 주의: 기존에 식별완료로 단정하던 시공 픽스처(도배·욕실·주방)는
// 부가공정·등급 답이 없으면 이제 미완료다. 완료 단정 픽스처는 두 축 답을
// 넣거나 미완료 기대값으로 바꿔야 한다.
import { readFileSync } from 'node:fs';
import { computeEstimate } from '../src/lib/pricing.js';
import {
  constructionPatch, applyConstructionPatch, resetConstructionAnswer,
  extrasKnown, materialGradeKnown, finishIdentifyShadow,
  wallpaperExtrasApplicable, bathroomExtrasApplicable,
  kitchenExtrasApplicable, materialGradeApplicable,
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

// 기존 축은 전부 답 완료, 부가공정·등급만 없는 도배+장판 24평
const wpBase = (extra = {}) => ({
  id: 'case-wp', trade: 'wallpaper', sizeValue: '24', sizeUnit: '평',
  notes: '24평 도배 장판', rawInput: '24평 도배 장판',
  wallpaper: {
    baseTier: 'basic', baseTierAnswered: true,
    rooms: 3, roomsAnswered: true, ceiling: 'included', ceilingAnswered: true,
  },
  survey: { floorBaseAnswered: true },
  ...extra,
});
const bathBase = (extra = {}) => ({
  id: 'case-bath', trade: 'bathroom', sizeValue: '1', sizeUnit: '칸',
  notes: '욕실 1칸 올수리', rawInput: '욕실 1칸 올수리',
  bathroom: { method: 'full', methodAnswered: true, includeAnswered: true, kans: 1, kansAnswered: true },
  ...extra,
});
const kitBase = (extra = {}) => ({
  id: 'case-kit', trade: 'kitchen', sizeValue: '3.2', sizeUnit: 'm',
  notes: '싱크대 3.2m 교체', rawInput: '싱크대 3.2m 교체',
  kitchen: { lengthM: 3.2, lengthAnswered: true, shape: 'straight', shapeAnswered: true },
  ...extra,
});
const answeredWp = () => applyConstructionPatch(
  applyConstructionPatch(wpBase(), 'wpExtras:molding-baseboard-protect'), 'materialGrade:mid');

// 1. 게이트 — 무답·모름 미완료, 답하면 완료, 원문 인정, 조건부 제외
{
  const missing = identifyMissingAxes(wpBase());
  ok(missing.includes('도배 부가공정') && missing.includes('자재 등급'),
    '무답이면 최종 게이트에 도배 부가공정·자재 등급 (기존 완료 단정 픽스처 영향)');
  ok(identifyMissingAxes(bathBase()).includes('욕실 부가공정'), '욕실 무답이면 욕실 부가공정');
  ok(identifyMissingAxes(kitBase()).includes('주방 부가공정'), '주방 무답이면 주방 부가공정');
  let c = applyConstructionPatch(wpBase(), 'wpExtras:unknown');
  c = applyConstructionPatch(c, 'materialGrade:unknown');
  const unknownMissing = identifyMissingAxes(c);
  ok(unknownMissing.includes('도배 부가공정') && unknownMissing.includes('자재 등급'),
    "'모름'은 완료로 인정하지 않는다 (기간 축 전례)");
  ok(computeEstimate(structuredClone(answeredWp())).identifyComplete === true, '두 축 답하면 식별 완료');
  ok(extrasKnown(applyConstructionPatch(wpBase(), 'wpExtras:none'), 'wallpaper').length === 0,
    "'다 안 해요'(none)도 답이다");
  // 원문 인정 — 긍정 언급만, 부정 언급은 포함 답이 아니다
  ok(extrasKnown(wpBase({ notes: '도배 장판 몰딩 걸레받이까지' }), 'wallpaper').join() === 'molding,baseboard',
    '원문 몰딩·걸레받이 답 인정');
  ok(extrasKnown(bathBase({ notes: '욕실 올수리 욕조 그대로' }), 'bathroom') === null,
    '원문 욕조 그대로는 포함 답이 아니다');
  ok(extrasKnown(kitBase({ notes: '싱크대 교체 후드 기존 사용' }), 'kitchen') === null,
    '원문 후드 기존 사용은 포함 답이 아니다');
  ok(materialGradeKnown(bathBase({ notes: '욕실 올수리 고급 자재로' })) === 'high', '원문 고급 자재 답 인정');
  ok(materialGradeKnown({ ...bathBase(), bathroom: { ...bathBase().bathroom, premium: 'premium600' } }) === 'high',
    '600각 프리미엄 토글은 고급 등급 답 인정 (중복 질문 방지)');
  // 조건부 — 철거만 현장은 시공 부가공정·등급을 묻지 않는다
  const demo = { id: 'case-demo', trade: 'demolition', sizeValue: '30', sizeUnit: '평', notes: '30평 전체 철거' };
  ok(!wallpaperExtrasApplicable(demo) && !bathroomExtrasApplicable(demo)
    && !kitchenExtrasApplicable(demo) && !materialGradeApplicable(demo),
    '철거만 현장은 부가공정·등급 축 제외');
  // 욕실 방식 미답·도기만은 부가공정 제외 (방식 답이 먼저)
  const bathNoMethod = bathBase({ bathroom: { kans: 1, kansAnswered: true } });
  ok(!bathroomExtrasApplicable(bathNoMethod), '욕실 방식 미답이면 부가공정 제외');
  const bathFixture = bathBase({
    bathroom: { method: 'full', mode: 'fixtureOnly', methodAnswered: true, includeAnswered: true, kans: 1, kansAnswered: true },
  });
  ok(!bathroomExtrasApplicable(bathFixture), '도기만이면 부가공정 제외');
}

// 2. 가견적 비차단·최종만 차단 + 우회 출구
{
  const c = wpBase();
  const calc = computeEstimate(structuredClone(c));
  ok(calc.identifyComplete === false && calc.clientPrice > 0
    && calc.estimateStage?.key === 'tentative', '미답이어도 확인 전 가견적 금액은 나간다');
  ok(docGate(c, calc, 'quote', quoteText(buildQuote(c, calc), calc)).ok === true, '가견적 발송은 막지 않는다');
  const fin = { ...c, finalQuote: true };
  ok(docGate(fin, calc, 'quote', quoteText(buildQuote(fin, calc), calc)).ok === false, '최종 발송만 차단');
  const bypass = { ...fin, gateBypass: makeGateBypass(fin, calc, '손님이 급해 부가공정 확인 전 발송') };
  ok(docGate(bypass, calc, 'quote', quoteText(buildQuote(bypass, calc), calc)).ok === true,
    '사유 우회 기록으로 최종 열림 (소프트 게이트)');
}

// 3. 금액 불변 핀 + 섀도 수치 (가격 반영 아님, 기존 단가 대입)
{
  ok(price(wpBase()) === 215 && price(answeredWp()) === 215, '금액 핀 도배 24평 215만, 답해도 불변');
  ok(price(bathBase()) === 389, '금액 핀 욕실 1칸 389만');
  let b = applyConstructionPatch(bathBase(), 'bathExtras:booth-tub-zentai');
  b = applyConstructionPatch(b, 'materialGrade:high');
  ok(price(b) === 389, '욕실 부가공정·고급 등급 답해도 금액 불변');
  ok(price(kitBase()) === 358, '금액 핀 주방 3.2m 358만');
  let k = applyConstructionPatch(kitBase(), 'kitchenExtras:hood-wallTile');
  k = applyConstructionPatch(k, 'materialGrade:basic');
  ok(price(k) === 358, '주방 부가공정 답해도 금액 불변');
  ok(price(applyConstructionPatch(wpBase(), 'wpExtras:unknown')) === 215, '모름이어도 금액 불변');
  // 섀도 도배 24평: 몰딩 52.8m(자재 26+목수 35=62) + 걸레받이 72m×0.65=47
  // + 보양 8 = 117만 과소 방향 (지금 금액에 셋 다 없음)
  const wpShadow = finishIdentifyShadow(answeredWp(), computeEstimate(structuredClone(wpBase())), DEFAULT_RATES);
  ok(wpShadow.wallpaper.diffMan === 117, '섀도 도배: 몰딩62+걸레받이47+보양8=+117만 과소 방향');
  ok(wpShadow.grade.answer === 'mid' && wpShadow.grade.diffMan === null
    && wpShadow.grade.unquantified.length === 1, '섀도 등급: 도배 등급 차이는 단가 없어 미정량 명시');
  // 섀도 욕실: 부스(40+16)+욕조(30+16)=102, 젠다이 미정량, 고급 등급은
  // 프리미엄 기존 차이 칸당 273만 (타일50+도기95+부자재15+노무113)
  const bathShadow = finishIdentifyShadow(b, computeEstimate(structuredClone(bathBase())), DEFAULT_RATES);
  ok(bathShadow.bathroom.diffMan === 102 && bathShadow.bathroom.unquantified.join() === '젠다이',
    '섀도 욕실: 부스56+욕조46=+102만, 젠다이 미정량');
  ok(bathShadow.grade.diffMan === 273, '섀도 등급: 고급인데 프리미엄 미반영이면 +273만/칸 과소 방향');
  const premiumBasic = finishIdentifyShadow(
    applyConstructionPatch(
      { ...bathBase(), bathroom: { ...bathBase().bathroom, premium: 'premium600' } },
      'materialGrade:basic'),
    computeEstimate(structuredClone(bathBase())), DEFAULT_RATES);
  ok(premiumBasic.grade.diffMan === -273, '섀도 등급 반대 방향: 기본인데 프리미엄 반영이면 -273만 과대 방향');
  // 섀도 주방: 후드23+벽타일92, 상판은 싱크대 가격에 이미 포함(51)이라
  // 포함 답이 아니면 과대 방향으로 빠진다 → 23+92-51=64
  const kitShadow = finishIdentifyShadow(k, computeEstimate(structuredClone(kitBase())), DEFAULT_RATES);
  ok(kitShadow.kitchen.diffMan === 64, '섀도 주방: 후드23+벽타일92-상판51=+64만');
  const counterOnly = finishIdentifyShadow(
    applyConstructionPatch(kitBase(), 'kitchenExtras:countertop'),
    computeEstimate(structuredClone(kitBase())), DEFAULT_RATES);
  ok(counterOnly.kitchen.diffMan === 0, '섀도 주방: 상판 포함 답은 이미 금액에 있어 차이 0');
  const noneShadow = finishIdentifyShadow(
    applyConstructionPatch(wpBase(), 'wpExtras:none'),
    computeEstimate(structuredClone(wpBase())), DEFAULT_RATES);
  ok(noneShadow.wallpaper.diffMan === 0, '섀도 반대 방향: 부가공정 없음이면 현행 가정과 같아 차이 0');
}

// 4. 패치·되돌리기·배치 (답사 전용 — 가견적 탭 질문 없음)
{
  ok(Object.keys(constructionPatch(wpBase(), 'wpExtras:round')).length === 0, '없는 부가공정 거부');
  ok(Object.keys(constructionPatch(wpBase(), 'wpExtras:molding-molding')).length === 0, '중복 항목 거부');
  ok(Object.keys(constructionPatch(wpBase(), 'materialGrade:luxury')).length === 0, '없는 등급 거부');
  const reset = resetConstructionAnswer(answeredWp(), 'wallpaperExtras');
  ok(reset.wallpaper.extrasAnswered === false && reset.wallpaper.extras.length === 0, '답한 것 바꾸기로 부가공정 초기화');
  const resetGrade = resetConstructionAnswer(answeredWp(), 'materialGrade');
  ok(resetGrade.survey.materialGrade === '' && resetGrade.survey.materialGradeAnswered === false,
    '답한 것 바꾸기로 등급 초기화');
  ok(!src('../src/components/tabs/EstimateTab.jsx').includes('wpExtras:'), '가견적 탭에 부가공정 질문 없음');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(survey.includes("extrasRow('wallpaperExtras'") && survey.includes("extrasRow('bathroomExtras'")
    && survey.includes("extrasRow('kitchenExtras'") && survey.includes("act('materialGrade'"),
    '답사 탭에 부가공정·등급 행 배선');
}

// 5. 퍼널 기록 — 추측 인정+기록, 값 분포, 스냅샷 무답·조건부 처리
{
  ok(funnelValue('answered', true) === 'guessed', '추측 토글 답은 guessed로 기록');
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: 'case-wp', axis: 'wallpaperExtras', trade: 'wallpaper',
    value: 'guessed', answer: 'wpExtras:molding-baseboard', stage: 'survey', amountMan: 215,
  });
  ok(ev.answer === 'wpExtras:molding-baseboard' && ev.value === 'guessed', '퍼널 이벤트에 부가공정 답·추측 보존');
  let c = answeredWp();
  c = { ...c, ...funnelCasePatch(c, ev) };
  ok(c.identifyFunnel.axes.wallpaperExtras.answer === 'wpExtras:molding-baseboard'
    && c.identifyFunnel.axes.wallpaperExtras.status === 'guessed', '현장 미러에 부가공정·추측 보존');
  ok(computeEstimate(structuredClone(c)).identifyComplete === true, '추측 답도 완료 인정 (기록으로 분리)');
  const agg = funnelAggregate([
    { type: 'identify', id: 'e1', caseId: 'c1', axis: 'wallpaperExtras', value: 'answered', answer: 'wpExtras:none' },
    { type: 'identify', id: 'e2', caseId: 'c2', axis: 'wallpaperExtras', value: 'guessed', answer: 'wpExtras:molding-baseboard' },
    { type: 'identify', id: 'e3', caseId: 'c3', axis: 'wallpaperExtras', value: 'unknown', answer: 'wpExtras:unknown' },
    { type: 'identify', id: 'e4', caseId: 'c4', axis: 'wallpaperExtras', value: 'skipped' },
    { type: 'identify', id: 'g1', caseId: 'c1', axis: 'materialGrade', value: 'answered', answer: 'materialGrade:high' },
    { type: 'identify', id: 'g2', caseId: 'c2', axis: 'materialGrade', value: 'answered', answer: 'materialGrade:basic' },
  ]);
  ok(agg.wallpaperExtras.total === 4 && agg.wallpaperExtras.answerRate === 50
    && agg.wallpaperExtras.answers['wpExtras:molding-baseboard'] === 1, '퍼널 집계: 부가공정 응답률·답 분포');
  ok(agg.materialGrade.answers['materialGrade:high'] === 1, '퍼널 집계: 등급 답 분포');
  ok(funnelCaseAggregate([c]).wallpaperExtras.answers['wpExtras:molding-baseboard'] === 1, '미러 집계에서도 부가공정 답 분포');
  const snap = funnelSnapshotEvent({
    c: wpBase(), trade: 'wallpaper', identifyMissing: ['도배 부가공정', '자재 등급'], amountMan: 215,
  });
  ok(snap.axes.wallpaperExtras === 'skipped' && snap.axes.materialGrade === 'skipped',
    '발송 스냅샷: 무답은 skipped');
  const snapGuessed = funnelSnapshotEvent({ c, trade: 'wallpaper', identifyComplete: true, amountMan: 215 });
  ok(snapGuessed.axes.wallpaperExtras === 'guessed', '발송 스냅샷: 추측 완료는 guessed로 남음');
  const snapDemo = funnelSnapshotEvent({
    c: { id: 'case-demo', trade: 'demolition', notes: '30평 전체 철거' },
    trade: 'demolition', identifyMissing: [], amountMan: 267,
  });
  ok(!('wallpaperExtras' in snapDemo.axes) && !('materialGrade' in snapDemo.axes),
    '발송 스냅샷: 철거만 현장은 부가공정·등급 기대 축 없음');
}

// 6. 저장·백업·병합 합집합 보존
{
  let c = answeredWp();
  const ev = normalizeFunnelEvent({
    type: 'identify', caseId: c.id, axis: 'wallpaperExtras', value: 'answered',
    answer: 'wpExtras:molding-baseboard-protect', stage: 'survey',
  });
  c = { ...c, ...funnelCasePatch(c, ev) };
  const sanitized = sanitizeStoredCase(structuredClone(c));
  ok(sanitized.wallpaper.extras.join() === 'molding,baseboard,protect'
    && sanitized.wallpaper.extrasAnswered === true
    && sanitized.survey.materialGrade === 'mid' && sanitized.survey.materialGradeAnswered === true,
    '저장 정화에서 부가공정·등급 필드 보존');
  const broken = sanitizeStoredCase({
    ...structuredClone(c),
    wallpaper: { ...c.wallpaper, extras: ['깨진값'] },
    survey: { ...c.survey, materialGrade: '깨진값' },
  });
  ok(broken.wallpaper.extras.length === 0
    && broken.survey.materialGrade === '' && broken.survey.materialGradeAnswered === false,
    '깨진 값은 미답으로 정화 (다시 묻는다)');
  const backup = buildBackup({ cases: [structuredClone(c)], settings: {} });
  ok(backup.cases[0].wallpaper.extras.join() === 'molding,baseboard,protect'
    && backup.cases[0].identifyFunnel.axes.wallpaperExtras.answer === 'wpExtras:molding-baseboard-protect'
    && backupHasSecrets(backup) === false, '백업 파일에 부가공정·미러 보존');
  // 병합 합집합: 오래된 본이 미답(false 기본값 포함)이어도 다른 쪽 답이 채워진다
  const other = { ...structuredClone(c), updatedAt: '2026-12-23T10:00:00.000Z' };
  const chosenBlank = {
    ...structuredClone(c), notes: '다른 메모', updatedAt: '2026-12-23T09:00:00.000Z',
    wallpaper: { ...c.wallpaper, extras: [], extrasAnswered: false, extrasUnknown: false },
    survey: { ...c.survey, materialGrade: '', materialGradeAnswered: false, materialGradeUnknown: false },
    identifyFunnel: undefined,
  };
  const merged = applyMerge([chosenBlank], [other]);
  ok(merged[0].wallpaper.extras.join() === 'molding,baseboard,protect'
    && merged[0].wallpaper.extrasAnswered === true
    && merged[0].survey.materialGrade === 'mid' && merged[0].survey.materialGradeAnswered === true,
    '병합 합집합: 다른 쪽 부가공정·등급 답이 채워짐');
  ok(merged[0].identifyFunnel?.axes?.wallpaperExtras?.answer === 'wpExtras:molding-baseboard-protect',
    '병합 합집합: 퍼널 미러 축 보존');
  ok(price(merged[0]) === price(c), '병합 후에도 금액 이중합산·변화 없음');
}

console.log(`\naccuracy-identify-finish-v568: ${n} checks passed`);
