// 식별 완료 판정 단일 표 (라운드66, crossreview-r66 P0-1·P0-2)
// 질문 생성·완료 판정·안전선 초록·최종 게이트가 같은 축 목록을 본다.
// 핵심 수정: 복합·부분 철거도 c에 저장된 답을 직접 읽는다(intervalFacts는
// 단독 철거 비부분 경로에서만 채워져 복합 답이 판정에 닿지 않았다).
// 전용 질문이 없는 공종은 '현장 조건' 확인 없이는 최종 확정으로 보지 않는다.
import { resolvePlace } from './place.js';
import { assessAsbestos } from './asbestos.js';
import { kitchenDemoOnly } from './scope.js';
import {
  sharedDemolitionApplicable, sharedKitchenDemolitionApplicable, effectiveBathroomMode,
  bathroomKansKnown, wallpaperRoomsKnown, wallpaperCeilingKnown,
  kitchenShapeKnown, kitchenShapeApplicable,
  demolitionLaborKnown, wasteVehiclesKnown, wasteCharacterKnown,
  demolitionWallKnown, demolitionFinishKnown,
  demolitionWallApplicable, demolitionFinishApplicable,
  extrasKnown, materialGradeKnown,
  wallpaperExtrasApplicable, bathroomExtrasApplicable,
  kitchenExtrasApplicable, materialGradeApplicable,
} from './construction.js';
import { normalizeNumerals } from './engine/text.js';

// 전용 식별 축이 없어 현장 조건 확인으로 대신하는 공종
export const SITE_CONDITION_TRADES = [
  'tilewaterproof', 'plaster', 'film', 'window', 'carpentry', 'electric',
  'plumbing', 'groundwork', 'waste', 'labor', 'repair', 'custom',
  // 복합 하위 공종 도장·현관도 전용 질문이 없다 — 예전에는 이 둘만 켜면
  // 아무 확인 없이 식별 완료(최종 가능)로 굳었다 (라운드127)
  'paint', 'entrance',
];

export function identifyMissingAxes(c, {
  trade = c?.trade,
  sizeUnknown = false,
  sizeVal = Number(c?.sizeValue) || 0,
  sizeUnit = c?.sizeUnit || '',
  partialDemolition = false,
} = {}) {
  const missing = [];
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const has = (t) => trade === t || scopes.includes(t);
  const notesText = `${c?.notes || ''} ${c?.rawInput || ''}`;

  if (sizeUnknown) missing.push('규모');
  if (trade === 'unclassified') missing.push('공종 확인');
  if (trade === 'combined' && !scopes.length) missing.push('공종 범위');

  if (has('demolition') && !partialDemolition) {
    const place = resolvePlace(c);
    if (c?.demolition?.scopeConfirmed !== true) missing.push('철거 범위');
    if (!(c?.survey?.wasteIncluded === true || c?.survey?.wasteExcluded === true)) missing.push('폐기물 책임');
    if (place.kind === 'unknown') missing.push('장소');
    const pyung = sizeUnit === '평' ? sizeVal : sizeUnit === '㎡' ? sizeVal / 3.305785 : 0;
    const subsidyNeeded = !place.isResidential && place.kind !== 'unknown'
      && place.isCommercial && (pyung >= 20 || /원상복구|원복|폐업|지원금/.test(notesText));
    if (subsidyNeeded && !['gross', 'net', 'none'].includes(c?.survey?.subsidyBasis)) missing.push('지원금');
    const baselineNeeded = !(c?.demolition?.scopeConfirmed === true
      && ['fixture', 'finish', 'strip', 'partial'].includes(c?.demolition?.scopeKind))
      && ((c?.demolition?.scopeKind === 'restore' && c?.demolition?.scopeConfirmed === true)
        || /원상복구|원복/.test(notesText));
    if (baselineNeeded && !['fixture', 'finish'].includes(c?.demolition?.restoreBaseline)) missing.push('원복 기준선');
    // 운반 조건 (P1-8): 층수·엘베를 모르면 양중비가 빠진 금액이 최종이 된다.
    const lift = c?.lifting || {};
    if (!['yes', 'no'].includes(lift.elevator) && !(Number(lift.floor) > 0) && !/\d+\s*층/.test(notesText)) {
      missing.push('운반 조건');
    }
    // 석면 (P0-5): 기관조사 대상 의심이면 조사 완료 확인 전 최종 확정 금지.
    const asb = assessAsbestos(c?.asbestos || {});
    if (asb.suspected && asb.agencyRequired === true && c?.asbestos?.surveyDone !== true) {
      missing.push('석면 조사');
    }
    // 기간 (정확도 3단계 승격): DB 최강 설명변수(1일형 MAPE 77.2% vs 3일+
    // 24.5%)인데 필수 축에 없어 기간 미답인 채 식별완료·초록이 떴다.
    // 게이트만 바꾼다 — 가격 반영(calibrationVersion≥3 조건 포함)은 현행 유지.
    // 답 인정: 하루/이틀/며칠 선택 또는 예상일수 입력. '모르겠어요'(unknown)와
    // 무답은 미완료로 두고, 최종 발송은 사유 우회 기록으로만 연다(소프트 게이트).
    // 추측으로 고른 답도 값 자체는 답으로 인정한다 — 추측 여부는 퍼널
    // 스냅샷(guessed)에 남아 사후 분리 측정이 가능하다.
    // 부분철거는 이 블록 전체가 제외되는 현행 구조를 따른다(품목이 가격을 정하고
    // 기간 분기 가격 로직도 부분철거에는 닿지 않는다).
    const durationAnswered = ['oneDay', 'twoDay', 'multiDay'].includes(c?.demolition?.durationKind)
      || Number(c?.demolition?.expectedDays) > 0;
    if (!durationAnswered) missing.push('기간');
    // 품수·차량·성상 (정확도 착수 3탄) — 기간 축 전례: 가견적 비차단,
    // 최종만 차단, 무답·모름 미완료, 추측 답 인정(퍼널 guessed 분리).
    // 가격 반영 없음(섀도 보고 후 Don 결정). 폐기물을 손님이 치우면
    // 차량·성상은 우리 금액 변수가 아니라 묻지 않는다(조건부 분기).
    if (!(demolitionLaborKnown(c).manDays > 0)) missing.push('철거 품수');
    if (c?.survey?.wasteExcluded !== true) {
      if (!(wasteVehiclesKnown(c) > 0)) missing.push('폐기물 차량');
      if (!wasteCharacterKnown(c)) missing.push('폐기물 성상');
    }
    // 벽·마감 (정확도 착수 4탄, 물량 축) — 같은 전례: 답사 전용, 가견적
    // 비차단, 무답·모름은 최종만 차단, 추측 답 인정(퍼널 guessed 분리),
    // 가격 반영 없음. 범위 조건부라 집기만·범위 미확정에서는 묻지 않고,
    // 부분철거는 이 블록 전체 제외 구조를 따른다(품목이 물량을 정한다).
    if (demolitionWallApplicable(c) && !demolitionWallKnown(c)) missing.push('벽 종류');
    if (demolitionFinishApplicable(c) && !demolitionFinishKnown(c)) missing.push('마감재');
  }

  const wallpaperReal = scopes.includes('wallpaper')
    || (trade === 'wallpaper' && /도배|벽지|실크|합지/.test(notesText));
  if (wallpaperReal && c?.wallpaper?.baseTierAnswered !== true) missing.push('도배 바탕');
  // 규모 축 (정확도 착수 2탄) — 기간 축 전례: 가견적은 막지 않고 최종만
  // 막는다. 무답·모름은 미완료, 추측 답은 값 자체를 인정한다(퍼널 guessed
  // 기록으로 사후 분리). 질문은 답사 단계에만 둔다(가견적 꼭 질문 부담).
  // 가격 계수·반영은 무변경 — 기록·표시까지만, 반영은 섀도 보고 후 결정.
  if (wallpaperReal && !(wallpaperRoomsKnown(c) > 0)) missing.push('도배 방 개수');
  if (wallpaperReal && !wallpaperCeilingKnown(c)) missing.push('도배 천장');
  const floorReal = scopes.includes('floor')
    || (trade === 'wallpaper' && /장판|마루|데코타일/.test(notesText));
  if (floorReal && c?.survey?.floorBaseAnswered !== true
    && !/걸레받이|수평\s*보수|바닥\s*수평/.test(notesText)) missing.push('장판 바탕·수평');
  if (has('bathroom') && c?.bathroom?.methodAnswered !== true) missing.push('욕실 방식');
  // 라운드74: 방식만 답하고 포함 범위(철거·폐기/방수/폐기물 반출)를 확인하지
  // 않으면 기본 포함 계산이 최종으로 굳는다 — 과대(안 하는 방수·철거 포함)와
  // 과소(별도인 줄 알았는데 포함) 둘 다 돈 사고라 완료 판정에 연결한다.
  // 방식 미답이면 방식 질문이 먼저라 포함 축은 방식 답 뒤에 뜬다.
  if (has('bathroom') && c?.bathroom?.methodAnswered === true
    && c?.bathroom?.includeAnswered !== true) missing.push('욕실 포함 범위');
  // 칸수 — 면적 축(선택 입력)과 달리 규모 자체라 최종 게이트에 넣는다.
  // 단독 도기는 개수가 규모라 제외. 규모(칸)·원문에 이미 있으면 답 인정.
  if (has('bathroom') && effectiveBathroomMode(c) !== 'singleFixture'
    && !(bathroomKansKnown(c, { sizeVal, sizeUnit }) > 0)) missing.push('욕실 칸수');

  if (has('kitchen') && !kitchenDemoOnly(c)) {
    const notesN = normalizeNumerals(notesText);
    const lengthKnown = (c?.kitchen?.lengthAnswered === true && Number(c?.kitchen?.lengthM) > 0)
      || (trade === 'kitchen' && sizeUnit === 'm' && sizeVal > 0 && c?.sizeEstimated !== true)
      || /(?:싱크대|주방)[^,.]{0,12}?(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/.test(notesN);
    if (!lengthKnown) missing.push('주방 길이');
    // 형태 — 길이가 같아도 상판·수납 구성이 달라 과대 꼬리를 만든다.
    if (kitchenShapeApplicable(c, trade) && !kitchenShapeKnown(c)) missing.push('주방 형태');
  }
  if (sharedDemolitionApplicable(c, trade)
    && !['included', 'separate'].includes(c?.bathroom?.sharedDemolition)) missing.push('욕실 철거 겹침');
  if (sharedKitchenDemolitionApplicable(c, trade)
    && !['included', 'separate'].includes(c?.kitchen?.sharedDemolition)) missing.push('싱크대 철거 겹침');

  // 부가공정·등급 (정확도 착수 5탄) — 같은 전례: 답사 전용, 가견적
  // 비차단, 무답·모름은 최종만 차단, 추측 답 인정(퍼널 guessed 분리),
  // 가격 반영 없음. 공종 조건부라 해당 공종이 아니면 묻지 않는다.
  // 욕실 덧방·방수 포함·도배 바탕·600각은 기존 축이 담당해 중복 제외.
  if (wallpaperExtrasApplicable(c, trade) && !extrasKnown(c, 'wallpaper')) missing.push('도배 부가공정');
  if (bathroomExtrasApplicable(c, trade) && !extrasKnown(c, 'bathroom')) missing.push('욕실 부가공정');
  if (kitchenExtrasApplicable(c, trade) && !extrasKnown(c, 'kitchen')) missing.push('주방 부가공정');
  if (materialGradeApplicable(c, trade) && !materialGradeKnown(c)) missing.push('자재 등급');

  // 전용 축 없는 공종·복합 하위 공종: 현장 조건 확인 전에는 거짓 완료 금지 (P0-2)
  const needsSiteCondition = SITE_CONDITION_TRADES.includes(trade)
    || scopes.some((s) => SITE_CONDITION_TRADES.includes(s) || String(s).startsWith('x:'));
  if (needsSiteCondition && c?.survey?.siteConditionAnswered !== true) missing.push('현장 조건');

  return [...new Set(missing)];
}

export function asbestosGateBlocked(c, trade = c?.trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  if (!(trade === 'demolition' || scopes.includes('demolition'))) return false;
  const asb = assessAsbestos(c?.asbestos || {});
  return asb.suspected && asb.agencyRequired === true && c?.asbestos?.surveyDone !== true;
}
