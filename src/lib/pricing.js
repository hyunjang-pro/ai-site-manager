// 견적 엔진 — 경북 철거·인테리어 실무 단가 (단위: 만원)
// 검증된 4개 기준 견적(15평 철거 374 / 24평 도배·장판 324 / 욕실 1칸 454 / 주방 3.2m 325)의
// 원가 구조와 "손님 가격 = 원가 ÷ (1 − 마진율)" 공식을 그대로 모듈화했다.
import { TRADES, HARD_DETAILS, hasInteriorStyle, workTypeLabel } from './constants.js';
import { ratesOf, getRate } from './rates.js';
import { MATERIAL_RATES, RATE_BOOK, axisAmount, segmentFactorFor, bathroomAreaFactors } from './engine/rate-book.js';
import { createLedger, axisOf, AXES } from './engine/ledger.js';
import { siteSurchargeLines } from './engine/surcharge.js';
import { wasteVehicle, wasteQuoteMan, WASTE_QUOTE_MARGIN, compositionWaste, wasteVehicleCount } from './waste.js';
import { partialPlan, partialOf } from './partial.js';
import { resolveSurvey } from './site.js';
import { materialSetFor } from './materials.js';
import { detailRowsFor, detailTotals } from './details.js';
import { bathroomDemoOnly, kitchenDemoOnly, isDemoOnlyText } from './scope.js';
import { estimateWorkDays } from './schedule.js';
import { marketSanity, marketPosition, marketWhy } from './engine/sanity.js';
import { stripConditionText } from './engine/labels.js';
import { stripNegatedScope, wholeScopeAdditive, wholeScopeFinishAdditive, normalizeNumerals } from './engine/text.js';
import { paidOf, parseManwonInput } from './payments.js';
import { computeLifting, needsLadder } from './engine/lifting.js';
import { estimateInterval } from './engine/interval.js';
import { josa } from './josa.js';
import { resolvePlace } from './place.js';
import { isFixtureOnlyText, isTileOnlyText, isCounterOnlyText, effectiveBathroomMode, singleFixtureOf, singleBathItemOf, sharedDemolitionApplicable, sharedKitchenDemolitionApplicable } from './construction.js';
import { processPlan } from './process.js';
import { customerQuestions, siteChecklist, estimateStage } from './identifyStage.js';
import { identifyMissingAxes } from './identifyAxes.js';
import { baseIncludedInfo, baseIncludedLabel } from './baseIncluded.js';
export { computeLifting, needsLadder };

export const MAN = 10000; // 원 → 만원
// 라운드121 입력 경계 — 가족 현장 규모를 넘는 값은 오입력으로 보고 돈 계산에서 자른다.
export const MAX_SCHEDULE_DAYS = 90;
export const MAX_PLAN_PEOPLE = 50;
export const MAX_PLAN_WAGE_MAN = 200; // 일당 만원 단위 (원 단위 250000 오입력 차단)
export const MAX_LINE_MAN = 10000; // 줄 하나 1억원 상한 (추가 작업 줄과 동일)
export { MATERIAL_RATES }; // 단가표는 engine/rate-book.js 한 곳에 있다

// 직종 일당 × 작업일수. '하루 처리량(perDay)'은 지금 단가 수준이 그대로 유지되게 잡은 값이다.
function crewLabor(rates, role, fallbackRate, quantity, perDay, minDays = 0.5) {
  const rate = getRate(rates, ['labor', role], fallbackRate);
  const days = Math.max(minDays, Math.min(30, Math.round((quantity / Math.max(0.1, perDay)) * 10) / 10));
  return { rate, days, cost: Math.round(days * rate) };
}

// 직종을 지목해 사람만 보내는 요청("타일공 2명 3일")은 기능공 청구가로 보낸다.
function laborChargeOf(rates, notes) {
  const skilled = /타일공|목수|미장공|용접공|설비공|전기공|도배공|기공|철거공/.test(notes || '');
  return getRate(rates, skilled ? ['laborSupply', 'chargeSkilled'] : ['laborSupply', 'charge'], skilled ? 32 : 26);
}

// 라운드561: 부른 금액·직접 지정가가 '300만원'·'삼백만원'·'3,000,000원' 문자열로
// 오면(병합·백업 불러오기처럼 저장 정화를 거치지 않은 경로) Number()가 NaN이라
// 조용히 앱 계산가로 되돌아갔다 — 손님께 부른 500만이 311만으로 나가는 과소 발송.
// 0·음수도 '안 부른 것'으로 본다(0원 견적 차단, 저장 정화와 같은 규칙).
function manwonAmountOf(raw) {
  // 라운드753: [300]·true 같은 깨진 타입이 Number()로 금액이 되지 않게 한다.
  if (typeof raw !== 'number' && typeof raw !== 'string') return null;
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  // 라운드743: '0x10'·'1e2' 같은 진법·지수 표기가 16만·100만으로 읽혀
  // 부른 금액이 조용히 바뀌던 경로를 막는다 — 만원 금액은 십진 표기만 받는다.
  if (typeof raw === 'string' && (/^[+-]?0[xXbBoO]/.test(raw.trim()) || /^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(raw.trim()))) return null;
  // 라운드666: 쉼표 원 단위('3,000,000')가 NaN으로 버려져 앱 계산가로 돌아갔다.
  if (typeof raw === 'string' && (/[억천만백십일이삼사오육칠팔구원]/.test(raw) || /^\s*[\d,]+\s*$/.test(raw) && raw.includes(','))) {
    const parsed = parseManwonInput(raw);
    return parsed.ok && parsed.amount > 0 ? Math.round(parsed.amount) : null;
  }
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(Math.min(n, 1000000)) : null;
}

export function toNum(v, fallback = 0) {
  const n = parseFloat(v);
  // 1e308 같은 깨진 값이 곱셈을 거쳐 Infinity 견적이 되지 않게 크기를 자른다
  return Number.isFinite(n) ? Math.min(1e7, Math.max(-1e7, n)) : fallback;
}

// 금액 한 줄이 비유한·과대값이어도 합계 전체가 Infinity/NaN이 되지 않게
export function finiteMan(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1e7, Math.max(-1e7, n)) : fallback;
}

// 라운드621~623: 저장 정화를 거치지 않은 경로(병합·백업 불러오기)로 온
// 수량·인원·일수·단가 문자열('2개·2명·3일·10만원')을 0으로 읽지 않는다.
export function qtyNum(v) {
  // 라운드753: 줄 편집·추가 작업 수량의 진법·지수 표기('0x10'·'1e2')와
  // 깨진 타입([30]·true)이 금액으로 읽히지 않게 한다.
  if (typeof v !== 'number' && typeof v !== 'string') return 0;
  if (typeof v === 'string' && /^[+-]?(?:0[xXbBoO][0-9a-fA-F]+|\d+(?:\.\d+)?[eE][+-]?\d+)$/.test(v.trim())) return 0;
  if (typeof v === 'string') {
    const t = v.trim();
    const m = t.match(/^(\d+(?:\.\d+)?)\s*(?:개|명|일|대|칸|㎡|m2|평|m|회|박스)?$/i);
    if (m) return Number(m[1]);
    if (/[억천만백십일이삼사오육칠팔구원]/.test(t)) {
      const parsed = parseManwonInput(t);
      return parsed.ok ? parsed.amount : 0;
    }
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// 수금 비율 입력 정규화 (라운드223) — 계산은 0~100%로 자르는데 화면에는
// 999%가 그대로 보여 표시와 금액 근거가 어긋났다. 입력 단계에서 같은 범위로
// 맞춘다. 빈 값은 미입력('') 유지, 소수 첫째 자리까지(합계 표시와 동일),
// '30.'처럼 소수점을 막 찍은 중간 상태는 그대로 둔다.
export function clampPlanPercentInput(raw) {
  const parts = String(raw ?? '').replace(/[^\d.]/g, '').split('.');
  const cleaned = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join('')}` : parts[0];
  if (!cleaned || cleaned === '.') return '';
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return '';
  if (cleaned.endsWith('.') && n <= 100) return cleaned;
  return String(Math.round(Math.min(100, Math.max(0, n)) * 10) / 10);
}

// 기록 금액 입력 정규화 (라운드247) — 기록 저장은 상한(일당 200만·실비
// 10,000만 등)으로 조용히 자르는데 입력 칸에는 그보다 큰 값이 그대로 보여
// 표시와 기록 금액이 어긋났다. 입력 단계에서 같은 상한으로 맞춘다.
// 빈 값은 미입력('') 유지, 소수 첫째 자리까지, 중간 소수점은 그대로 둔다.
export function clampManInput(raw, max) {
  const cap = Number(max) > 0 ? Number(max) : 10000;
  // 라운드543: '2천만원·삼십만원'을 붙여 넣으면 숫자만 남아 2만·0으로 깎였다.
  if (typeof raw === 'string' && (/[억천만백십일이삼사오육칠팔구원]/.test(raw) || /^\s*[\d,]+\s*$/.test(raw) && raw.includes(','))) {
    const parsed = parseManwonInput(raw);
    return parsed.ok ? String(Math.round(Math.min(cap, parsed.amount) * 10) / 10) : '';
  }
  const parts = String(raw ?? '').replace(/[^\d.]/g, '').split('.');
  const cleaned = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join('')}` : parts[0];
  if (!cleaned || cleaned === '.') return '';
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return '';
  if (cleaned.endsWith('.') && n <= cap) return cleaned;
  return String(Math.round(Math.min(cap, Math.max(0, n)) * 10) / 10);
}

// 인원 입력 정규화 (라운드247) — 저장은 1~50명으로 자르는데 화면에는
// 100명이 그대로 보였다. 빈 값은 입력 중 상태로 유지한다.
// 라운드258: 거리 입력에 상한이 없어 9999km 오타가 교통비를 수백 배로
// 부풀렸다. 입력 단계에서 0~500km로 정규화해 표시와 계산을 일치시킨다.
export function clampDistanceInput(raw, max = 500) {
  const cleaned = String(raw ?? '').replace(/[^\d.]/g, '');
  if (!cleaned) return '';
  const parts = cleaned.split('.');
  const joined = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const n = Number(joined);
  if (!Number.isFinite(n)) return '';
  if (n > max) return String(max);
  return joined.endsWith('.') ? joined : String(Math.round(n * 10) / 10);
}

export function clampCountInput(raw, max = 50) {
  const cleaned = String(raw ?? '').replace(/[^\d]/g, '');
  if (!cleaned) return '';
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return '';
  return String(Math.min(max, Math.max(0, Math.round(n))));
}

export function won(n) {
  // 만원 단위 숫자를 "1,234만원"으로
  if (!Number.isFinite(n)) return '0만원';
  return `${Math.round(n).toLocaleString('ko-KR')}만원`;
}

export function wonFull(manwon) {
  // 만원 → 원 단위 표기 (계약서·문자용). 라운드253: 깨진 값이 Infinity면
  // 'Infinity원'이 문서·문자에 그대로 나갔다 — won()처럼 유한값만 표시한다.
  const v = Number(manwon);
  const wonValue = Math.round((Number.isFinite(v) ? v : 0) * MAN);
  return `${wonValue.toLocaleString('ko-KR')}원`;
}

// 평 환산 (평수 강제 입력 없이 자유 단위를 내부 계산용으로만 환산)
// 규모를 안 적은 현장의 기본값.
// 예전에는 무엇이든 15평으로 잡아서 "데코타일 철거"(원룸 한 방)가 461만원,
// "화장실 하나"가 641만원처럼 부풀었다. 방·욕실·주방 같은 '한 공간' 요청은 작게 잡고,
// 매장·사무실처럼 건물 단위로 말한 요청만 15평을 쓴다.
export const SMALL_SCOPE_PYUNG = 6;

function defaultPyungOf(c, fallback = 15) {
  if (c?.scaleHint === 'room') return SMALL_SCOPE_PYUNG;
  return fallback;
}

// 라운드266: 평 환산을 거치지 않고 수량을 직접 곱하는 공종(창호 짝·주방 m·
// 욕실 칸·인력 명 등)은 상한이 없어 9999짝·9999m 오타가 수십억 견적이 됐다.
// 공종별 현실 상한으로 직접 수량을 자른다(정상 현장 값은 건드리지 않는다).
export const capQty = (v, max) => Math.min(max, Math.max(0, Number(v) || 0));

export function toPyung(sizeValue, sizeUnit, fallback = 15) {
  const v = toNum(sizeValue);
  if (!v || v <= 0) return fallback;
  switch (sizeUnit) {
    case '평':
      return Math.min(1000, v); // 99999평 같은 오타가 억 단위 견적이 되지 않게
    case '㎡':
      return Math.min(1000, Math.max(1, +(v / 3.3).toFixed(1)));
    // 라운드257: 평·㎡만 상한이 있고 칸·m·개·톤은 없어 9999칸 같은 오타가
    // 17,998평 견적으로 폭발했다. 모든 단위에 같은 상한(1000평)을 건다.
    case '칸':
      return Math.min(1000, +(v * 1.8).toFixed(1));
    case 'm':
      return Math.min(1000, +(v * 1.5).toFixed(1));
    case '개':
      return Math.min(1000, +(v * 1.2).toFixed(1));
    case '톤':
      return Math.min(1000, +(v * 4).toFixed(1));
    default:
      return fallback;
  }
}

// 손님 문서에 쓸 수 있게 내부 단가·원가·일당 표현을 걷어낸 문장.
// 예) "일용 인력 3명 × 2일 지원 (청구 26만/일 · 원가 19만/일 + 보험 2만)" → "일용 인력 3명 × 2일 지원"
export function clientSafeText(text) {
  let s = String(text || '');
  // 괄호 안에 금액·단가·원가가 들어간 부분은 통째로 제거
  s = s.replace(/\([^)]*(?:만|원가|청구|일당|단가|보험)[^)]*\)/g, ' ');
  // " · 타일 7.7만/㎡" 같은 단가 조각 제거
  s = s
    .split('·')
    .filter((part) => !/\d[\d.,]*\s*만\s*(\/|원|$)/.test(part.trim()))
    .join(' · ');
  return s
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/^[\s·]+|[\s·]+$/g, '')
    .trim();
}

export function sizeText(c) {
  if (!c) return '규모 미정';
  // 가정 규모(sizeEstimated)는 숫자가 남아 있어도 확정 규격처럼 표시하지 않는다 (라운드12).
  // 라운드12 전에 만든 현장은 sizeValue에 가정값(3.2m·1칸)이 그대로 저장돼 있다.
  // 라운드753: 단위 칸에 내부말·깨진 값이 들어가면 손님 문서 규모 줄에
  // 그대로 실렸다 — 아는 단위만 표시하고 음수 규모도 미정으로 본다.
  const UNITS = ['평', '㎡', 'm', '개소', '개', '톤', '칸', '명', '짝'];
  if (c.sizeEstimated === true || c.sizeUnit === '모름' || !(toNum(c.sizeValue) > 0) || !UNITS.includes(c.sizeUnit)) return '규모 미정(현장 확인 필요)';
  return `${toNum(c.sizeValue)}${c.sizeUnit}`;
}

function getTrade(c) {
  return TRADES[c?.trade] ? c.trade : 'unclassified';
}

// 현장 조건으로 자동 포함된 부대비용 + 사용자가 직접 켜고 끈 값 (site.js)
function surveyOn(c, id) {
  return !!resolveSurvey(c)[id];
}

// 체크한 항목의 금액을 현장에서 직접 고친 값(0원 허용)을 우선 쓴다.
function surveyAmount(c, id, fallback) {
  const raw = c?.surveyAmounts ? c.surveyAmounts[id] : undefined;
  if (raw === null || raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, MAX_LINE_MAN); // 라운드278: 답사 줄도 한 줄 1억원 상한 (예전 100억원)
}

// 디자인·자재 번역기에서 선택한 고난도 디테일의 할증률/공기
export function detailSurcharge(c) {
  // 체크한 마감 + 자유 입력(예: "아치 게이트, 라인조명") 모두 반영
  const rows = detailRowsFor(c?.design || {});
  const { rate, days } = detailTotals(rows);
  return { rows, rate, days };
}

export function computeEstimate(c, opts = {}) {
  const rawTrade = getTrade(c);
  // 앱이 자동으로 붙인 제목('24평 도배·장판')은 손님이 쓴 글이 아니다 — 판단은 손님 글(notes·rawInput)로만 한다.
  // 제목을 섞으면 '장판만'이라도 제목의 '도배'가 벽지 값을 붙여 견적이 이유 없이 올라간다.
  const notes = stripNegatedScope(`${c?.notes || ''} ${c?.rawInput || ''} ${c?.location || ''} ${c?.supplement || ''}`.toLowerCase()).text;
  // 손님이 쓴 말 — 정리본(rawInput)에는 앱이 붙인 '공종: 욕실 리모델링' 같은 요약이 섞여 있다.
  // "타일만 교체" 같은 판단은 손님 글(notes)로만 해야 한다 (정리본의 '리모델링' 때문에 올수리로 돌아가던 것)
  // 요청서의 부속·조건 칸('서비스 대상: 단독주택', '폐기물 처리 여부: 네')은 **공법을 정하는 말이 아니다** —
  // 그 글자를 지운 뒤에 읽는다 ('서비스 대상 단독주택' 하나로 10평 내부철거가 '건물 전체 해체'가 되던 것)
  const ownNotes = stripNegatedScope(stripConditionText(`${c?.notes || ''} ${c?.supplement || ''}`.toLowerCase().trim() || notes)).text;
  // 마감재 종류(실크·장판 두께·강마루·데코타일)도 손님 글로만 정한다.
  // 정리본의 '공종: 도배·장판'을 읽으면 '마루 20평'이 1.8T 장판이 되고, '도배만'에 장판이 붙는다.
  const finishNotes = ownNotes;
  // AI·캡처 사진으로 들어온 요청이 '철거·제거'만인데 복합 인테리어로 분류되면
  // 시공값(도배·타일·싱크대)이 붙어 1,000만원이 넘는다. 계산 단계에서 한 번 더 막는다.
  const removalOnly =
    !c?.fullInterior &&
    // 복합 세부 공종에 시공이 있으면 철거만으로 내리지 않는다 (라운드34:
    // '철거하고 몰딩까지'가 철거만으로 뒤집히던 것)
    !(Array.isArray(c?.subScopes) && c.subScopes.some((sc) => sc !== 'demolition' && !String(sc).startsWith('x:'))) &&
    ['combined', 'wallpaper', 'window', 'tilewaterproof'].includes(rawTrade) &&
    isDemoOnlyText(String(c?.notes || '').trim() || notes) &&
    // '철거 + 부지 정지'처럼 다른 공종이 같이 있는 현장은 복합 그대로 계산한다
    !/(정지|터파기|토목|굴삭|기초\s*(공사|타설)|성토|절토)/.test(notes);
  const trade = removalOnly ? 'demolition' : rawTrade;
  const info = TRADES[trade];
  const sizeVal = toNum(c?.sizeValue);
  const sizeUnit = c?.sizeUnit || info.defaultUnit;
  const rates = ratesOf(c); // 이 현장을 만들 때의 단가표(스냅샷)
  // 스타일·자재(등급)를 고르는 인테리어·마감 현장인지 — 철거·폐기물·기초·인력은 아니다
  const interiorStyle = hasInteriorStyle(c) && !removalOnly;
  const bathDemo = bathroomDemoOnly(c);
  const kitchenDemo = kitchenDemoOnly(c);
  const tradeLabel = bathDemo ? '욕실 철거' : kitchenDemo ? '주방 철거' : info.short;
  const items = [];

  let laborTotal = 0;
  let materialTotal = 0;
  let wasteTotal = 0;
  let equipTotal = 0;
  let crewDays = 0; // 총 연인원(명·일) — 교통비·식비를 여기에 곱한다
  let targetSummary = '';
  let smallJob = false; // 개수·품목 단위 소형 현장 — 최소 공사비 하한을 낮게 본다
  // 시세 검증(engine/sanity.js)에 넘길 현장 사실 — 공종 안에서만 알 수 있는 값들
  let demolitionKind = ''; // partial · finish · full · structural · restore
  let sanityKind = ''; // 욕실 demo/overlay/tileOnly, 주방 demo/counterOnly 등 scope별 밴드
  let demolitionUnits = 0; // 품목 철거일 때 품목 수 (시세 범위가 개수만큼 커진다)
  let wasteTons = 0;
  let wasteVehicleCost = 0;
  let wasteTicket = 0;
  let laborPeople = 0;
  let laborDaysN = 0;
  let laborCharge = 0;
  let workDays = 0; // 화면·문서가 같은 공사일수를 쓰게 한다
  let plannedCrew = null; // 추천 인원 × 일수 — '2명 1일'처럼 원가가 가장 적은 조합을 화면에 보여 준다
  let demolitionPyung = 0;
  let intervalFacts = {}; // 구간 추정 확인 질문 상태 (scope·파쇄·장소·폐기물)

  if (trade === 'demolition') {
    const partial = partialPlan(c, rates);
    if (partial) {
      // "간판 2개 철거"처럼 개수·품목 단위 현장 — 평수 전체 철거 단가를 쓰지 않는다.
      smallJob = true;
      demolitionKind = 'partial';
      demolitionUnits = (partial.info?.items || []).length || 1;
      laborTotal += partial.labor;
      wasteTotal += partial.waste;
      equipTotal += partial.equip;
      crewDays += partial.crewDays;
      partial.items.forEach((it) => items.push(it));
      targetSummary = `${!sizeVal || sizeUnit === '모름' ? '규모 미입력 — 현장 확인 필요 · ' : ''}${partial.summary}${partial.info.access === 'sky' ? ' (고소작업차 포함)' : ''}`;
      workDays = partial.days || 1;
      plannedCrew = partial.crewPlan || null;
    } else {
    const pyung = toPyung(sizeVal, sizeUnit, defaultPyungOf(c, 15));
    const scope = c?.demolition?.scope === 'partial' ? 'partial' : 'restore';    // '데코타일 철거'·'천장 텍스 철거'처럼 마감재 한 가지만 뜯는 현장은
    // 원상복구(천장·벽체·바닥 전부)와 인력·폐기물·장비가 다르다.
    const calibV2 = (c?.calibrationVersion || 1) >= 2;
    const calibV3 = (c?.calibrationVersion || 1) >= 3;
    const scopeKind = c?.demolition?.scopeKind || '';
    // 보정 v3 (라운드9): 기간 성격 확인 입력 — DB 102건에서 기간이 가장 강한 설명 변수였다
    // (1일 MAPE 77.2%/편향 +57.8% vs 3일+ 24.5%/-11.3%). '하루 마감형/이틀형/며칠 전체형'을
    // 확인 질문으로 받아 생산성·톤수·인원·일수 가정을 분기한다. 답이 없으면 v2와 같은 가정.
    const durationKind = calibV3 && ['oneDay', 'twoDay', 'multiDay'].includes(c?.demolition?.durationKind)
      ? c.demolition.durationKind : '';
    const expectedDays = calibV3 ? Math.min(30, Math.max(0, toNum(c?.demolition?.expectedDays))) : 0;
    const scopeConfirmed = c?.demolition?.scopeConfirmed === true;
    const finishOnly =
      scopeKind === 'finish' ||
      (/데코타일|텍스|장판|마루|벽지|도배|에폭시|몰딩|걸레받이|칠판|거울/.test(ownNotes) &&
      !/조적|콘크리트|철골|벽체|가벽|전체|원상복구|전부|올\s*철거/.test(ownNotes) &&
      // 마감재 얹힘 (라운드24): 전체철거에 장판·벽지 제거를 얹은 문장은 마감재만
      // 철거가 아니다 — 141만 과소 할인으로 뒤집지 않는다.
      !wholeScopeFinishAdditive(ownNotes) && !wholeScopeAdditive(ownNotes));
    // '올철거·전체 철거'는 마감재만이 아니라 천장·벽체·바닥을 다 뜯는 원상복구 현장이다
    const wholeStrip = /올\s*철거|전체\s*철거|전부\s*철거|원상복구/.test(ownNotes);
    const skilled = getRate(rates, ['labor', 'demolition'], 22);
    const helper = getRate(rates, ['labor', 'helper'], 17);
    // 집·건물을 통째로 뜯는 현장(구옥·단독주택·창고 전체 철거)은 ('빈집'은 공실 안내일 수 있어 구조 트리거에서 뺐다 — 라운드16, classify 확인 게이트) 마감 철거와 인력·폐기물 양이 다르다.
    // 앱이 붙인 분류 이름('상가·주택 철거')을 손님 글처럼 읽으면 평범한 상가 원상복구가 '건물 전체 해체'가 된다
    const structural =
      scopeKind === 'structural' ||
      /구옥|단독주택|건물\s*(철거|완파|해체)|건물\s*전체|건물째|집째|건물\s*통째|완파|지붕\s*철거/.test(ownNotes) ||
      (/(주택|단독|건물|창고|공장)/.test(ownNotes) && /전체\s*철거|전부\s*철거|철거\s*전체|해체/.test(ownNotes));
    const fixtureConfirmed = scopeKind === 'fixture' && scopeConfirmed; // 집기만 (라운드29 식별 축)
    const stripConfirmedEarly = (scopeKind === 'strip' || scopeKind === 'partial') && scopeConfirmed;
    // 뜯기만은 2명 팀 반일 단위 — 3명 팀 일 단위 올림이면 전체철거와 같은 값이 된다
    const helperCount = fixtureConfirmed ? 1 : finishOnly ? (c?.demolition?.bathIncluded || scopeKind === 'finish' ? 1 : 0) : stripConfirmedEarly ? 1 : pyung >= 12 ? 2 : 1;
    const crewSize = 1 + helperCount;
    // 인력(명·일) 기준으로 일수를 잡는다 — 2026 현장 기준 원상복구는 1인 1일 3.5평,
    // 순수 철거(마감만)는 4.5평, 마감재 한 가지만 뜯는 일은 8평,
    // 건물 전체 해체는 잔재 처리·장비 대기가 붙어 1인 1일 1.5평.
    // 예전 '평 ÷ 6일'은 24평을 4일×3명(연인원 12)으로 잡아 실제 2~3일 현장보다 인건비가 30~40% 부풀었다.
    // '뜯기만'(strip/partial 확인)은 복구까지(restoring)보다 가볍다 — 같은 값으로 계산하면
    // 순수 철거가 원복가로 나가고, 미확인 상태도 원복가처럼 보인다(fuzz P1).
    const stripConfirmed = (scopeKind === 'strip' || scopeKind === 'partial') && scopeConfirmed;
    // 기간 성격은 범위(scope)를 확정하지 않는다 — 범위를 확인한 현장에서는 범위 프로필이 이기고,
    // 기간은 인원·일수 배치에만 쓴다. 범위 미확인일 때만 기간 성격으로 가벼움/무거움을 가른다.
    const durationFinish = !scopeConfirmed && !structural && durationKind === 'oneDay' && !fixtureConfirmed;
    const durationStrip = !scopeConfirmed && !structural && durationKind === 'twoDay';
    const effFinish = finishOnly || durationFinish;
    const effStrip = stripConfirmed || durationStrip;
    demolitionKind = structural ? 'structural' : fixtureConfirmed ? 'fixture' : effFinish ? 'finish' : effStrip ? 'strip' : scopeKind === 'restore' || /원상복구|원복/.test(ownNotes) ? 'restore' : 'full'; // 밴드·구간은 말한 범위로, 인건비 하한은 확인했을 때만
    const prod = calibV2 ? RATE_BOOK.demolition.perManDayPyung : RATE_BOOK.demolition.perManDayPyungV1;
    const perManDay = structural ? prod.structural : fixtureConfirmed ? (prod.fixture || 10) : effFinish ? prod.finish : effStrip ? prod.strip : prod.restore;
    demolitionPyung = pyung;
    const manDays = pyung / perManDay;
    // v3 인원 배치: 고정 3명×정수일 올림(20평=24평 같은 값, 연인원 과다)을 버리고
    // 반일 단위에서 인건비가 가장 적은 인원×일수 조합을 고른다. 기간 답이 있으면 그 안에
    // 끝나는 조합만, '며칠형'이면 2일 이상 걸리는 조합만 후보로 둔다. 공간이 좁으면 인원 상한.
    let v3Crew = null;
    if (calibV3 && !structural) {
      const maxCrew = Math.min(6, Math.max(2, Math.ceil(pyung / 7))); // 올림 — 반올림이면 17→18평에서 인원이 늘어 원가가 떨어진다
      const minCrew = effFinish && !c?.demolition?.bathIncluded && pyung < 12 ? 1 : 2;
      // 예상 일수는 인원 배치에 쓰지 않는다 — 3일 이하는 기존 가격 유지, 4일+만 계수로 반영 (라운드13)
      const targetDays = durationKind === 'oneDay' ? 1 : durationKind === 'twoDay' ? 2 : 0;
      const cands = [];
      for (let crew = minCrew; crew <= maxCrew; crew += 1) {
        const d = Math.max(0.5, Math.ceil((manDays / crew) * 2) / 2);
        cands.push({ crew, days: d, cost: d * (skilled + helper * (crew - 1)) });
      }
      let pool = cands;
      if (targetDays > 0) {
        const within = cands.filter((x) => x.days <= targetDays);
        pool = within.length ? within : [cands.reduce((a, b) => (b.days < a.days ? b : a))];
      } else if (durationKind === 'multiDay') {
        const multi = cands.filter((x) => x.days >= 2);
        if (multi.length) pool = multi;
      } else {
        // 기간 미확인 — 너무 늘어지는 배치(2명 기준 일수 초과)는 후보에서 뺀다
        const cap = Math.max(1.5, Math.ceil(manDays / 2));
        const within = cands.filter((x) => x.days <= cap);
        if (within.length) pool = within;
      }
      v3Crew = pool.reduce((a, b) => (b.cost < a.cost || (b.cost === a.cost && b.days < a.days) ? b : a));
    }
    const effCrewSize = v3Crew ? v3Crew.crew : crewSize;
    const effHelperCount = effCrewSize - 1;
    const rawDays = manDays / crewSize;
    const days = v3Crew ? v3Crew.days : Math.max(finishOnly || stripConfirmed ? 0.5 : 1, Math.min(14, finishOnly || stripConfirmed ? Math.ceil(rawDays * 2) / 2 : Math.ceil(rawDays)));
    const perDay = skilled + helper * effHelperCount;
    let laborCost = Math.round(days * perDay);
    // 상가 원상복구는 평당 인건비 하한을 둔다 — 큰 평수에서 3명·3일로 끝내면
    // 지방 시세(평당 22~25만)보다 훨씬 싸게 나가 사장님이 손해를 본다.
    // 현장 성격은 '서비스 대상' 칸에도 적힌다 — 그 칸은 공법 판단에서는 지웠지만(단독주택→건물 해체 방지)
    // 상가·주거 구분은 살려야 상가 원상복구 평당 하한이 빠지지 않는다.
    // 장소 판정 단일화 (라운드32): 답(placeAnswer)이 추론을 이기고, 오피스텔·모르는
    // 업종은 상가로 단정하지 않는다. 판정 어휘는 place.js 한 곳에만 있다.
    const placeInfo = resolvePlace(c, ownNotes);
    const commercialPlace = placeInfo.isCommercial;
    const residentialPlace = placeInfo.isResidential;
    const restoreScope = RATE_BOOK.demolition.restoreScope.test(ownNotes);
    // v2: 원복 인건비 하한은 사람이 범위를 확인했을 때만. 미확인 범위를 원복으로 단정하지 않는다.
    const commercialRestore = !finishOnly && !structural && commercialPlace &&
      (calibV2 ? scopeKind === 'restore' && scopeConfirmed : restoreScope || !/간판|싱크대|붙박이|샷시|문짝|선반|에어컨|칸막이|가벽|텍스|데코타일|에폭시|타일/.test(ownNotes));
    // 시세 밴드도 같은 구분을 쓴다: 주거·일반 전체철거를 상가 원복 밴드로 보면 비싼 견적이 정상으로 보인다.
    if (commercialRestore) demolitionKind = 'restore';
    // 안동·경북 상가 시세 방어 토글 — 켠 현장만 하한 11만/평, 기본은 실공사 기준 8만/평
    const restoreDefense = c?.demolition?.restoreDefense === true;
    // 복구까지로 확인된 현장은 장소와 무관하게 인건비 하한을 적용한다
    // (확인 전 금액과 원복가가 같으면 범위 확인이 금액에 반영되지 않는다)
    if (commercialRestore || (scopeKind === 'restore' && scopeConfirmed && !finishOnly && !structural)) {
      const floorPerPyung = restoreDefense ? RATE_BOOK.demolition.restoreDefenseLaborPerPyung : RATE_BOOK.demolition.restoreLaborPerPyung;
      laborCost = Math.max(laborCost, Math.round(pyung * floorPerPyung));
    }
    intervalFacts = {
      scopeConfirmed,
      breakingKnown: ['yes', 'no'].includes(c?.demolition?.breaking) || /집게차|파쇄/.test(notes),
      // 모르는 업종·오피스텔은 장소를 아는 셈 치지 않는다 — 장소 질문이 뜬다 (라운드32)
      placeKnown: placeInfo.kind !== 'unknown',
      wasteKnown: c?.survey?.wasteExcluded === true || c?.survey?.wasteIncluded === true,
      wasteExcluded: c?.survey?.wasteExcluded === true,
      subsidyKnown: ['gross', 'net', 'none'].includes(c?.survey?.subsidyBasis),
      subsidyBasis: c?.survey?.subsidyBasis || '',
      // 주거 현장에는 점포철거비 지원금 질문을 띄우지 않는다 (라운드30 오발 제거)
      // 주거는 원복 문장이어도 지원금 질문을 띄우지 않는다 (라운드31 표시·질문 오발 차단)
      // 게이트 경계(20평)와 질문 목록을 맞춘다 — 19.9평 상가에 지원금 질문만 뜨는 혼란 방지 (라운드32 P2)
      subsidyNeeded: !residentialPlace && placeInfo.kind !== 'unknown'
        && (commercialPlace && (pyung >= 20 || /원상복구|원복|폐업|지원금/.test(ownNotes))),
      restoreBaselineKnown: ['fixture', 'finish'].includes(c?.demolition?.restoreBaseline),
      restoreBaseline: c?.demolition?.restoreBaseline || '',
      // 원복 문장이면 기준선 질문을 처음부터 보여준다 — 범위를 확인한 뒤에야 새 질문이
      // 생기는 연쇄를 없앤다 (라운드30). 게이트는 복구 확정 뒤에만 건다.
      restoreBaselineNeeded: !((scopeConfirmed && ['fixture', 'finish', 'strip', 'partial'].includes(scopeKind)))
        && ((scopeKind === 'restore' && scopeConfirmed) || /원상복구|원복/.test(ownNotes)),
      // '아직 몰라요' 답 (라운드33) — 질문은 지우되 구간 확대·초록 금지에 쓴다
      placeUnknown: c?.placeAnswer === 'unknown',
      scopeUnknown: c?.demolition?.scopeKind === 'unknown',
      wasteUnknown: c?.survey?.wasteBasis === 'unknown',
      subsidyUnknown: c?.survey?.subsidyBasis === 'unknown',
      baselineUnknown: c?.demolition?.restoreBaseline === 'unknown',
      durationUnknown: c?.demolition?.durationKind === 'unknown',
      breakingUnknown: c?.demolition?.breaking === 'unknown',
      durationKnown: !!durationKind || expectedDays > 0,
      durationKind: durationKind || (expectedDays >= 4 ? 'multiDay' : ''),
      pyung,
      restoreDefense,
    };
    crewDays += days * effCrewSize;
    // 폐기물은 '톤'으로 잡고 차량을 고른다. 15평 철거에 3대(마대 30개 분량)를 무조건 넣던 것을 바로잡았다.
    // 요청서에 '폐기물 처리 여부: 아니요'라고 답한 현장은 손님이 직접 처리한다 — 차량·반출 비용을 넣지 않는다.
    const wasteExcluded = c?.survey?.wasteExcluded === true;
    const tonCoef = calibV2 ? RATE_BOOK.demolition.tonsPerPyung : RATE_BOOK.demolition.tonsPerPyungV1;
    // 성상 모델 (라운드29): v2+는 성상 구성비×kg/㎡ 합으로 톤수를 만들고, 부피 계수로
    // 차량 대수를 정한다. 계수는 기존 톤수와 같게 동시 재보정해 백테스트 MAPE를 유지한다.
    const wasteScope = structural ? 'structural' : fixtureConfirmed ? 'fixture' : effFinish ? 'finish' : effStrip ? 'strip' : 'restore';
    const comp = calibV2 && !(effFinish && c?.demolition?.bathIncluded) ? compositionWaste(wasteScope, pyung) : null;
    const tons = wasteExcluded ? 0 : comp ? comp.tons : +(pyung * (structural ? tonCoef.structural : effFinish ? (c?.demolition?.bathIncluded ? 0.17 : tonCoef.finish) : effStrip ? tonCoef.strip : tonCoef.restore)).toFixed(1);
    const bulkTons = comp ? comp.bulkTons : tons;
    const autoTrucks = tons <= 0.8 ? 1 : wasteVehicleCount(bulkTons, 2.5);
    const truckCount = wasteExcluded ? 0 : Math.min(100, Math.max(1, parseInt(c?.waste?.trucks, 10) || autoTrucks)); // 라운드267 차량 대수 오타 상한
    const heavy = c?.waste?.heavy === true;
    // 0.8톤 이하는 반차, 그 위는 2.5톤 혼합. 차량 단가에는 상차·운반·처리 인건비가 포함이다.
    const smallLoad = !heavy && tons <= 0.8;
    const truckUnit = heavy ? getRate(rates, ['waste', 'truckHeavy'], 52) : smallLoad ? getRate(rates, ['waste', 'truckHalf'], 26) : getRate(rates, ['waste', 'truckMixed'], 35);
    // 집게차 개념 통일: 상차만 31만(grapple)과 집게차량 95만(grappleTruck, 상차·운반·처리)은 다른 값이다.
    // 파쇄가 확인된 현장에서만 집게차량을 넣고, 혼합차량 1대를 대체한다(중복 가산 금지).
    // 확인 없이 전건에 넣으면 전체철거 MAPE가 55.8→95%대로 무너진다 — 확인 게이트가 전제다.
    const breakingYes = c?.demolition?.breaking === 'yes' || /집게차|파쇄/.test(notes);
    const grappleTruck = !finishOnly && !wasteExcluded && (calibV2 ? breakingYes : /집게차/.test(notes))
      ? getRate(rates, ['waste', 'grappleTruck'], 95)
      : 0;
    const mixedTrucks = grappleTruck > 0 ? Math.max(0, truckCount - 1) : truckCount;
    const wasteCost = mixedTrucks * truckUnit;
    const consumables = Math.min(10, Math.max(5, Math.round(pyung * 0.53)));
    laborTotal += laborCost;
    wasteTotal += wasteCost + grappleTruck;
    equipTotal += consumables;

    const sizeNote = !sizeVal || sizeUnit === '모름' ? '규모 미입력 — 현장 확인 필요 · ' : '';
    const durationLabel = durationKind === 'oneDay' ? '하루' : durationKind === 'twoDay' ? '이틀' : durationKind === 'multiDay' ? '며칠' : '';
    // 원복 기준선 표시 차등 (라운드30): 가격 계수(원복 축소)는 Don 결정 사항이라 건드리지
    // 않고, 기준선 답을 요약·구간에 드러내 두 답이 같은 화면으로 보이지 않게 한다.
    const baselineLabel = demolitionKind === 'restore' && c?.demolition?.restoreBaseline === 'fixture'
      ? ' · 설비까지 원래대로' : demolitionKind === 'restore' && c?.demolition?.restoreBaseline === 'finish'
      ? ' · 마감 복구까지' : '';
    targetSummary =
      `${sizeNote}${pyung}평 ${structural ? '건물 전체 철거·해체' : fixtureConfirmed ? '집기만 철거·반출' : finishOnly ? '마감재(천장·바닥) 철거' : demolitionKind === 'restore' ? '철거 + 원상복구(천장·벽체·바닥)' : stripConfirmed ? '뜯기만 철거(복구 없음)' : durationLabel ? `전체 철거 (${durationLabel} 걸리는 일)` : '전체 철거(범위 확인 전)'}${baselineLabel} · 약 ${days}일 공정`;
    workDays = days;
    plannedCrew = {
      crew: effCrewSize,
      days,
      manDays: Math.round(manDays * 10) / 10,
      why: structural
        ? `콘크리트·벽체 파쇄와 반출량이 커서 ${effCrewSize}명이 ${days}일 나가는 게 원가 최소`
        : `${pyung}평 ${finishOnly ? '마감재 철거' : '철거'}${durationLabel ? ` (${durationLabel})` : ''} — ${effCrewSize}명이 ${days}일 나가는 게 원가 최소`,
    };
    items.push({
      id: 'labor',
      category: '노무',
      name: `철거 노무 (${days}일)`,
      detail: `${days}일 × (기공 ${skilled}만 + 보조 인부 ${effHelperCount}명 ${helper * effHelperCount}만)`,
      amount: laborCost,
    });
    if (!wasteExcluded && mixedTrucks > 0) {
      items.push({
        id: 'waste',
        category: '폐기물',
        name: `${heavy ? '중량' : smallLoad ? '반차(0.5톤)' : '혼합·목재'} 폐기물 (${mixedTrucks}대 · 약 ${tons}톤)`,
        detail: `${mixedTrucks}대 × ${truckUnit}만 (지방 혼합 반출 내부단가 · 차량·상차·운반·처리 포함)`,
        amount: wasteCost,
      });
    }
    if (grappleTruck > 0) items.push({ id: 'grapple_truck', category: '폐기물', name: '집게차량 (상차·운반·처리)', detail: '파쇄 확인 현장 · 혼합차량 1대 대체', amount: grappleTruck });
    items.push({ id: 'consumables', category: '장비', name: '철거 소모품', detail: '마대·보양·커터날 등', amount: consumables });
    }

  } else if (trade === 'wallpaper') {
    const pyung = toPyung(sizeVal, sizeUnit, 24);
    const silk = /실크/.test(finishNotes);
    const wallPyung = +(pyung * 2.3).toFixed(1);
    const rollUnit = silk ? getRate(rates, ['material', 'silkRoll'], MATERIAL_RATES.wallpaper.silkRoll) : getRate(rates, ['material', 'paperRoll'], MATERIAL_RATES.wallpaper.paperRoll);
    const rolls = Math.ceil((wallPyung / 5) * 1.15); // 손실 15% 포함 (실견적 A)
    const wallCost = Math.round(rolls * rollUnit);
    const floorSqm = Math.round(pyung * 2.45); // 라운드51: 실바닥면적 계수 2.3→2.45 (기존 과소 교정, 홀드아웃 상한과 균형)
    const is22 = /2\.2|2\.2t|2\.2mm/.test(finishNotes);
    const is50 = /(?:^|[^0-9.])5(?:\.0)?\s*t|5mm/.test(finishNotes); // 4.5T의 '5t'에 걸리지 않게
    const is45 = !is50 && /4\.5|4\.5t|4\.5mm/.test(finishNotes);
    const isDeco = /데코타일/.test(finishNotes);
    const isHard = /강마루|원목마루/.test(finishNotes) || (/마루/.test(finishNotes) && !/장판/.test(finishNotes)) || /장판[^,.]{0,6}마루\s*(?:교체|시공|으로)/.test(finishNotes); // 354 장판을 마루로 교체
    const floorUnit = isDeco
      ? getRate(rates, ['material', 'decoTile'], MATERIAL_RATES.wallpaper.decoTile)
      : isHard
      ? getRate(rates, ['material', 'hardWood'], MATERIAL_RATES.wallpaper.hardWood)
      : is50
      ? getRate(rates, ['material', 'floor50'], MATERIAL_RATES.wallpaper.floor50)
      : is45
      ? getRate(rates, ['material', 'floor45'], MATERIAL_RATES.wallpaper.floor45)
      : is22
      ? getRate(rates, ['material', 'floor22'], MATERIAL_RATES.wallpaper.floor22)
      : getRate(rates, ['material', 'floor18'], MATERIAL_RATES.wallpaper.floor18);
    const floorCost = Math.round(floorSqm * floorUnit);
    const subMat = Math.min(14, Math.max(8, Math.round(pyung * 0.42)));
    // 도배공 하루 30평 안팎 · 장판공 반나절~하루 — 둘을 나눠 각 직종 일당으로 계산한다
    const wallDays = Math.max(1.5, Math.round((pyung / 16) * 2) / 2); // 라운드51 품수 비례 (24평 1.5일·40평 2.5일, 소형은 출동 최소 1.5일)
    // 강마루·데코타일은 장판보다 하루 처리량이 적다 (강마루 12평/일, 데코타일 20평/일)
    const floorDays = isHard ? Math.max(0.5, Math.round((pyung / 12) * 2) / 2) : isDeco ? Math.max(0.5, Math.round((pyung / 20) * 2) / 2) : (is45 || is50) ? Math.max(0.5, Math.round((pyung / 34) * 2) / 2) : pyung >= 30 ? 1 : 0.5;
    const wallRate = getRate(rates, ['labor', 'wallpaper'], 30);
    const floorRate = getRate(rates, ['labor', 'floor'], 28);
    const laborDays = +(wallDays + floorDays).toFixed(1);
    // "장판만", "벽지(도배)만"처럼 한 가지만 말했으면 다른 자재·노무는 넣지 않는다
    // (벽지만 하겠다는 사람에게 24평 장판 61만원을 꺼워 넣으면 견적이 이유 없이 올라간다)
    const wantWall = /도배|벽지|합지|실크|초배/.test(ownNotes);
    const wantFloor = /장판|마루|바닥|카펫|데코타일|강마루/.test(ownNotes);
    const bothOrNone = !wantWall && !wantFloor;
    const useWall = bothOrNone || wantWall;
    const useFloor = bothOrNone || wantFloor;
    const wallCostUse = useWall ? wallCost : 0;
    const floorCostUse = useFloor ? floorCost : 0;
    let subMatUse = useWall && useFloor ? subMat : Math.round(subMat * 0.6);
    const wallDaysUse = useWall ? wallDays : 0;
    const floorDaysUse = useFloor ? floorDays : 0;
    let laborDaysUse = +(wallDaysUse + floorDaysUse).toFixed(1);
    let laborCost = Math.round(wallDaysUse * wallRate + floorDaysUse * floorRate);
    // 도배 바탕 티어 (라운드34) — 식별 질문에서 고른 경우에만 반영하고 기본값
    // 가격은 올리지 않는다. 중간(띄움·부직포) 바탕 0.7만/평(잠정), 풀공정
    // (삼중지 초배·부분퍼티·각대) 바탕 1.3만/평 + 노무 평수/6.25품×28만
    // (+20평 이상 보조 1품 15만). 근거·표본: construction-model-r34.md.
    const baseTier = useWall && ['mid', 'full'].includes(c?.wallpaper?.baseTier) ? c.wallpaper.baseTier : '';
    const moldRemoval = useWall && c?.wallpaper?.moldRemoval === true;
    if (baseTier === 'mid') {
      subMatUse = Math.round(0.7 * pyung) + (useFloor ? Math.round(subMat * 0.4) : 0);
    } else if (baseTier === 'full') {
      subMatUse = Math.round(1.3 * pyung) + (useFloor ? Math.round(subMat * 0.4) : 0);
      const wallLaborFull = Math.round((pyung / 6.25) * 28 + (pyung >= 20 ? 15 : 0));
      laborCost = wallLaborFull + Math.round(floorDaysUse * floorRate);
      laborDaysUse = +(pyung / 6.25 + (pyung >= 20 ? 1 : 0) + floorDaysUse).toFixed(1);
    }
    const moldCost = moldRemoval ? 15 : 0; // 곰팡이 제거 정액 (관측 1건, 잠정)
    crewDays += laborDaysUse + (moldRemoval ? 0.5 : 0);
    // 작업일수(달력 일수)는 연인원(명·일)과 다르다. 풀공정은 연인원 5명·일이어도
    // 2명이 나눠 바탕→초배→정배 순서로 가므로 25평 기준 3일로 잡는다.
    // 예전에는 일수를 안 정해 규모 기본값 2일로 표시돼 노무 5일과 어긋났다.
    workDays = Math.max(useWall ? 2 : 1, Math.ceil((laborDaysUse + (moldRemoval ? 0.5 : 0)) / 2));

    materialTotal += wallCostUse + floorCostUse + subMatUse;
    laborTotal += laborCost + moldCost;
    // "장판 철거 후 새 장판" — 기존 마감을 뜯는 몫이 빠지면 그 돈은 사장님이 떠안는다.
    // 단 풀공정 초배 노무에는 기존 벽지 제거·전면 바탕이 이미 들어 있어, 벽지
    // 제거를 또 얹으면 같은 노무를 두 번 받는다 (라운드34 교차검수 P1).
    // 풀공정에서 장판 제거까지 말한 경우에만 장판 뜯기 몫을 남긴다.
    const floorStripMention = /(?:장판|마루|바닥재|데코타일)[^,.]{0,10}(?:철거|제거|뜯|까\s*내|까내)|(?:철거|제거|뜯)[^,.]{0,10}(?:장판|마루|바닥재|데코타일)/.test(notes);
    const stripMention = /철거|제거|뜯|까\s*내|까내/.test(notes);
    if (stripMention && !(baseTier === 'full' && !floorStripMention)) {
      const stripDays = Math.max(0.5, Math.round((pyung / 30) * 2) / 2);
      const stripCost = Math.round(stripDays * getRate(rates, ['labor', 'helper'], 17));
      if (stripCost > 0) {
        laborTotal += stripCost;
        crewDays += stripDays;
        items.push({
          id: 'strip', category: '노무',
          name: `기존 마감 철거 (${stripDays}일)`,
          detail: baseTier === 'full' ? '기존 장판 뜯기 + 마대 (벽지 제거는 풀공정 노무에 포함)' : '장판·벽지 뜯기 + 마대',
          amount: stripCost,
        });
      }
    }

    sanityKind = isHard ? 'hardWood' : isDeco ? 'deco' : '';
    const floorName = isDeco ? '데코타일' : isHard ? '강마루' : is50 ? '5.0T 장판' : is45 ? '4.5T 장판' : is22 ? '2.2T 장판' : '1.8T 장판';
    targetSummary = [
      useWall ? `${pyung}평 ${silk ? '실크' : '합지'} 도배(벽 ${wallPyung}평/${rolls}롤)${baseTier === 'full' ? ' · 풀공정 초배' : baseTier === 'mid' ? ' · 띄움·부직포 바탕' : ''}${moldRemoval ? ' · 곰팡이 제거' : ''}` : '',
      useFloor ? `${floorName}(${floorSqm}㎡)` : '',
    ]
      .filter(Boolean)
      .join(' + ');
    if (useWall) items.push({ id: 'wallpaper', category: '자재', name: `${silk ? '실크' : '합지'} 벽지 (${rolls}롤)`, detail: `벽 ${wallPyung}평 ÷ 5평/롤 × 1.15(손실) × ${rollUnit}만`, amount: wallCost });
    if (useFloor) items.push({ id: 'floor', category: '자재', name: `${floorName} (${floorSqm}㎡)`, detail: `${pyung}평 × 2.45 = ${floorSqm}㎡ × ${floorUnit}만`, amount: floorCost });
    items.push({ id: 'submat', category: '자재', name: '도배·장판 부자재', detail: '친환경 풀·초배지·장판본드·실리콘', amount: subMatUse });
    items.push({ id: 'labor', category: '노무', name: `도배·장판 노무 (연인원 ${laborDaysUse}명·일)`, detail: baseTier === 'full' ? `풀공정 도배 노무 ${+(laborDaysUse - floorDaysUse).toFixed(1)}명·일 (기존 벽지 제거·전면 바탕 포함) + 장판·마루 ${floorDaysUse}일 × ${floorRate}만 · 작업 ${workDays}일` : `도배 ${wallDaysUse}일 × ${wallRate}만 + 장판·마루 ${floorDaysUse}일 × ${floorRate}만 · 작업 ${workDays}일`, amount: laborCost });
    if (moldRemoval) items.push({ id: 'mold_removal', category: '노무', name: '곰팡이 제거', detail: '곰팡이 제거·방제 정액 (잠정)', amount: moldCost });
    // 마루 편향 교정(라운드59): 걸레받이·수평보수는 언급/확인된 현장에만 줄로 분리한다.
    // 전건 무조건 가산은 과대 꼬리를 만들므로 금지. 단가는 A사례 관측(걸레받이 약
    // 3m/평×0.65만, 수평보수 20만 정액) 기반 잠정값이며 줄 편집으로 조정 가능하다.
    if (useFloor && /걸레받이/.test(ownNotes) && !/걸레받이[^,.]{0,8}(?:그대로|유지|안\s*건드|제외|빼)/.test(ownNotes)) {
      const skirtM = Math.round(pyung * 3);
      const skirtCost = Math.round(skirtM * 0.65);
      materialTotal += skirtCost;
      items.push({ id: 'skirting', category: '자재', name: `걸레받이 (${skirtM}m)`, detail: `${pyung}평 × 약 3m/평 × 0.65만 (자재·시공 포함 잠정)`, amount: skirtCost });
    }
    if (useFloor && (/(?:바닥\s*)?(?:수평\s*보수|면\s*고르기|수평\s*작업)/.test(ownNotes) || c?.survey?.floorBase === 'leveling')) {
      laborTotal += 20;
      items.push({ id: 'floor_leveling', category: '노무', name: '바닥 수평 보수', detail: '면 고르기·수평 보수 정액 (A사례 관측 20만, 잠정)', amount: 20 });
    }
  } else if (trade === 'bathroom') {
    const kans = sizeUnit === '칸' && sizeVal > 0 ? capQty(sizeVal, 20) : 1;
    // 면적 적산 (정확도 4단계) — 한 칸 면적을 답한 경우에만 계수가 1에서
    // 벗어난다. 미입력·모름이면 전 계수 1이라 현행 칸당 금액·문구와 동일하다
    // (폴백 동일성). 도기는 칸당 고정, 타일·노무·방수·철거·폐기물만 면적 곡선.
    const areaF = bathroomAreaFactors(c);
    const areaNote = areaF.known ? ` · 한 칸 ${areaF.areaSqm}㎡ 면적 반영` : '';
    const is600 = /600각|포세린/.test(notes);
    const american = /아메리칸/.test(notes);
    // "화장실 하나 철거"는 타일·도기 교체 현장이 아니다. 자재·시공 단어가 없으면
    // 철거(타일·도기·천장 해체) + 폐기물만 계산한다. (예전엔 무조건 올수리로 계산해서
    // 1칸 철거가 641만·2칸 철거가 1,254만원으로 나갔다)
    if (bathroomDemoOnly(c)) {
      sanityKind = 'demo';
      smallJob = kans <= 1;
      const demoPer = MATERIAL_RATES.bathroom.demoOnlyPer; // 타일·도기·천장 해체 + 마대 (1칸 1일 2명)
      const demoWastePer = MATERIAL_RATES.bathroom.demoOnlyWaste;
      laborTotal += Math.round(demoPer * kans * areaF.demolition);
      wasteTotal += Math.round(demoWastePer * kans * areaF.waste);
      crewDays += kans * areaF.demolition;
      workDays = Math.max(1, kans);
      targetSummary = `욕실 ${kans}칸 철거 — 타일·도기·천장 해체 후 폐기물 반출 (타일·도기 시공 없음)${areaNote}`;
      items.push(
        { id: 'demolition', category: '노무', name: `욕실 ${kans}칸 철거 (타일·도기·천장)`, detail: `${demoPer}만/칸 · 기공+보조 1일 기준${areaNote}`, amount: Math.round(demoPer * kans * areaF.demolition) },
        { id: 'waste', category: '폐기물', name: '욕실 폐기물 반출', detail: `${demoWastePer}만/칸 (차량·상차·운반·처리 포함)${areaNote}`, amount: Math.round(demoWastePer * kans * areaF.waste) }
      );
    } else if (effectiveBathroomMode(c) === 'singleFixture') {
    // 변기만·세면대만·변기+세면대만 단독 교체 (라운드37) — 도기 풀세트(92만/칸)와
    // 분리된 모델. 자재 양변기 25만·세면대 20만(A등급 줄단위 X3-002·X4-021·
    // X2-F08 + 단가 DB BTH-TOILET/BASIN), 설치 설비공 반일×개수(일당 32만,
    // BTH-PLUMBER·X4-003), 기존 도기 반출 5만/개(도기만 모드와 동일).
    // 예전에는 부분 수선 일반 모델(자재 5만)로 42만이 열려 자재값도 안 나왔다.
    const single = singleFixtureOf(ownNotes) || singleBathItemOf(ownNotes) || {};
    const fixtureKind = ['toilet', 'basin', 'both', 'showerbooth', 'bathtub'].includes(c?.bathroom?.fixture) ? c.bathroom.fixture : single.fixture || 'toilet';
    const fixtureCount = Math.max(1, Math.min(20, Math.round(Number(c?.bathroom?.fixtureCount) || single.count || kans)));
    // 라운드314: 샤워부스·욕조 단독 — 자재는 중급 기준 가정(등급 안내 힌트 병행),
    // 설치 설비공 반일·기존 반출 5만은 도기 단독과 같은 방식
    const matPer = fixtureKind === 'both' ? 45 : fixtureKind === 'basin' ? 20 : fixtureKind === 'showerbooth' ? 40 : fixtureKind === 'bathtub' ? 30 : 25;
    const fixtureLabel = fixtureKind === 'both' ? '양변기·세면대' : fixtureKind === 'basin' ? '세면대' : fixtureKind === 'showerbooth' ? '샤워부스' : fixtureKind === 'bathtub' ? '욕조' : '양변기';
    const installDays = 0.5 * fixtureCount;
    const plumberRate = getRate(rates, ['labor', 'plumber'], 32);
    const wastePerS = c?.bathroom?.includeWaste === false ? 0 : 5;
    smallJob = fixtureCount <= 1;
    materialTotal += Math.round(matPer * fixtureCount);
    laborTotal += Math.round(installDays * plumberRate);
    wasteTotal += Math.round(wastePerS * fixtureCount);
    crewDays += installDays;
    workDays = Math.max(1, Math.ceil(installDays));
    sanityKind = 'singleFixture';
    targetSummary = `${fixtureLabel}만 교체 ${fixtureCount}개 — ${fixtureLabel} 자재 + 설치 + 기존 도기 반출 (타일·다른 도기는 안 건드림)`;
    items.push(
      { id: 'fixture', category: '자재', name: `${fixtureLabel} 자재 (${fixtureCount}개)`, detail: fixtureKind === 'both' ? '양변기 25만 + 세면대 20만/칸' : `${fixtureLabel} ${matPer}만/개`, amount: Math.round(matPer * fixtureCount) },
      { id: 'labor', category: '노무', name: `${fixtureLabel} 설치 (${fixtureCount}개)`, detail: `설비공 ${installDays}일 × ${plumberRate}만`, amount: Math.round(installDays * plumberRate) },
      ...(wastePerS > 0 ? [{ id: 'waste', category: '폐기물', name: '기존 도기 반출', detail: `${wastePerS}만/개`, amount: Math.round(wastePerS * fixtureCount) }] : [])
    );
    } else if (effectiveBathroomMode(c) === 'fixtureOnly') {
    // 도기만 모드 (라운드34) — 타일·타일공 없이 도기 세트 교체만. 도기 풀세트
    // 92만/칸 + 설치 25만/칸, 부분방수 14만/칸은 옵션. 근거: construction-model-r34.md
    // (X3-002 2칸 도기만 소계 262.4만 — 기존 올수리 계산은 +87% 과대였다).
    const partialWp = c?.bathroom?.partialWaterproof === true;
    const wastePerF = c?.bathroom?.includeWaste === false ? 0 : 5;
    // 도기 풀세트·설치는 칸당 고정 — 면적은 부분방수에만 반영된다.
    materialTotal += Math.round((92 + (partialWp ? 14 * areaF.waterproof : 0)) * kans);
    laborTotal += Math.round(25 * kans);
    wasteTotal += Math.round(wastePerF * kans);
    crewDays += kans;
    workDays = Math.max(1, kans);
    sanityKind = 'fixtureOnly';
    targetSummary = `욕실 ${kans}칸 도기만 교체 — 양변기·세면대·수전 풀세트 + 설치 (타일 시공 없음)${partialWp ? ' · 부분방수 포함' : ''}${partialWp ? areaNote : ''}`;
    items.push(
      { id: 'fixture', category: '자재', name: '도기 풀세트', detail: `양변기·세면대·수전·장 (92만/칸)`, amount: Math.round(92 * kans) },
      ...(partialWp ? [{ id: 'waterproof', category: '자재', name: '부분방수', detail: `14만/칸 (옵션)${areaNote}`, amount: Math.round(14 * kans * areaF.waterproof) }] : []),
      { id: 'labor', category: '노무', name: `도기 설치 (${kans}칸)`, detail: '설치 25만/칸', amount: Math.round(25 * kans) },
      ...(wastePerF > 0 ? [{ id: 'waste', category: '폐기물', name: '기존 도기 반출', detail: `${wastePerF}만/칸`, amount: Math.round(wastePerF * kans) }] : [])
    );
    } else {
    const method = c?.tileRemain ? 'overlay' : ['full', 'overlay', 'ubr'].includes(c?.bathroom?.method) ? c.bathroom.method : /덧방/.test(ownNotes) ? 'overlay' : 'full';
    // 프리미엄(600각) 계수는 식별 질문에서 고른 경우에만 (라운드34). 글에
    // '600각'이 있다는 이유만으로 자동 적용하지 않는다 — 기본값 가격 인상 금지.
    // 타일 자재 85만/칸, 타일 노무 183만/칸(관측 1건 잠정), 도기 풀세트
    // 145만/칸, 부자재 15만/칸.
    const premium = c?.bathroom?.premium === 'premium600';
    const B = MATERIAL_RATES.bathroom;
    // "타일만 교체"는 욕실 올수리가 아니다 — 도기·수전은 그대로 두고 타일만 뜯어 새로 붙인다.
    // (예전엔 전체 철거+방수+도기까지 붙어 1칸 553만 — 시세 250~400)
    // '도기 그대로'·'기존 도기'는 도기를 새로 한다는 말이 아니다 — 뺀 문장으로 판단한다
    const keepPhrase = ownNotes.replace(/(?:도기|양변기|세면대|수전|욕조)\s*(?:는|를)?\s*(?:그대로|유지|안\s*건드|놔두|그냥)/g, ' ');
    const tileOnly = c?.bathroom?.mode === 'tileOnly' || (
      isTileOnlyText(ownNotes) &&
      !/도기|양변기|세면대|수전|욕조|샤워|올수리|리모델링|전체\s*철거|전체\s*교체/.test(keepPhrase));
    // "하나는 타일만, 하나는 올수리" — 한 현장에서 두 가지를 같이 하는 경우
    const mixedBath = /하나는[^\n]{0,24}타일/.test(ownNotes) && /올수리|올\s*수리|전체/.test(ownNotes) && !tileOnly;
    // 도기·수전 교체는 손님이 그 말을 했을 때만 넣는다 — "타일 철거+방수"에
    // 도기·수전 50만원을 꺼워 넣으면 견적이 이유 없이 올라간다.
    const anyFinish = /타일|도기|양변기|세면대|수전|욕조|샤워|방수|덧방|포세린|600각|교체|시공|설치|올수리|리모델링|인테리어|전체/.test(notes);
    // 질문에서 올수리를 고른 경우(methodAnswered)에는 글에 덧방만 적혀 있어도
    // 도기·수전까지 포함한다 — 버튼 전환이 가격에 반영되지 않던 모순 제거.
    const wantFixture = !tileOnly && !((isTileOnlyText(ownNotes) || /덧방\s*타일/.test(ownNotes)) && !/도기|양변기|세면대|수전|욕조|샤워/.test(keepPhrase)) && !/(?:도기|양변기|세면대|수전|욕조)\s*(?:는|를)?\s*(?:그대로|유지|안\s*건드|놔두|그냥)/.test(ownNotes) && ((c?.bathroom?.methodAnswered === true && c?.bathroom?.methodSource !== 'inferred' && ['full', 'overlay'].includes(method))
      || !anyFinish || /도기|양변기|세면대|수전|욕조|샤워|올수리|리모델링|인테리어|전체\s*(교체|철거)/.test(ownNotes));
    const fixturePer = wantFixture ? (premium ? 145 : getRate(rates, ['material', 'fixture'], B.fixturePer)) : 0;
    const tilePerUse = premium ? 85 : getRate(rates, ['material', 'bathTile'], B.tilePer);
    const fullKans = mixedBath ? 1 : tileOnly ? 0 : kans;
    const tileKans = mixedBath ? Math.max(0, kans - 1) : tileOnly ? kans : 0;
    // 철거·방수·폐기물 포함 플래그 (라운드34) — 기본값은 현행 포함 상태와 같고,
    // 질문에서 '별도/제외'로 답한 경우에만 뺀다.
    const demolitionPer = c?.bathroom?.includeDemolition === false ? 0
      : method === 'full' ? B.demolition : method === 'ubr' ? B.demolition + B.ubrExtra : 0;
    const waterproofPer = c?.bathroom?.includeWaterproof === false || method === 'overlay' ? 0 : B.waterproofPer;
    const wastePer = c?.bathroom?.includeWaste === false ? 0 : method === 'overlay' ? B.overlayWaste : tileOnly ? 12 : method === 'ubr' ? 25 : B.wastePer;
    const laborDays = premium ? 5.2 : B.laborDays;
    const tileLaborDays = tileOnly ? B.tileOnlyLaborDays : B.laborDays;
    const laborCost = premium
      ? Math.round(183 * fullKans * areaF.tile) + Math.round(tileLaborDays * getRate(rates, ['labor', 'bathroom'], 35) * tileKans * areaF.tile)
      : Math.round(laborDays * getRate(rates, ['labor', 'bathroom'], 35) * fullKans * areaF.tile) +
        Math.round(tileLaborDays * getRate(rates, ['labor', 'bathroom'], 35) * tileKans * areaF.tile);
    crewDays += (laborDays * fullKans + tileLaborDays * tileKans) * areaF.tile;

    materialTotal +=
      Math.round((tilePerUse * areaF.tile + fixturePer + waterproofPer * areaF.waterproof + (premium ? 15 * areaF.tile : 0)) * fullKans) + Math.round(tilePerUse * areaF.tile * tileKans);
    // 타일만 해체도 전체 철거에 포함됐다고 답하면 뺀다 (공유 공정 이중계상 방지).
    const tileStripPer = c?.bathroom?.includeDemolition === false ? 0 : B.tileStripPer;
    laborTotal += laborCost + Math.round(demolitionPer * fullKans * areaF.demolition) + Math.round(tileStripPer * tileKans * areaF.demolition);
    wasteTotal += Math.round(wastePer * kans * areaF.waste);
    // 실제 공정 일수 — 타일만 3일, 전체 철거·방수 5일(담수 굳히기(양생) 포함), 덧방 3일
    workDays = (mixedBath ? 5 : tileOnly ? 3 : method === 'overlay' ? 3 : method === 'ubr' ? 4 : 5) + Math.max(0, kans - 1) * (method === 'overlay' || tileOnly ? 1 : 2); // 라운드51 칸수 비례

    sanityKind = premium ? 'premium600' : tileOnly ? 'tileOnly' : method === 'overlay' ? (is600 ? 'overlay600' : 'overlay') : 'full';
    const methodLabel = mixedBath
      ? `올수리 ${fullKans}칸 + 타일만 ${tileKans}칸`
      : tileOnly
      ? '타일만 교체'
      : method === 'overlay'
      ? '덧방'
      : method === 'ubr'
      ? 'UBR 조립식 철거'
      : '전체 철거';
    const sizeLabel = areaF.known ? `한 칸 약 ${areaF.areaSqm}㎡` : `약 ${(kans * 1.8).toFixed(1)}평`;
    targetSummary = tileOnly
      ? `욕실 ${kans}칸(${sizeLabel}) 타일만 교체 — 기존 타일 해체 후 ${is600 ? '600각 포세린' : '300×600 국산타일'} (도기·수전은 기존 사용)`
      : `욕실 ${kans}칸(${sizeLabel}) ${methodLabel} 후 ${premium || is600 ? '600각 포세린' : '300×600 국산타일'}${premium ? ' 프리미엄' : ''}${wantFixture ? ` + ${american ? '아메리칸스탠다드' : '국산'} 도기·수전 교체` : ' (도기·수전은 기존 사용)'}`;
    if (fullKans > 0) {
      // 0원 줄(덧방 철거·방수 생략, 도기 기존 사용)은 견적서에 남기지 않는다 —
      // 포함된 것처럼 읽히는 표시 모순을 없앤다. 제외 사실은 요약·질문 카드가 말한다.
      items.push(...[
        { id: 'demolition', category: '노무', name: '철거 및 폐기', detail: `${demolitionPer}만/칸${areaNote}`, amount: Math.round(demolitionPer * fullKans * areaF.demolition) },
        { id: 'waterproof', category: '자재', name: '방수(액체 2회 + 물 채움 테스트)', detail: `${waterproofPer}만/개소${areaNote}`, amount: Math.round(waterproofPer * fullKans * areaF.waterproof) },
        { id: 'fixture', category: '자재', name: `${american ? '아메리칸스탠다드' : '국산'} 도기·수전`, detail: `양변기·세면대·수전·장 (${fixturePer}만/칸)`, amount: Math.round(fixturePer * fullKans) },
        ...(premium ? [{ id: 'submat', category: '자재', name: '프리미엄 부자재', detail: `15만/칸${areaNote}`, amount: Math.round(15 * fullKans * areaF.tile) }] : []),
      ].filter((it) => it.amount > 0));
    }
    if (tileKans > 0) {
      if (tileStripPer > 0) items.push({ id: 'tile_strip', category: '노무', name: `기존 타일 해체 (${tileKans}칸)`, detail: `${tileStripPer}만/칸 — 도기·수전은 그대로${areaNote}`, amount: Math.round(tileStripPer * tileKans * areaF.demolition) });
    }
    items.push(
      { id: 'tile', category: '자재', name: `${premium || is600 ? '600각 포세린' : '300×600 국산'} 타일 자재`, detail: `벽+바닥 × ${tilePerUse}만/칸 (자재·부자재·줄눈만, 시공은 타일공 줄)${areaNote}`, amount: Math.round(tilePerUse * kans * areaF.tile) },
      { id: 'labor', category: '노무', name: `타일공 ${+((laborDays * fullKans + tileLaborDays * tileKans) * areaF.tile).toFixed(1)}일`, detail: premium ? `600각 프리미엄 타일 노무 183만/칸 (잠정)${areaNote}` : `타일공 2품 기준 (올수리 ${laborDays}일 · 타일만 ${B.tileOnlyLaborDays}일)${areaNote}`, amount: laborCost },
      // 올철거는 '철거 및 폐기' 줄에 폐기가 포함돼 별도 줄을 만들지 않는다(중복 제거)
      ...(wastePer > 0 ? [{ id: 'waste', category: '폐기물', name: '욕실 폐기물 반출', detail: `타일·도기 수거 (${wastePer}만/칸)${areaNote}`, amount: Math.round(wastePer * kans * areaF.waste) }] : [])
    );
    }
  } else if (trade === 'kitchen') {
    // "주방 철거"는 싱크대 교체 현장이 아니다 — 3.2m 기본형 싱크대·상판 값(243만)이 붙으면
    // 철거만원하는 손님께 575만원이 나간다. 뜯는 말만 있으면 해체·반출만 계산한다.
    if (kitchenDemoOnly(c)) {
      sanityKind = 'demo';
      smallJob = true;
      const K = MATERIAL_RATES.kitchen;
      const laborCost = Math.round(getRate(rates, ['labor', 'kitchen'], 30) * 0.8);
      laborTotal += laborCost;
      wasteTotal += K.demoOnlyWaste;
      crewDays += 0.8;
      workDays = 1;
      targetSummary = '주방 싱크대·상판 철거 후 폐기물 반출 (새 싱크대·상판 시공 없음)';
      items.push(
        { id: 'demolition', category: '노무', name: '싱크대·상판 해체', detail: `기공 0.8일 × ${getRate(rates, ['labor', 'kitchen'], 30)}만`, amount: laborCost },
        { id: 'waste', category: '폐기물', name: '싱크대 폐기물 반출', detail: `해체·상차·운반·처리 포함`, amount: K.demoOnlyWaste }
      );
    } else {
    const meters = capQty(Number(c?.kitchen?.lengthM) > 0 ? Number(c.kitchen.lengthM) : sizeUnit === 'm' && sizeVal > 0 && c?.sizeEstimated !== true ? sizeVal : 3.2, 30);
    const K = MATERIAL_RATES.kitchen;
    // 상판만 교체 — 싱크대 상·하부장은 그대로 두고 상판값(60만/m)을 넣으면 541만이 나간다.
    // 단 '싱크대+상판 교체'처럼 싱크대도 함께 말하면 상판만으로 읽지 않는다 (라운드17 오독).
    // '싱크대+상판·싱크대랑 상판'은 둘 다, '싱크대 상판 교체'는 상판만이다
    const counterOnly = c?.kitchen?.mode === 'counterOnly' || isCounterOnlyText(ownNotes);
    if (counterOnly) sanityKind = 'counterOnly';
    const sinkPerM = getRate(rates, ['material', 'sinkPerM'], K.sinkPerM);
    const topPerM = getRate(rates, ['material', 'topPerM'], K.topPerM);
    const sink = counterOnly ? 0 : Math.round(meters * sinkPerM);
    const top = Math.round(meters * topPerM);
    const laborDays = counterOnly ? 1 : K.laborDays;
    const laborCost = laborDays * getRate(rates, ['labor', 'kitchen'], 30);
    crewDays += laborDays;
    workDays = counterOnly ? Math.max(2, Math.ceil(meters / 2)) : Math.max(2, Math.ceil(meters / 1.2)); // 라운드51 길이 비례 (3.2m=3일 유지)
    materialTotal += sink + top;
    // 철거+주방 복합에서 싱크대 철거가 전체 철거에 포함됐다고 답하면
    // 반출비 45만을 중복으로 더하지 않는다 (라운드37, 욕실 공유와 같은 방식).
    const kitchenDemoShared = !counterOnly && (c?.kitchen?.sharedDemolition === 'included' || c?.kitchen?.includeDemolition === false);
    const kitchenWaste = counterOnly ? 10 : kitchenDemoShared ? 0 : K.waste;
    wasteTotal += kitchenWaste;
    laborTotal += laborCost;

    targetSummary = counterOnly
      ? `주방 상판만 교체 ${meters}m (인조대리석 상판·제거·설치, 상·하부장 기존 사용)`
      : `주방 ${meters}m 기본형 싱크대(상·하부장) + 인조대리석 상판 교체 및 철거`;
    items.push(
      ...(counterOnly ? [] : [{ id: 'sink', category: '자재', name: `기본형 싱크대 (${meters}m)`, detail: `${meters}m × ${sinkPerM}만/m (상·하부장·설치 포함)`, amount: sink }]),
      { id: 'top', category: '자재', name: `인조대리석 상판 (${meters}m)`, detail: `${meters}m × ${topPerM}만/m${counterOnly ? '' : ' (싱크대 가격에 포함)'}`, amount: top },
      ...(kitchenWaste > 0 ? [{ id: 'waste', category: '폐기물', name: counterOnly ? '기존 상판·싱크볼 철거·반출' : '기존 싱크대 철거·반출', detail: counterOnly ? '상판 해체·반출' : '해체 및 폐기물 처리 (실견적 45만)', amount: kitchenWaste }] : []),
      { id: 'labor', category: '노무', name: `주방 노무 (${laborDays}일)`, detail: counterOnly ? `상판 제거·설치 기공 ${laborDays}일 × ${getRate(rates, ['labor', 'kitchen'], 30)}만` : `철거·설비 보조 ${laborDays}일 × ${getRate(rates, ['labor', 'kitchen'], 30)}만 (싱크대 설치 포함)`, amount: laborCost }
    );
    }
  } else if (trade === 'waste') {
    // 차량 1탭 선택(반차·1톤 1차·2.5톤)이 톤수·차량비를 정한다. 생활폐기물 '한차'는 1톤 1차.
    const vehicle = wasteVehicle(c);
    // '5톤'처럼 탭(반차·1톤·2.5톤)보다 큰 톤수를 직접 적었으면 그 톤수로 계산한다.
    // 예전에는 모두 2.5톤으로 깎여서 5톤 폐기물이 2.5톤 금액(113만)으로 나갔다.
    const explicitTons = c?.sizeUnit === '톤' ? capQty(parseFloat(c?.sizeValue) || 0, 500) : 0;
    const tons = Math.max(vehicle.tons, explicitTons);
    const truckLabel = explicitTons > vehicle.tons + 0.01 ? `${explicitTons}톤 차량` : vehicle.label;
    const perTon = getRate(rates, ['waste', 'perTon'], 32);
    // 톤당 단가(32만)는 중간처리 + 수집운반 + 상차 인건비를 모두 포함한 통합 단가다.
    // 차량비·상차 인부를 따로 또 더하면 1톤 한차가 90만원대로 부풀려진다.
    // 식비·교통비도 상차 인부 몫까지 또 붙이지 않는다(차량 단가에 이미 포함).
    const ticket = getRate(rates, ['waste', 'ticket'], 3);
    // 원가는 '차량 실비'다 — 반차 26만 / 1톤 42.5만 / 2.5톤 75만(상차·운반·처리 포함).
    // 예전엔 톤당 32만을 곱해 2.5톤이 80만, 반차가 16만으로 나와 작은 차는 손해·큰 차는 과다였다.
    // 탭(반차·1톤·2.5톤)보다 큰 톤수를 직접 적었을 때만 톤당 통합단가를 쓴다.
    const overTab = explicitTons > vehicle.tons + 0.01;
    const vehicleCost = overTab
      ? Math.round(tons * perTon)
      : Math.round(getRate(rates, ['waste', vehicle.rateKey], vehicle.rate));
    const disposal = vehicleCost;
    smallJob = true;
    wasteTons = tons;
    wasteVehicleCost = vehicleCost;
    wasteTicket = Math.round(ticket);

    wasteTotal += disposal;
    equipTotal += ticket;
    targetSummary = `폐기물 약 ${tons}톤 수거·상차·운반·처리 (${truckLabel} · 차량 실비 ${vehicleCost}만)`;
    items.push(
      {
        id: 'waste_disposal',
        category: '폐기물',
        name: `${truckLabel} 폐기물 수거·처리 (${tons}톤)`,
        detail: overTab ? `${tons}톤 × ${perTon}만 (차량·상차·운반·처리 포함)` : `차량 실비 ${vehicleCost}만 (상차·운반·처리 포함)`,
        amount: disposal,
      },
      { id: 'ticket', category: '장비', name: '처리확인서·올바로 등록', detail: '행정 처리', amount: Math.round(ticket) }
    );
  } else if (trade === 'labor') {
    const people = capQty(sizeUnit === '명' && sizeVal > 0 ? sizeVal : Math.max(1, parseInt(sizeVal, 10) || 1), 100);
    const days = Math.min(365, Math.max(1, parseInt(c?.laborDays, 10) || 1));
    const charge = laborChargeOf(rates, notes);
    laborPeople = Math.round(people);
    laborDaysN = days;
    laborCharge = charge;
    const cost = getRate(rates, ['laborSupply', 'cost'], 19);
    const insurance = Math.round(getRate(rates, ['laborSupply', 'insurance'], 2) * people * days);
    const wageCost = Math.round(people * days * cost);
    smallJob = people * days <= 2; // 1명 현장에 최소 원가 30만 바닥을 씌우면 청구 26만이 적자가 된다
    crewDays += people * days;
    workDays = days;
    plannedCrew = { crew: Math.round(people), days, why: `${people}명 × ${days}일 지원 (청구 ${charge}만/일)` };

    laborTotal += wageCost + insurance;
    targetSummary = `일용 인력 ${people}명 × ${days}일 지원 (청구 ${charge}만/일 · 원가 ${cost}만/일 + 보험 ${insurance}만)`;
    items.push(
      { id: 'labor', category: '노무', name: `인력 ${people}명 × ${days}일`, detail: `${cost}만/일 기준 (일당·식대)`, amount: wageCost },
      { id: 'insurance', category: '추가(규제)', name: '4대보험·안전관리', detail: `${people}명 × ${days}일`, amount: insurance }
    );
  } else if (trade === 'tilewaterproof') {
    const T = MATERIAL_RATES.tile;
    let area = sizeVal > 0 && sizeUnit === '㎡' ? Math.max(1, capQty(sizeVal, 3300)) : Math.max(1, +(toPyung(sizeVal, sizeUnit, 4) * 3.3).toFixed(1));
    // "주방 벽타일"을 면적 없이 적으면 주방 벽 1면(약 12㎡)으로 본다 (4㎡ 욕실 기본값을 쓰지 않는다)
    if (!(sizeVal > 0) && /주방|부엌/.test(notes)) area = 12;
    const mode = ['waterproof', 'tile', 'both'].includes(c?.tileWork?.mode) ? c.tileWork.mode : 'both';
    const tileArea = mode === 'waterproof' ? 0 : area;
    const wpArea = mode === 'waterproof' || mode === 'both' ? area : 0;
    const remainTile = !!c?.tileRemain;
    const tileMatPer = getRate(rates, ['tile', 'material'], T.materialPer);
    const tileInstallPer = getRate(rates, ['tile', 'install'], T.installPer);
    const wpPer = getRate(rates, ['tile', 'waterproof'], T.waterproofPer);
    const tileDemoPer = getRate(rates, ['tile', 'demolition'], T.demolitionPer);
    const demo = mode === 'both' && !remainTile ? Math.round(area * tileDemoPer) : 0;
    const tileMaterial = Math.round(tileArea * tileMatPer);
    const tileLabor = Math.round(tileArea * tileInstallPer);
    const waterproof = Math.round(wpArea * wpPer);
    // 방수만 하는 현장은 철거재가 없다 — 폐기물을 붙이지 않는다
    const wasteCost = remainTile ? 8 : mode === 'waterproof' ? 8 : Math.max(15, Math.round(area * 1.2));
    let crewDaysLocal = 0;
    crewDaysLocal +=
      (tileArea ? Math.max(0.5, Math.round((tileArea / 7) * 10) / 10) : 0) +
      (wpArea ? Math.max(0.2, Math.round((wpArea / 35) * 10) / 10) : 0);
    crewDays += crewDaysLocal;
    sanityKind = mode; // both(철거+방수+타일)/tile/waterproof — 시세 밴드가 공법마다 다르다
    workDays = Math.max(1, Math.ceil(crewDaysLocal));

    materialTotal += tileMaterial + waterproof;
    laborTotal += tileLabor + demo;
    wasteTotal += wasteCost;
    targetSummary = `${area}㎡ ${mode === 'waterproof' ? '방수(2회+물 채워 누수 확인)' : mode === 'tile' ? '타일' : '철거+방수+타일'} · 타일 ${tileMatPer + tileInstallPer}만/㎡ · 방수 ${wpPer}만/㎡`;
    items.push(
      { id: 'tile', category: '자재', name: `타일 자재 (${tileArea}㎡)`, detail: `${tileArea}㎡ × ${tileMatPer}만`, amount: tileMaterial },
      { id: 'tile_labor', category: '노무', name: `타일 시공 (${tileArea}㎡)`, detail: `타일공 ${tileInstallPer}만/㎡ (자재 별도)`, amount: tileLabor },
      { id: 'waterproof', category: '자재', name: `방수 2회 + 담수 (${wpArea}㎡)`, detail: `${wpArea}㎡ × ${wpPer}만`, amount: waterproof },
      { id: 'demolition', category: '노무', name: remainTile ? '기존 타일 유지(철거 없음)' : '기존 마감 철거', detail: remainTile ? '덧방 기준 — 철거·폐기물 절감' : `${area}㎡ × ${tileDemoPer}만`, amount: demo },
      { id: 'waste', category: '폐기물', name: '폐기물 반출', detail: '타일·철거재 수거', amount: wasteCost }
    );
    if (laborTotal + materialTotal + wasteTotal < T.minimum) {
      const gap = Math.round(T.minimum - (laborTotal + materialTotal + wasteTotal));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '소규모 현장 최소 반영', detail: '출동·자재 하차·마감 최소선', amount: gap });
      laborTotal += gap;
    }
    // "후드랑 타일 다 갈아야" — 후드·덕트 교체는 타일 시공과 별도 자재·장비다.
    // 단 후드 기존 것 사용·그대로면 교체 값을 더하지 않는다 (라운드17)
    if (/후드/.test(notes) && !/후드[^,.]{0,12}(?:기존|재사용|그대로|쓸게요|사용)/.test(notes)) {
      materialTotal += 15;
      laborTotal += 8;
      items.push(
        { id: 'hood', category: '자재', name: '후드·덕트 (교체)', detail: '후드·덕트·마감', amount: 15 },
        { id: 'hood_labor', category: '노무', name: '후드 설치·배기 연결', detail: '설비·전기 연동', amount: 8 }
      );
    }
  } else if (trade === 'plaster') {
    const P = MATERIAL_RATES.plaster;
    const area = sizeUnit === '㎡' ? Math.max(1, capQty(sizeVal, 3300)) : Math.max(1, +(toPyung(sizeVal, sizeUnit, 10) * 3.3).toFixed(1));
    const withTile = /타일/.test(notes) || c?.plaster?.tile;
    const withHeating = /난방/.test(notes) || c?.plaster?.heating;
    const plasterCrew = crewLabor(rates, 'plasterer', 27, area, P.perDay);
    // 죽은 단가 연결(라운드51): 가족이 ㎡당 미장 단가를 기본값(2.8)과 다르게 넣으면 그 값으로 계산
    const mortarPer = getRate(rates, ['plaster', 'mortar'], 2.8);
    const mortar = mortarPer !== 2.8 ? Math.round(area * mortarPer) : plasterCrew.cost;
    const TILE_ADD = { material: getRate(rates, ['tile', 'material'], 3.2), install: getRate(rates, ['tile', 'install'], 4.5) };
    crewDays += plasterCrew.days + (withTile ? Math.max(0.5, Math.round((area / 7) * 10) / 10) : 0);
    workDays = Math.max(1, Math.ceil(plasterCrew.days + (withTile ? area / 7 : 0))); // 양생 2일은 calendarDays로 분리
    const plasterMatPer = getRate(rates, ['plaster', 'material'], P.materialPer);
    const material = Math.round(area * plasterMatPer);
    const heatingPer = getRate(rates, ['plaster', 'heating'], P.heatingPer);
    const heating = withHeating ? Math.round(area * heatingPer) : 0;
    const tileAdd = withTile ? Math.round(area * (TILE_ADD.material + TILE_ADD.install)) : 0;

    laborTotal += mortar + heating + (withTile ? Math.round(area * TILE_ADD.install) : 0);
    materialTotal += material + (withTile ? Math.round(area * TILE_ADD.material) : 0);
    wasteTotal += Math.max(10, Math.round(area * 0.4));
    targetSummary = `바닥 미장 ${area}㎡${withHeating ? ' + 난방 보강' : ''}${withTile ? ' + 타일' : ''} (미장공 ${plasterCrew.days}일 × ${plasterCrew.rate}만)`;
    items.push(
      { id: 'plaster', category: '노무', name: `바닥 미장 (${area}㎡)`, detail: `미장공 ${plasterCrew.days}일 × ${plasterCrew.rate}만 (하루 ${P.perDay}㎡)`, amount: mortar },
      { id: 'mat', category: '자재', name: '몰탈·메쉬·굳히기 자재', detail: `${area}㎡ × ${plasterMatPer}만`, amount: material }
    );
    if (withHeating) items.push({ id: 'heating', category: '추가(구조)', name: '난방배관·단열 보강', detail: `${area}㎡ × ${heatingPer}만`, amount: heating });
    if (withTile)
      items.push(
        { id: 'tile', category: '자재', name: `타일 자재 (${area}㎡)`, detail: `${area}㎡ × ${TILE_ADD.material}만`, amount: Math.round(area * TILE_ADD.material) },
        { id: 'tile_labor', category: '노무', name: `타일 시공 (${area}㎡)`, detail: `${area}㎡ × ${TILE_ADD.install}만`, amount: Math.round(area * TILE_ADD.install) }
      );
    items.push({ id: 'waste', category: '폐기물', name: '폐기물·잔재 반출', detail: '몰탈 잔재·포대', amount: Math.max(10, Math.round(area * 0.4)) });
    if (mortar + material + heating + tileAdd < P.minimum) {
      const gap = Math.round(P.minimum - (mortar + material + heating + tileAdd));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '자재 하차·굳히기(양생)', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'window') {
    const W = MATERIAL_RATES.window;
    // 창호는 '평'보다 ㎡로 말하는 현장이 많다 — 규모 미입력이면 발코니 1~2짝(6㎡) 기준
    // 라운드301: '24평 샷시 교체'의 평은 집 면적이다. 바닥 전체를 창면적으로
    // 계산해 3,181만이 나오던 것을 창면적 추정(바닥의 약 1/4)으로 바꾼다.
    // 풀 실사례 24평 창호 800~900만·33평 1,100~1,200만과 맞춘다. 40㎡ 넘는
    // ㎡ 입력(84타입 등)도 집 면적으로 본다 — 실제 창면적이면 짝수로 다시 입력.
    const area =
      sizeVal > 0 ? (sizeUnit === '㎡' ? Math.max(1, capQty(sizeVal > 40 ? sizeVal * 0.25 : sizeVal, 3300)) : sizeUnit === '짝' ? Math.max(1, capQty(sizeVal, 200) * 2) : Math.max(1, +(toPyung(sizeVal, sizeUnit, 2) * 3.3 * 0.25).toFixed(1))) : 6;
    const windowPerSqm = getRate(rates, ['window', 'perSqm'], W.matPerSqm);
    const product = Math.round(area * windowPerSqm);
    const removal = getRate(rates, ['window', 'removal'], W.removal);
    const wasteCost = getRate(rates, ['window', 'waste'], W.waste);
    const windowCrew = crewLabor(rates, 'window', 32, area, W.perDay);
    const install = windowCrew.cost;
    crewDays += windowCrew.days + 0.5;
    materialTotal += product;
    laborTotal += install + removal;
    wasteTotal += wasteCost;
    targetSummary = `창호·발코니 ${area}㎡ 교체 (자재 ${windowPerSqm}만/㎡ + 샷시공 ${windowCrew.days}일 × ${windowCrew.rate}만, 기존 철거 ${removal}만)`;
    items.push(
      { id: 'window', category: '자재', name: `창호·폴딩도어 (${area}㎡)`, detail: `${area}㎡ × ${windowPerSqm}만 (샷시·유리·부자재)`, amount: product },
      { id: 'window_labor', category: '노무', name: `샷시 시공 (${area}㎡)`, detail: `창호·샷시공 ${windowCrew.days}일 × ${windowCrew.rate}만 (하루 ${W.perDay}㎡)`, amount: install },
      { id: 'removal', category: '노무', name: '기존 창호 철거', detail: '유리·프레임 분리', amount: removal },
      { id: 'waste', category: '폐기물', name: '창호·유리 폐기물', detail: '분리 반출', amount: wasteCost }
    );
    if (product + install + removal + wasteCost < W.minimum) {
      const gap = Math.round(W.minimum - (product + install + removal + wasteCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '소규모 현장 최소 반영', detail: '출동·현장 확인·마감 최소선', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'repair') {
    const R = MATERIAL_RATES.repair;
    const spots = sizeUnit === '개소' || sizeUnit === '개' ? Math.max(1, capQty(sizeVal, 500)) : 1;
    // 수선 내용에 따라 부르는 인부가 다르다 — 페인트·탄성 / 코킹·실리콘 / 일반 보수
    const isPaint = /페인트|도장|도색|탄성|발수|에폭시/.test(notes); // 라운드346 에폭시 바닥 도장
    const isCaulk = /실리콘|코킹/.test(notes);
    const repairRole = isPaint ? 'painter' : isCaulk ? 'caulking' : 'repair';
    const repairLabel = isPaint ? '페인트·탄성공' : isCaulk ? '코킹·실리콘공' : '수선·보수 기공';
    const repairRate = getRate(rates, ['labor', repairRole], isPaint ? 26 : isCaulk ? 25 : 28);
    const repairDays = Math.max(0.5, Math.round(spots * 0.5 * 10) / 10);
    const perSpotRate = getRate(rates, ['repair', 'perSpot'], 12);
    const laborCost = perSpotRate !== 12 ? Math.round(spots * perSpotRate) : Math.round(repairDays * repairRate); // 죽은 단가 연결(라운드51)
    const matCost = Math.round(spots * getRate(rates, ['repair', 'material'], R.materialPer));
    // 방충망 교체는 창호 교체가 아니다 — 짝당 3.5만 + 반나절
    const mosquito = /방충망/.test(ownNotes);
    // 중문(3연동)·방화문 설치는 문 자체가 자재다 (5만/개소로 잡으면 57만, 실제 45~60만 자재)
    const middleDoor = /중문|3연동|삼연동|방화문/.test(ownNotes) && /설치|교체|갈아|바꾸/.test(ownNotes);
    if (mosquito || middleDoor) {
      const qty = Math.max(1, spots); // 라운드348: 중문 2개도 1개 값(85만)이던 개수 소실
      const mat = mosquito ? Math.round(qty * 3.5) : 45 * qty;
      const days = mosquito ? Math.max(0.5, Math.round(qty * 0.15 * 2) / 2) : 0.5 * qty;
      const labor = Math.round(days * 28);
      crewDays += days;
      laborTotal += labor;
      materialTotal += mat;
      workDays = Math.max(1, Math.ceil(days));
      targetSummary = mosquito ? `방충망 ${qty}짝 교체 (짝당 3.5만 + 시공)` : `중문(3연동)·방화문 ${qty}개 설치 (문·문틀·시공)`;
      items.push(
        { id: 'labor', category: '노무', name: mosquito ? `방충망 시공 (${qty}짝)` : '중문 설치', detail: `${days}일 × 28만`, amount: labor },
        { id: 'mat', category: '자재', name: mosquito ? `방충망 (${qty}짝)` : `중문·문틀 세트 (${qty}개)`, detail: mosquito ? '짝당 3.5만' : '중문 개당 45만 (문·문틀·손잡이)', amount: mat }
      );
    } else if (isPaint && !isCaulk && sizeVal > 0 && (sizeUnit === '평' || sizeUnit === '㎡')) {
      // "상가 20평 수성 페인트 벽·천장 도장" — 개소 1곳(55만)이 아니라 **면적**으로 계산한다.
      // 평이면 바닥면적 × 벽·천장 배수(벽만 1.9 / 벽+천장 2.6), ㎡면 그 면적 그대로.
      const area =
        sizeUnit === '㎡'
          ? Math.max(1, capQty(sizeVal, 8580))
          : Math.max(1, +(capQty(sizeVal, 1000) * 3.3 * (/에폭시/.test(notes) ? 1.0 : /천장/.test(notes) ? 2.6 : 1.9)).toFixed(1));
      // 탄성코트·발수는 수성페인트보다 자재·공정이 비싸다 (2026 공개 단가 기준)
      const perSqm = /에폭시/.test(notes) ? 0.75 : /탄성/.test(notes) ? 0.55 : /발수/.test(notes) ? 1.2 : 0.37; // 만원/㎡ (자재+인건)
      const paintLabor = Math.round(area * perSqm * 0.6);
      const paintMat = Math.round(area * perSqm * 0.4);
      const paintDays = Math.max(0.5, Math.round((paintLabor / Math.max(1, repairRate)) * 10) / 10);
      crewDays += paintDays;
      laborTotal += paintLabor;
      materialTotal += paintMat;
      workDays = Math.max(1, Math.ceil(paintDays));
      targetSummary = `도장(페인트) ${area}㎡ — ${/탄성/.test(notes) ? '탄성코트' : /발수/.test(notes) ? '발수제' : '수성페인트'} ${sizeUnit === '평' ? `${sizeVal}평 ` : ''}벽·천장 퍼티·하도·본도장 2회 (도장공 ${paintDays}일)`;
      items.push(
        { id: 'labor', category: '노무', name: `도장 인력 (${area}㎡)`, detail: `${repairLabel} ${paintDays}일 × ${repairRate}만`, amount: paintLabor },
        { id: 'mat', category: '자재', name: `도료·퍼티·부자재 (${area}㎡)`, detail: `${/탄성/.test(notes) ? '탄성코트' : /발수/.test(notes) ? '발수제' : '수성페인트'}·프라이머·마스킹`, amount: paintMat }
      );
    } else {
    crewDays += repairDays;
    laborTotal += laborCost;
    materialTotal += matCost;
    targetSummary = `부분 수선 ${spots}개소 (${repairLabel} ${repairDays}일 × ${repairRate}만 + 자재 ${R.materialPer}만/개소)`;
    items.push(
      { id: 'labor', category: '노무', name: `수선 인력 (${spots}개소)`, detail: `${repairLabel} ${repairDays}일 × ${repairRate}만`, amount: laborCost },
      { id: 'mat', category: '자재', name: '수선 자재·부자재', detail: `${spots}개소 × ${R.materialPer}만`, amount: matCost }
    );
    workDays = Math.max(1, Math.ceil(repairDays));
    }
    if (laborTotal + materialTotal < R.minimum) {
      const gap = Math.round(R.minimum - (laborTotal + materialTotal));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '이동·공구·마감', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'carpentry' && (c?.partition || /가벽|칸막이|경량\s*벽체/.test(ownNotes))) {
    // 길이·룸 수를 안 말한 가벽은 4m·문 1개 가정으로 계산하고 요약에 드러낸다
    // (라운드34 — 예전엔 평수×1.5m 목공 일반 단가로 24평 466만이 나왔다).
    const partitionAssumed = !c?.partition;
    const partition = c?.partition || { meters: Number((ownNotes.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)/) || [])[1]) || 4, doors: 1, rooms: 0 };
    // 가벽·칸막이(경량벽체) — 8m 가벽으로 룸 3개를 나누는 현장.
    // '평'으로 환산하면 6평 철거·폐기물로 튀니 길이(m)와 문 개수로만 계산한다.
    const P = MATERIAL_RATES.partition;
    const meters = Math.max(0, Number(partition.meters) || 0);
    const doors = Math.max(0, Math.round(Number(partition.doors ?? partition.rooms) || 0));
    const rooms = Math.max(0, Math.round(Number(partition.rooms) || 0));
    const skilled = getRate(rates, ['labor', 'carpenter'], 30);
    const helperRate = getRate(rates, ['labor', 'helper'], 17);
    const mealPerHead = Math.max(0, getRate(rates, ['meal', 'perWorker'], 1));
    const manDays = (meters > 0 ? meters / P.perDayM : 1) + doors * P.doorDays;
    // 사람 수(1~3명) × 일수 조합 중 [인건비+식비]가 가장 적은 쪽 — 단 최소 2일(석고 퍼티·건조)
    let best = null;
    for (let crew = 1; crew <= 3; crew += 1) {
      const days = Math.max(P.minDays, Math.ceil(manDays / crew));
      const labor = days * (skilled + helperRate * (crew - 1));
      const total = labor + days * crew * mealPerHead;
      if (!best || total < best.total - 0.01) best = { crew, days, labor, total };
    }
    const days = best.days;
    const laborCost = Math.round(best.labor);
    const wallMat = Math.round(meters * P.wallPerM);
    const doorMat = doors * P.doorEach;
    const matCost = wallMat + doorMat;
    const wasteCost = meters || doors ? Math.round(P.wasteBase + meters * P.wastePerM) : 0;
    const consum = meters || doors ? P.consum : 0;
    crewDays += days * best.crew;
    laborTotal += laborCost;
    materialTotal += matCost;
    wasteTotal += wasteCost;
    equipTotal += consum;
    workDays = days;
    plannedCrew = {
      crew: best.crew,
      days,
      manDays: Math.round(manDays * 10) / 10,
      why: `가벽 ${meters || '?'}m${doors ? ` + 문 ${doors}개` : ''} — 목수 ${best.crew === 1 ? '1명' : `${best.crew}명(목수+보조)`} ${days}일이 원가 최소`,
    };
    targetSummary = `${meters ? `경량벽체 ${meters}m` : '가벽 길이 확인 필요'}${rooms ? ` · 룸 ${rooms}개` : ''}${doors ? ` · 문 ${doors}개` : ''} — 스터드·석고 2겹 + 퍼티·도장${partitionAssumed ? ' (길이 가정 — 확인 필요)' : ''}`;
    if (laborCost) items.push({ id: 'labor', category: '노무', name: `목공 인건비 (${days}일)`, detail: `목수 ${skilled}만 + 보조 ${best.crew > 1 ? `${best.crew - 1}명 ${helperRate}만` : '없음'} × ${days}일`, amount: laborCost });
    if (wallMat) items.push({ id: 'mat', category: '자재', name: `경량벽체 자재 (${meters}m)`, detail: `스터드·석고 2겹(양면)·단열·피스·테이프 · m당 ${P.wallPerM}만`, amount: wallMat });
    if (doorMat) items.push({ id: 'mat_door', category: '자재', name: `경량 도어·문틀 (${doors}개)`, detail: `도어 세트·경첩·손잡이 · 개당 ${P.doorEach}만`, amount: doorMat });
    if (wasteCost) items.push({ id: 'waste', category: '폐기물', name: '자재 자투리·포장재 반출', detail: `마대 2~3개 · ${wasteCost}만`, amount: wasteCost });
    if (consum) items.push({ id: 'equip', category: '장비', name: '소모품·공구', detail: '마대·피스·커터·보호구', amount: consum });
  } else if (trade === 'carpentry' && /천장\s*(?:공사|시공|교체)|석고보드|마이톤/.test(ownNotes)
    && !/가벽|칸막이|문틀|현관문|중문|방문|가구|데크/.test(ownNotes)) {
    // 천장 공사 (라운드335) — 목공 일반 단가(평×1.5m 환산)는 문·가구 기준이라
    // 천장에 대면 24평 466만으로 몇 배가 된다. 천장은 면적 기준: 목수 하루
    // 8평, 자재 평당 2만으로 잡는다(잠정 — 완료 현장 실측으로 재보정).
    const ceilPy = Math.max(1, toPyung(sizeVal, sizeUnit, 10));
    const ceilDays = Math.max(0.5, Math.round((ceilPy / 8) * 10) / 10);
    const laborCost = Math.round(ceilDays * getRate(rates, ['labor', 'carpenter'], 30));
    const matCost = Math.round(ceilPy * 2);
    crewDays += ceilDays;
    workDays = Math.max(1, Math.ceil(ceilDays));
    laborTotal += laborCost;
    materialTotal += matCost;
    targetSummary = `천장 공사 ${ceilPy}평 · 목수 ${ceilDays}일 (자재·기존 천장 철거 포함 여부 확인 필요)`;
    items.push(
      { id: 'labor', category: '노무', name: `천장 시공 (${ceilPy}평)`, detail: `목수 ${ceilDays}일 × ${getRate(rates, ['labor', 'carpenter'], 30)}만 (하루 8평, 잠정)`, amount: laborCost },
      { id: 'mat', category: '자재', name: '천장 자재', detail: `석고·마이톤·텍스 등 평당 2만 × ${ceilPy}평 (잠정)`, amount: matCost }
    );
    if (laborCost + matCost < MATERIAL_RATES.carpentry.minimum) {
      const gap = Math.round(MATERIAL_RATES.carpentry.minimum - (laborCost + matCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '이동·공구·마감', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'carpentry' && /몰딩|걸레받이/.test(ownNotes)
    && !/문틀|현관문|중문|방문|가벽|칸막이|가구|데크|이보드|단열|결로/.test(ownNotes)) {
    // 몰딩만 시공 (라운드34) — 목공 일반 단가(m당 자재 4만+노무 5만)는 문·가구
    // 기준이라 몰딩에 대면 몇 배가 된다. 몰딩 자재 0.5만/m + 하루 45m 시공으로
    // 잡는다(잠정 — 완료 현장 실측으로 재보정). 길이를 안 말하면 평수×2.2m 둘레 가정.
    const length = sizeUnit === 'm' && sizeVal > 0 ? capQty(sizeVal, 2000) : Math.max(10, Math.round(toPyung(sizeVal, sizeUnit, 24) * 2.2));
    const moldingDays = Math.max(0.5, Math.round((length / 45) * 10) / 10);
    const laborCost = Math.round(moldingDays * getRate(rates, ['labor', 'carpenter'], 30));
    const matCost = Math.round(length * 0.5);
    crewDays += moldingDays;
    workDays = Math.max(1, Math.ceil(moldingDays));
    laborTotal += laborCost;
    materialTotal += matCost;
    targetSummary = `몰딩 시공 ${length}m${sizeUnit === 'm' && sizeVal > 0 ? '' : ' (둘레 가정 — 확인 필요)'} · 목수 ${moldingDays}일`;
    items.push(
      { id: 'labor', category: '노무', name: `몰딩 시공 (${length}m)`, detail: `목수 ${moldingDays}일 × ${getRate(rates, ['labor', 'carpenter'], 30)}만 (하루 45m)`, amount: laborCost },
      { id: 'mat', category: '자재', name: `몰딩 자재 (${length}m)`, detail: '몰딩·걸레받이·실리콘 (m당 0.5만, 잠정)', amount: matCost }
    );
    if (laborCost + matCost < MATERIAL_RATES.carpentry.minimum) {
      const gap = Math.round(MATERIAL_RATES.carpentry.minimum - (laborCost + matCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '이동·공구·마감', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'carpentry') {
    const C = MATERIAL_RATES.carpentry;
    // 이보드·결로 단열은 목공 틀·문을 만드는 일이 아니라 벽면 보강이다 — 화면 이름을 나눈다
    const insul = /이보드|단열|결로/.test(notes);
    const meters =
      sizeUnit === 'm' || sizeUnit === '개' || sizeUnit === '개소'
        ? Math.max(1, capQty(sizeVal, 500))
        : Math.max(1, +(toPyung(sizeVal, sizeUnit, 3) * 1.5).toFixed(1));
    // 353 문 개수 소실 — '방문 교체 3개'·'문짝 교체 3개'·'도어락 2개'가
    // 개수를 m로 읽어 최소 출동비(42만) 하나로 열렸다. 문류는 개당 자재로 센다.
    // 358 붙박이장 m 과소 — '붙박이장 3m 설치'도 최소 출동비로 열렸다.
    const doorItem = (sizeUnit === '개소' || sizeUnit === '개')
      && /방문|문짝|문틀|현관문|방화문|도어락|중문/.test(notes) && !/필름|시트지|싱크대|주방/.test(notes);
    const wardrobeM = sizeUnit === 'm' && /붙박이장|드레스룸|폴딩\s*도어|거실장|tv장/i.test(notes);
    const carpenterCrew = crewLabor(rates, 'carpenter', 30, meters, doorItem ? 3 : C.perDay);
    const laborCost = carpenterCrew.cost;
    const matCost = doorItem ? Math.round(meters * (/도어락/.test(notes) ? 10 : 16))
      : wardrobeM ? Math.round(meters * 28)
      : Math.round(meters * C.matPer);
    crewDays += carpenterCrew.days;
    laborTotal += laborCost;
    materialTotal += matCost;
    targetSummary = insul
      ? `이보드·단열 보강 ${meters}m (목수 ${carpenterCrew.days}일 · 단열보드 부직포 면 · 도배 마감 별도)`
      : `목공 ${meters}m (문·문틀·몰딩·가구·데크) · 목수 ${carpenterCrew.days}일`;
    items.push(
      { id: 'labor', category: '노무', name: insul ? `단열 시공 인력 (${meters}m)` : `목공 인건비 (${meters}m)`, detail: `목수 ${carpenterCrew.days}일 × ${carpenterCrew.rate}만 (하루 ${C.perDay}m)`, amount: laborCost },
      { id: 'mat', category: '자재', name: insul ? `이보드·폼본드·테이프 (${meters}m)` : `목재·부자재 (${meters}m)`, detail: insul ? `단열보드·전용 본드·이음 테이프 (m당 ${C.matPer}만)` : `MDF·각재·경첩·몰딩·도장 (m당 ${C.matPer}만)`, amount: matCost }
    );
    if (laborCost + matCost < C.minimum) {
      const gap = Math.round(C.minimum - (laborCost + matCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '이동·공구·마감', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'electric') {
    const E = MATERIAL_RATES.electric;
    // "34평 아파트 LED 등기구 전체 교체"에서 34평을 34개소로 읽으면 400만이 된다.
    // 평수만 있으면 등기구 개수로 환산한다 — 조명은 4평당 1개(집 전체 6~9개), 콘센트·스위치는 7평당 1개.
    const lighting = /조명|등기구|led|형광등|다운라이트|레일/.test(notes);
    const points =
      sizeUnit === '평' && sizeVal > 0
        ? Math.max(1, Math.min(12, Math.round(sizeVal * (lighting ? 0.25 : 0.15))))
        : Math.max(1, capQty(sizeVal || 1, 500));
    // 등기구·레일조명 설치는 하루 10개 안팎, 배선·콘센트 증설은 6개소 기준
    const electricCrew = crewLabor(rates, 'electrician', 28, points, lighting ? 10 : E.perDay);
    const laborCost = electricCrew.cost + E.trip;
    const matCost = Math.round(points * E.matPer);
    crewDays += electricCrew.days;
    workDays = Math.max(1, Math.ceil(electricCrew.days));
    laborTotal += laborCost;
    materialTotal += matCost;
    targetSummary = `전기·조명 ${points}개소 (전기공 ${electricCrew.days}일 × ${electricCrew.rate}만 + 출장 ${E.trip}만)`;
    items.push(
      { id: 'labor', category: '노무', name: `전기 공사 ${points}개소`, detail: `전기·조명공 ${electricCrew.days}일 × ${electricCrew.rate}만 (하루 ${E.perDay}개소) + 출장 ${E.trip}만`, amount: laborCost },
      { id: 'mat', category: '자재', name: '스위치·콘센트·전선·조명', detail: `${points}개소분`, amount: matCost }
    );
    if (laborCost + matCost < E.minimum) {
      const gap = Math.round(E.minimum - (laborCost + matCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '소규모 현장 하한', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'plumbing') {
    const P = MATERIAL_RATES.plumbing;
    const points = Math.max(1, capQty(sizeVal || 1, 500));
    const plumbingCrew = crewLabor(rates, 'plumber', 28, points, P.perDay);
    const laborCost = plumbingCrew.cost + P.trip;
    const matCost = Math.round(points * P.matPer);
    crewDays += plumbingCrew.days;
    laborTotal += laborCost;
    materialTotal += matCost;
    targetSummary = `설비·배관 ${points}개소 (설비공 ${plumbingCrew.days}일 × ${plumbingCrew.rate}만 + 출장 ${P.trip}만)`;
    items.push(
      { id: 'labor', category: '노무', name: `배관·설비 ${points}개소`, detail: `설비·배관공 ${plumbingCrew.days}일 × ${plumbingCrew.rate}만 (하루 ${P.perDay}개소) + 출장 ${P.trip}만`, amount: laborCost },
      { id: 'mat', category: '자재', name: '배관·밸브·수전·이음쇠', detail: `${points}개소분`, amount: matCost }
    );
    if (laborCost + matCost < P.minimum) {
      const gap = Math.round(P.minimum - (laborCost + matCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '소규모 현장 하한', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'film') {
    const F = MATERIAL_RATES.film;
    // 필름은 바닥면적(평)을 그대로 칠하는 게 아니다 — 문·창호·가구 표면만 시공한다.
    // ㎡를 적였으면 그 면적, 평만 있으면 표면적(바닥 × 1.6), "문 5짝"처럼 개수만 있으면
    // 문짝 양면+문틀 3.6㎡/짝으로 잡는다 (2026 실견적: 필름공 일당 30만·하루 10~14㎡).
    const doorCount = capQty(Number((notes.match(/(?:문|도어)\s*(\d+)\s*(?:짝|개|틀|곳)/) || [])[1] || 0), 100);
    const area =
      sizeVal > 0 && sizeUnit === '㎡'
        ? Math.max(1, capQty(sizeVal, 3300))
        : sizeVal > 0 && sizeUnit === '평'
        ? Math.max(3, +(capQty(sizeVal, 1000) * 1.6).toFixed(1))
        : doorCount > 0
        ? Math.max(3, +(doorCount * 3.6).toFixed(1))
        : 9.9;
    const filmCrew = crewLabor(rates, 'film', 28, area, F.perDay);
    const laborCost = filmCrew.cost;
    const matCost = Math.round(area * getRate(rates, ['material', 'filmMat'], F.matPer));
    crewDays += filmCrew.days;
    laborTotal += laborCost;
    materialTotal += matCost;
    workDays = Math.max(1, Math.ceil(filmCrew.days));
    // '중문 필름 시공'은 중문에 필름을 붙이는 일이지 중문 설치가 아니다 (라운드17 오독).
    // 중문 설치·교체를 직접 말했을 때만 중문 값을 더한다.
    // '중문·필름 시공'처럼 나열하면 중문 설치+필름, '중문 필름 시공'은 중문에 필름만이다
    const withDoor = /(?:중문|현관문)\s*(?:설치|교체|새로\s*달|달아|달기)|새\s*중문|중문\s*1\s*짝\s*(?:설치|추가)|중문\s*[·,]\s*필름/.test(notes);
    if (withDoor) {
      const doorCost = 45;
      laborTotal += Math.round(doorCost * 0.55);
      materialTotal += doorCost - Math.round(doorCost * 0.55);
      crewDays += 0.5;
      items.push({ id: 'entrance_door', category: '자재', name: '현관 중문 설치', detail: '중문 1짝 + 레일·손잡이 (필름 마감 별도)', amount: doorCost });
    }
    targetSummary = `필름·시트지 ${area}㎡${withDoor ? ' + 현관 중문 1짝' : ''} (필름공 ${filmCrew.days}일 × ${filmCrew.rate}만)`;
    items.push(
      { id: 'labor', category: '노무', name: `필름 시공 (${area}㎡)`, detail: `필름공 ${filmCrew.days}일 × ${filmCrew.rate}만 (하루 ${F.perDay}㎡) · 기포·재단 포함`, amount: laborCost },
      { id: 'mat', category: '자재', name: `필름·시트지 자재 (${area}㎡)`, detail: `국산 인테리어 필름 (㎡당 ${F.matPer}만)`, amount: matCost }
    );
    if (laborCost + matCost < F.minimum) {
      const gap = Math.round(F.minimum - (laborCost + matCost));
      items.push({ id: 'min_floor', category: '추가(현장)', name: '최소 출동비', detail: '자재 하차·마감 하한', amount: gap });
      laborTotal += gap;
    }
  } else if (trade === 'groundwork') {
    const G = MATERIAL_RATES.groundwork;
    // "미니 포크레인 1일"은 1㎡가 아니라 장비 하루 작업량(약 20㎡)으로 잡는다
    let area = sizeUnit === '㎡' ? Math.max(1, capQty(sizeVal, 3300)) : Math.max(1, +(toPyung(sizeVal, sizeUnit, 10) * 3.3).toFixed(1));
    if (area <= 5 && /포크레인|굴삭기|미니\s*굴삭/.test(notes)) area = 20;
    const base = Math.max(G.minimum, Math.round(area * G.perSqm));
    let crewDaysLocal = Math.max(1, Math.round((area / 30) * 10) / 10);
    crewDays += crewDaysLocal;
    workDays = Math.max(1, Math.ceil(crewDaysLocal));
    const equip = Math.round(base * G.equipRate);
    const laborCost = Math.round((base - equip) * 0.6);
    const matCost = base - equip - laborCost;
    laborTotal += laborCost;
    materialTotal += matCost;
    equipTotal += equip;
    targetSummary = `기초·토목 ${area}㎡ (터파기·골재·다짐·장비)`;
    items.push(
      { id: 'labor', category: '노무', name: `터파기·다짐 인력 (${area}㎡)`, detail: `${G.perSqm}만/㎡ 기준`, amount: laborCost },
      { id: 'mat', category: '자재', name: `골재·시멘트·철근 (${area}㎡)`, detail: '기초 자재', amount: matCost },
      { id: 'equip', category: '장비', name: '굴삭기·다짐 장비', detail: `${Math.round(G.equipRate * 100)}% 반영`, amount: equip }
    );
    wasteTotal += Math.max(0, Math.round(area * 0.8));
  } else if (trade === 'combined' && Array.isArray(c?.subScopes) && c.subScopes.length) {
    // 복합 = 단독 공종 계산기 합산 (라운드34) — 예전 복합 전용 계산은 욕실 첫 칸
    // 철거비 80만 누락, 도배 합지 고정, 주방 3.2m 고정처럼 단독과 어긋났다.
    // 각 공종을 단독 현장으로 계산해 줄을 합친다. 현장 부대비용·식비·자재 세트는
    // 바깥(복합)에서 한 번만 적용하므로 공종 계산에서는 걷어낸다.
    const pyungFromNotes = capQty(Number((notes.match(/(\d+(?:\.\d+)?)\s*평/) || [])[1]) || 0, 1000);
    const pyung = sizeUnit === '평' && sizeVal > 0 ? capQty(sizeVal, 1000)
      : sizeUnit === '㎡' && sizeVal > 0 ? toPyung(sizeVal, sizeUnit, 15)
      : pyungFromNotes || toPyung(sizeVal, sizeUnit, 15);
    const scopes = c.subScopes;
    const scopeNames = [];
    let phaseDays = 0;
    // 한글 수량(욕실 두칸·싱크대 삼미터)도 복합 하위 규모로 읽는다 (라운드35)
    const notesN = normalizeNumerals(notes);
    const kans = Math.min(20, Math.max(1, Number((notesN.match(/(?:욕실|화장실)[^,.]{0,6}?(\d+)\s*칸/) || [])[1])
      || Number((notesN.match(/(\d+)\s*칸\s*(?:욕실|화장실)/) || [])[1]) || 1));
    const kitchenMeters = capQty(Number(c?.kitchen?.lengthM) > 0 ? Number(c.kitchen.lengthM)
      : sizeUnit === 'm' && sizeVal > 0 && scopes.includes('kitchen') && c?.sizeEstimated !== true ? sizeVal
      : Number((notesN.match(/(?:싱크대|주방)[^,.]{0,12}?(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/) || [])[1])
      || Number((notesN.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/) || [])[1]) || 3.2, 30);
    const tileSqm = capQty(Number((notes.match(/타일[^,.]{0,12}?(\d+(?:\.\d+)?)\s*㎡/) || [])[1]) || 12, 3300);
    const windowSqm = capQty(Number((notes.match(/(?:창호|샷시)[^,.]{0,12}?(\d+(?:\.\d+)?)\s*㎡/) || [])[1]) || 6, 3300);
    const silk = /실크/.test(finishNotes);
    const floorKind = /데코타일/.test(finishNotes) ? '데코타일' : /강마루|원목마루/.test(finishNotes) || (/마루/.test(finishNotes) && !/장판/.test(finishNotes)) ? '강마루'
      : /4\.5/.test(finishNotes) ? '4.5T 장판' : /2\.2/.test(finishNotes) ? '2.2T 장판' : '장판';
    // 세부 범위 보존 (라운드34 교차검수 P1) — 복합 경로가 '상판만·타일만·도기만'을
    // 전체 공종으로 강제하던 것을 없앤다. 단독 계산기에 세부 범위를 그대로 넘긴다.
    const bathMode = effectiveBathroomMode(c);
    const counterOnly = c?.kitchen?.mode === 'counterOnly' || isCounterOnlyText(notes);
    const tileWorkMode = /방수\s*만/.test(notes) && !/타일\s*(?:시공|교체)/.test(notes) ? 'waterproof'
      : /타일\s*만/.test(notes) && !/방수/.test(notes) ? 'tile' : 'both';
    if (counterOnly) sanityKind = 'counterOnly';
    const SCOPE_DEFS = {
      demolition: { trade: 'demolition', size: [pyung, '평'], notes: `${pyung}평 ${/원상복구|원복/.test(notes) ? '원상복구' : '철거'}`, label: '철거', extra: { demolition: c.demolition } },
      wallpaper: { trade: 'wallpaper', size: [pyung, '평'], notes: `${pyung}평 ${silk ? '실크 ' : ''}도배만`, label: '도배', extra: { wallpaper: c.wallpaper } },
      floor: { trade: 'wallpaper', size: [pyung, '평'], notes: `${pyung}평 ${floorKind}만`, label: floorKind },
      bathroom: {
        trade: 'bathroom', size: [kans, '칸'],
        notes: bathMode === 'singleFixture'
          ? `${c?.bathroom?.fixture === 'basin' ? '세면대' : c?.bathroom?.fixture === 'both' ? '양변기 세면대' : '변기'}만 교체 ${c?.bathroom?.fixtureCount || kans}개`
          : `욕실 ${kans}칸 ${bathMode === 'fixtureOnly' ? '도기만 교체' : bathMode === 'tileOnly' ? '타일만 교체' : bathMode === 'overlay' ? '덧방' : '올수리'}`,
        label: bathMode === 'singleFixture' ? '변기·세면대만' : `욕실 ${kans}칸${bathMode === 'fixtureOnly' ? ' 도기만' : bathMode === 'tileOnly' ? ' 타일만' : bathMode === 'overlay' ? ' 덧방' : ''}`,
        extra: { bathroom: scopes.includes('demolition') && c.bathroom?.includeDemolition === undefined ? { ...(c.bathroom || {}), includeDemolition: false } : c.bathroom, tileRemain: bathMode === 'overlay' }, // 전체철거와 겹치면 욕실 철거 80만 중복 제거
      },
      kitchen: {
        trade: 'kitchen', size: [kitchenMeters, 'm'],
        notes: counterOnly ? `주방 상판만 ${kitchenMeters}m 교체` : `주방 싱크대 ${kitchenMeters}m 교체`,
        label: counterOnly ? '주방 상판만' : '주방',
        extra: { kitchen: scopes.includes('demolition') && c.kitchen?.sharedDemolition === undefined ? { ...(c.kitchen || {}), sharedDemolition: 'included' } : c.kitchen }, // 전체철거와 겹치면 싱크대 반출 45만 중복 제거
      },
      carpentry: {
        trade: 'carpentry', size: [pyung, '평'],
        notes: c?.partition ? `가벽 ${c.partition.meters || ''}m 목공` : /몰딩|걸레받이/.test(notes) && !/목공|가벽|칸막이/.test(notes) ? `${pyung}평 몰딩` : /가벽|칸막이/.test(notes) ? '목공 가벽' : `${pyung}평 목공`,
        label: /몰딩|걸레받이/.test(notes) && !/목공|가벽|칸막이/.test(notes) ? '몰딩' : '목공',
        extra: { partition: c.partition },
      },
      electric: { trade: 'electric', size: [pyung, '평'], notes: `${pyung}평 전기 조명`, label: '전기·조명' },
      tilewaterproof: { trade: 'tilewaterproof', size: [tileSqm, '㎡'], notes: `타일 ${tileSqm}㎡ ${tileWorkMode === 'waterproof' ? '방수만' : tileWorkMode === 'tile' ? '타일만' : '시공'}`, label: tileWorkMode === 'waterproof' ? '방수만' : tileWorkMode === 'tile' ? '타일만' : '타일·방수', extra: { tileWork: { mode: tileWorkMode } } },
      window: { trade: 'window', size: [windowSqm, '㎡'], notes: `창호 ${windowSqm}㎡ 교체`, label: '창호' },
      film: { trade: 'film', size: [6, '㎡'], notes: '필름 6㎡ 시공', label: '필름' },
      paint: { trade: 'repair', size: [pyung, '평'], notes: `${pyung}평 페인트 벽 천장 도장`, label: '도장' },
      plaster: { trade: 'plaster', size: [+(pyung * 3.3).toFixed(1), '㎡'], notes: `바닥 미장 ${+(pyung * 3.3).toFixed(1)}㎡`, label: '바닥 미장', extra: { plaster: c.plaster } },
      groundwork: { trade: 'groundwork', size: [+(pyung * 3.3).toFixed(1), '㎡'], notes: `기초 정지 ${+(pyung * 3.3).toFixed(1)}㎡`, label: '기초·정지' },
      plumbing: { trade: 'plumbing', size: [1, '개소'], notes: '설비 배관 1개소', label: '설비·배관' },
    };
    const addScopeItems = (sub) => {
      (sub.items || []).forEach((it) => {
        if (it.id === 'crew_cost' || it.isSurcharge || it.id === 'design_detail') return;
        const copy = { ...it };
        delete copy.key; delete copy.engineAmount; delete copy.edited; delete copy.excluded; delete copy.axis;
        items.push(copy);
        const axis = axisOf(copy);
        if (axis === 'labor') laborTotal += Number(copy.amount) || 0;
        else if (axis === 'material') materialTotal += Number(copy.amount) || 0;
        else if (axis === 'waste') wasteTotal += Number(copy.amount) || 0;
        else equipTotal += Number(copy.amount) || 0;
      });
      crewDays += Number(sub.crew?.days) || 0;
      phaseDays += Number(sub.workDays) || 1;
    };
    scopes.forEach((sc) => {
      if (sc === 'entrance') {
        const cost = Math.round(pyung >= 20 ? 55 : 45);
        const laborPart = Math.round(cost * 0.6);
        crewDays += 1;
        phaseDays += 1;
        laborTotal += laborPart;
        materialTotal += cost - laborPart;
        items.push({ id: 'entrance', category: '자재', name: '현관 중문·신발장·현관 타일', detail: '중문 1 + 신발장 + 타일', amount: cost });
        scopeNames.push('현관');
        return;
      }
      const def = SCOPE_DEFS[sc];
      if (!def) return;
      const sub = computeEstimate({
        ...c,
        trade: def.trade,
        subScopes: [],
        excludedScopes: [],
        fullInterior: false,
        sizeValue: String(def.size[0]),
        sizeUnit: def.size[1],
        sizeUnknown: false,
        sizeEstimated: false,
        notes: def.notes,
        rawInput: '',
        supplement: '',
        title: '',
        customClientPrice: '',
        calledPrice: '',
        lineEdits: {},
        extraLines: [],
        changeLogs: [],
        excludedItems: [],
        customChecklist: [],
        design: { preset: '', keywords: '', details: [] },
        materialSet: '',
        distanceKm: 0,
        scheduleEdit: { days: '', mode: '' },
        cuts: {},
        bid: null,
        bidBudget: 0,
        survey: {
          ...(c?.survey?.wasteExcluded ? { wasteExcluded: true, wasteBasis: 'excluded' } : {}),
          ...(c?.survey?.wasteIncluded ? { wasteIncluded: true, wasteBasis: 'included' } : {}),
        },
        surveyAmounts: {},
        lifting: { floor: '', elevator: 'unknown' },
        ...(def.extra || {}),
      }, { _combinedScope: true });
      addScopeItems(sub);
      scopeNames.push(def.label);
    });
    const customScopeNames = scopes.filter((s) => typeof s === 'string' && s.startsWith('x:')).map((s) => s.slice(2));
    if (customScopeNames.length) scopeNames.push(...customScopeNames);
    const excludedText =
      Array.isArray(c?.excludedScopes) && c.excludedScopes.length
        ? ` · ${c.excludedScopes.map((x) => (x === 'window' ? '창호' : x)).join('·')} 제외`
        : '';
    const comboLabel = interiorStyle ? '복합 인테리어' : '복합 공사';
    if (c?.fullInterior) {
      const floor = Math.round(pyung * 85);
      const cur = laborTotal + materialTotal + wasteTotal + equipTotal;
      if (cur < floor) {
        const gap = floor - cur;
        const laborPart = Math.round(gap * 0.6);
        // 라운드81: 따로 켠 공종은 별도 줄로 이미 계산됐으니 묶음 목록에서 빼고,
        // 나머지는 공정별 금액 근거가 없어 한 묶음으로 정직히 표시한다.
        const bundle = baseIncludedInfo(scopes, gap);
        items.push({
          id: 'full_package',
          category: '추가(현장)',
          name: baseIncludedLabel(bundle),
          detail: `${pyung}평 올수리 기준 한 묶음 금액 — 공정별 금액이 아니에요. 안 하는 공정이 있으면 범위를 확인해 다시 계산하세요${bundle.separateProcesses.length ? ` (${bundle.separateProcesses.join('·')}은 따로 계산됨)` : ''}`,
          amount: gap,
          bundleProcesses: bundle.processes,
          separateProcesses: bundle.separateProcesses,
        });
        laborTotal += laborPart;
        materialTotal += gap - laborPart;
        crewDays += Math.max(1, Math.round((pyung / 10) * 10) / 10);
      }
    }
    targetSummary = `${sizeUnit === '평' || pyungFromNotes ? `${pyung}평 ` : ''}${comboLabel} — ${scopeNames.join(' + ') || '범위 확인 필요'}${excludedText}`;
    workDays = Math.max(2, Math.min(25, Math.ceil(phaseDays)));
    plannedCrew = {
      crew: 2,
      days: workDays,
      manDays: Math.round(crewDays * 10) / 10,
      why: `복합 현장 — 2명 팀이 공종 순서대로 (연인원 ${Math.round(crewDays * 10) / 10}명·일)`,
    };
  } else {
    // 기타/미분류 — 만능 인력·자재 직접 견적 모드
    const plan = c?.customPlan || {};
    // 라운드121: 인원·일수·일당·자재비 경계 — 999명×999일×25만(원 단위 오입력)이 억 단위 견적이 되던 경로 차단.
    const ppl = Math.min(MAX_PLAN_PEOPLE, Math.max(0, toNum(plan.people)));
    const days = Math.min(MAX_SCHEDULE_DAYS, Math.max(0, toNum(plan.days)));
    const wage = plan.wage === '' || plan.wage === undefined ? getRate(rates, ['labor', 'helper'], 17) : Math.min(MAX_PLAN_WAGE_MAN, Math.max(0, toNum(plan.wage)));
    const materialIn = Math.min(MAX_LINE_MAN, Math.max(0, toNum(plan.material)));
    const equipIn = Math.min(MAX_LINE_MAN, Math.max(0, toNum(plan.equip)));
    const wasteIn = Math.min(MAX_LINE_MAN, Math.max(0, toNum(plan.waste)));
    const hasPlan = ppl > 0 || days > 0 || materialIn > 0 || equipIn > 0 || wasteIn > 0;
    const label = c?.tradeName
      ? String(c.tradeName).slice(0, 24)
      : trade === 'combined'
      ? '복합 인테리어'
      : '직접 입력 현장';

    if (hasPlan) {
      const laborCost = Math.min(MAX_LINE_MAN, Math.round(ppl * days * wage)); // 라운드121: 곱셈 폭발 상한
      crewDays += ppl * days;
      if (laborCost) items.push({ id: 'labor', category: '노무', name: `인부 ${ppl}명 × ${days}일`, detail: `일당 ${wage}만`, amount: laborCost });
      if (materialIn) items.push({ id: 'mat', category: '자재', name: '자재비 (직접 입력)', detail: `${label} 자재`, amount: materialIn });
      if (equipIn) items.push({ id: 'equip', category: '장비', name: '장비·운반 (직접 입력)', detail: '장비·반출', amount: equipIn });
      if (wasteIn) items.push({ id: 'waste', category: '폐기물', name: '폐기물·반출 (직접 입력)', detail: '수거·처리', amount: wasteIn });
      laborTotal += laborCost;
      materialTotal += materialIn;
      equipTotal += equipIn;
      wasteTotal += wasteIn;
      targetSummary = `${label} · 인부 ${ppl}명×${days}일(일당 ${wage}만) + 자재 ${materialIn}만 + 장비 ${equipIn}만 + 폐기물 ${wasteIn}만`;
    } else {
      // 규모를 모르는 '직접 입력' 현장 — 사무실·상가라는 말만 보고 15평을 잡으면 큰 금액이 나간다.
      // 한 공간 기준(6평)으로 작게 잡고, 화면에 '규모·범위 확인 필요'를 같이 쓴다.
      const pyung = toPyung(sizeVal, sizeUnit, defaultPyungOf(c, 15));
      // 미분류는 복합 인테리어 가격으로 확정처럼 보이면 안 된다 — 가산출을 낮게 잡고
      // 판단 표시 초록 금지·신뢰도 낮음으로 '공종 확정 전'임을 드러낸다.
      const unclassified = trade === 'unclassified';
      const laborCost = Math.round(unclassified ? 30 + pyung * 3 : 50 + pyung * 6);
      crewDays += Math.max(1, Math.round((pyung / 8) * 10) / 10);
      const matCost = Math.round(unclassified ? 30 + pyung * 4 : 60 + pyung * 8);
      laborTotal += laborCost;
      materialTotal += matCost;
      wasteTotal += unclassified ? 20 : 33;
      targetSummary =
        trade === 'combined'
          ? `${pyung}평 복합 공사 — 포함 공종을 1단계에서 켜면 정확해집니다`
          : `${label} (약 ${pyung}평 기준 가산출 — 만능 견적 모드에 인부·자재·장비를 넣으면 정확해집니다)`;
      items.push(
        { id: 'labor', category: '노무', name: '복합 공정 노무비', detail: `${pyung}평 기준`, amount: laborCost },
        { id: 'mat', category: '자재', name: '복합 공정 표준 자재비', detail: `${pyung}평 기준`, amount: matCost },
        { id: 'waste', category: '폐기물', name: '폐기물 처리 (2.5톤 1대)', detail: '수거 반출', amount: unclassified ? 20 : 33 }
      );
    }
  }

  // 우리 단가 (라운드40) — 공과잡비·폐목재는 가족이 설정에서 넣은 값만 반영한다.
  // 기본값 0이면 아무것도 붙지 않아 기존 견적·백테스트가 그대로다.
  const overheadCost = Math.max(0, getRate(rates, ['site', 'overhead'], 0));
  if (overheadCost > 0 && trade !== 'waste' && trade !== 'labor' && !opts._combinedScope) { // P0(라운드51): 복합 하위 공종마다 붙던 중복 제거 — 현장 1곳 1회만
    equipTotal += overheadCost;
    items.push({ id: 'overhead', category: '장비', name: '공과잡비', detail: '우리 단가 (현장 1곳)', amount: overheadCost });
  }
  const woodCost = Math.max(0, getRate(rates, ['waste', 'woodTruck'], 0));
  if (woodCost > 0 && trade === 'demolition' && demolitionKind !== 'partial' && c?.survey?.wasteExcluded !== true && !opts._combinedScope) {
    wasteTotal += woodCost;
    items.push({ id: 'waste_wood', category: '폐기물', name: '폐목재 반출', detail: '우리 단가 (1회)', amount: woodCost });
  }

  const baseLabor = laborTotal;
  const baseMaterial = materialTotal;

  // ---- 답사 체크리스트 가산 ----
  let surchargeTotal = 0;
  // 현장·규제·운반 가산은 '항목'으로만 쌓이고 원가 합계에 안 들어가면 화면엔 뜨는데
  // 정작 견적엔 안 실려 사장님이 그 돈을 손해 본다(관리소 신고·석면·내력벽·단전단수 등).
  // 그래서 합계에 이미 들어간 항목(inTotals)만 빼고 나머지는 surchargeExtra에 모아 원가에 더한다.
  let surchargeExtra = 0;
  // mode: 'extra' = 원가에 더한다(기본) · 'in' = 이미 인건비·자재 등 합계에 들어감 · 'aside' = 조건부 별도비(발생 시에만 청구)
  const addSurcharge = (id, category, name, detail, amount, mode = 'extra') => {
    if (!amount) return;
    surchargeTotal += amount;
    if (mode === 'extra') surchargeExtra += amount;
    items.push({ id, category, name, detail, amount, isSurcharge: true, conditional: mode === 'aside' });
  };

  const lifting = computeLifting(c, rates);
  // 현장 조건(층수·시간·거리·장비·규제)은 engine/surcharge.js 한 표에서 온다.
  // 같은 조건이 두 번 붙지 않게, 그리고 화면에만 뜨고 원가에 안 들어가는 일이 없게.
  const siteCtx = {
    rates,
    lifting,
    pyung: toPyung(c?.sizeValue, c?.sizeUnit, 15),
    wasteTotal,
    laborTotal,
    workDays: workDays || 1,
    outOfTown: !!(c?.region && c.region !== '안동' && c.region !== '기타' && /출장|외곽|원거리/.test(notes)),
    survey: (id) => surveyOn(c, id),
    amount: (id, fallback) => surveyAmount(c, id, fallback),
  };
  siteSurchargeLines(c, siteCtx).forEach((l) => {
    addSurcharge(l.id, l.category, l.name, l.detail, l.amount, l.mode);
    if (l.addToLabor) laborTotal += l.amount;
    if (l.addToMaterial) materialTotal += l.amount;
    if (l.addToEquip) equipTotal += l.amount;
    if (l.addToWaste) wasteTotal += l.amount;
    if (l.crewDays) crewDays += l.crewDays;
  });

  // ---- 직접 추가한 답사 항목 ----
  (Array.isArray(c?.customChecklist) ? c.customChecklist.filter((x) => x && typeof x === 'object') : []).forEach((it) => {
    const key = `custom_${it.id || it.label}`;
    if (!surveyOn(c, key)) return;
    const amount = surveyAmount(c, key, Math.min(MAX_LINE_MAN, Math.max(0, Number(it.amount) || 0))); // 라운드278 AI·직접 항목 금액 상한
    addSurcharge(key, '추가(현장)', it.label || '직접 추가 항목', it.memo || '현장에서 직접 추가', amount, 'in');
    laborTotal += amount;
  });

  // ---- 디자인·자재 번역기 고난도 디테일 할증 (인테리어·마감 현장만) ----
  const detail = detailSurcharge(c);
  if (interiorStyle && detail.rate > 0) {
    const base = laborTotal + materialTotal;
    const amount = Math.round((base * detail.rate) / 100);
    surchargeTotal += amount;
    laborTotal += amount;
    items.push({
      id: 'design_detail',
      category: '추가(디테일)',
      name: `손이 많이 가는 마감 +${detail.rate}%`,
      detail: detail.rows.map((d) => d.label).join(' · ') + ` (공사 기간 +${detail.days}일)`,
      amount,
      isSurcharge: true,
    });
  }

  // ---- 폐기물 실비 반영 (선택) ----
  if (c?.waste?.applyActual && c?.waste?.actualCost) {
    const actual = Math.min(MAX_LINE_MAN, Math.max(0, Math.round(toNum(c.waste.actualCost)))); // 라운드278 실비 상한·음수 차단
    const delta = actual - wasteTotal;
    wasteTotal = actual;
    items.push({
      id: 'waste_actual',
      category: '폐기물',
      name: '폐기물 실비(차량 기준) 반영',
      detail: c.waste.assignMode === 'mixed' ? '혼합 반출 기준 — 종류별 분리 시 절감 가능' : '종류별 분리 반출 기준',
      amount: delta,
      isAdjust: true,
    });
  }

  // ---- 답사 변동(3단계) — 견적가뿐 아니라 원가·공사일수에도 그대로 반영한다 ----
  // 예전에는 답사에서 금액을 빼도 원가가 그대로라 4단계가 '넉넉히 잡은 원가 243만보다 100만 적자'처럼
  // 실제로는 남는 현장을 적자로 보여 줬다. 변동은 '그 일이 빠지거나 붙은 것'이므로 원가도 같이 움직인다.
  const changeLogs = Array.isArray(c?.changeLogs) ? c.changeLogs.filter((x) => x && typeof x === 'object') : [];
  const signOf = (log) => (log?.type === 'decrease' ? -1 : 1);
  // 라운드763: 변동 금액·원가·일수의 진법·지수 표기('0x10'·'1e2')와 깨진
  // 타입([100]·true)이 Number()로 금액이 되어 하한을 내리던 경로를
  // 줄 편집·추가 작업과 같은 qtyNum으로 막는다.
  const priceDeltaOf = (log) => signOf(log) * Math.max(0, qtyNum(log?.amount));
  // 원가 변동: 항목에 적힌 costAmount가 있으면 그 값을, 없으면 견적 변동액과 같은 만큼 본다.
  // costFree(값만 깎기·협상)면 원가는 그대로 — 순수한 가격 흥정은 남는 돈이 줄어드는 게 맞다.
  const costDeltaOf = (log) => {
    if (log?.costFree) return 0;
    // 라운드722: 가격만 내리는 변동(빼주세요·줄여주세요·낮춰주세요·협상 조정·깎아주세요)은
    // 일이 빠진 게 아니므로 원가·하한을 같이 내리지 않는다. 범위 자체가 빠지는
    // 변동('가벽 철거 빼기로 함')은 금액·가격 말이 없으면 기존대로 원가도 준다.
    // 라운드743: 서비스로/무료로/싸게/예산 맞춤/단가·총액·견적·합계 조정/
    // '300만원에 해주세요' 같은 동의어로 바꾸거나 costAmount를 같이 적어도
    // 가격 흥정은 원가·하한을 내리지 않는다.
    if (log?.type === 'decrease') {
      const txt = `${log?.item || ''} ${log?.reason || ''}`;
      const priceOnly = /협상|깎|할인|네고|감액|싸게|저렴하게|서비스\s*(로|차원)|무료로|공짜로|덤으로|예산에\s*맞|예산\s*맞춤/.test(txt)
        || /(단가|총액|견적|합계|금액|가격|값|비용)\s*(조정|인하|감액|할인)/.test(txt)
        || /(만원|금액|가격|값|비용|부담)[^\n]{0,12}(빼|줄여|낮춰|내려|덜어)/.test(txt)
        || /(빼|줄여|낮춰|내려|덜어)\s*주/.test(txt) && /(만원|금액|가격|값|비용|손님|서비스|부담|부가세|세금)/.test(txt)
        || /\d[\d,]*\s*만원에\s*(해|받|맞춰)/.test(txt)
        // 라운드753: 봐주세요·조정/맞춰 주세요·금액 제시(300으로/삼백만원에/
        // 300만 원에/300만원으로·까지)·예산 상한·현금·계산서 없이 같은
        // 흥정 동의어로 바꿔도 원가·하한을 내리지 않는다. 일정·기간 조정은
        // 범위 변동일 수 있어 제외한다.
        || /봐\s*주|봐주실/.test(txt)
        || (/조정\s*(해|부탁)|맞춰\s*주/.test(txt) && !/일정|기간|날짜|시간/.test(txt))
        || /(?:\d[\d,]*|백|이백|삼백|사백|오백|육백|칠백|팔백|구백|천)\s*만?\s*원?\s*(?:으로|에|까지|이면)\s*(?:해|받|맞춰|하겠|진행)/.test(txt)
        || /예산이?\s*\d|예산\s*(?:최대|상한)|최대\s*\d[\d,]*\s*만|상한\s*\d[\d,]*\s*만|이\s*이상은\s*어렵|더\s*이상은\s*어렵/.test(txt)
        || /현금으로|현금\s*결제|(?:세금)?계산서\s*없이|영수증\s*없이/.test(txt)
        // 라운드763: 덜 받으세요·양보/타협/절충·손해 보고/밑지고·본전만/
        // 마진 없이/실비로·최저로/가능한 선에서·예산 부족/형편 어려움·
        // 다른 업체 비교·금액이면 계약/합시다/낼 수 있어요·부가세 포함으로
        // 같은 흥정 동의어로 바꿔도 원가·하한을 내리지 않는다. 자재를 손님이
        // 사거나 폐기물을 직접 치우는 범위 감소는 여기 걸리지 않는다.
        || /덜\s*받|양보|타협|절충|중간에서\s*만나/.test(txt)
        || /손해\s*보|밑지|본전만|원가만|마진\s*없이|남는\s*거\s*없이|이익\s*없이|수익\s*없이|공임만|재료비만|실비(?:로|만)|인건비만/.test(txt)
        || /최저로|최소로|바닥으로|한계까지|가능한\s*선|되는\s*선/.test(txt)
        || /예산이?\s*부족|돈이\s*부족|형편이?\s*어렵|사정이?\s*어렵/.test(txt)
        || /다른\s*업체|옆\s*업체|더\s*싸요|저렴한\s*곳|비교\s*견적/.test(txt)
        || /(?:\d[\d,]*|백|이백|삼백|사백|오백|육백|칠백|팔백|구백|천)\s*만?\s*원?\s*(?:으로|에|까지|이면)(?:는|은)?\s*(?:바로\s*)?(?:계약|합시다|가시|돼|낼\s*수)/.test(txt)
        || /낼\s*수\s*있는\s*돈|이상은\s*못\s*(?:냅니다|드립니다)|더는\s*못\s*드립니다/.test(txt)
        || /부가세\s*포함으로|세금\s*포함해서|계좌이체로\s*바로|선금\s*다\s*드릴|소개해\s*드릴|다음\s*공사도\s*맡길|단골인데|비수기니까/.test(txt);
      if (priceOnly) return 0;
    }
    const raw = log?.costAmount;
    const hasExplicit = raw !== null && raw !== undefined && String(raw).trim() !== '';
    return signOf(log) * Math.max(0, qtyNum(hasExplicit ? raw : log?.amount));
  };
  // 변경로그 부호·크기 오염 클램프 (라운드9 P1) — 깨진 백업의 '감소 999만'이 장부를
  // 음수 축합·고객가 0원으로 만들지 않게, 누적 감소는 변동 전 원가 규모를, 누적 증가는
  // 그 3배를 넘지 못하게 자른다. 부호는 type이 정하고 amount는 절댓값으로만 읽는다.
  const approxBaseCost = Math.max(50, laborTotal + materialTotal + wasteTotal + equipTotal + surchargeExtra);
  const clampCumulative = (deltaOf, minTotal, maxTotal) => {
    let cum = 0;
    return changeLogs.map((l) => {
      const raw = deltaOf(l);
      const next = Math.min(maxTotal, Math.max(minTotal, cum + raw));
      const eff = next - cum;
      cum = next;
      return eff;
    });
  };
  const priceDeltas = clampCumulative(priceDeltaOf, -approxBaseCost, Math.max(500, approxBaseCost * 3));
  const costDeltas = clampCumulative(costDeltaOf, -Math.round(approxBaseCost * 0.8), Math.max(500, approxBaseCost * 3));
  const adjustmentTotal = Math.round(priceDeltas.reduce((sum, v) => sum + v, 0));
  const adjustTotal = Math.round(costDeltas.reduce((sum, v) => sum + v, 0));
  const adjustDays = Math.round(changeLogs.reduce((sum, l) => sum + Math.min(365, Math.max(-365, qtyNum(l?.days))), 0) * 10) / 10; // 단축(음수)도 반영
  if (adjustTotal !== 0) {
    const grew = adjustTotal > 0;
    items.push({
      id: 'survey_adjust',
      category: '답사 변동',
      name: `답사 변동 ${changeLogs.length}건 ${grew ? '추가' : '감소'} (${grew ? '+' : ''}${adjustTotal}만)`,
      detail: changeLogs
        .map((l, i) => ({ l, d: Math.round(costDeltas[i]) }))
        .filter((x) => x.d !== 0)
        .map((x) => `${x.l.item || '변동'} ${x.d > 0 ? '+' : ''}${x.d}만`)
        .join(' · '),
      amount: adjustTotal,
      isAdjust: true,
    });
  }

  // ---- 교통비·식비 — 현장 거리와 총 연인원(명·일)으로 자동 계산 ----
  // 기준 거리(기본 15km)를 넘으면 (거리 ÷ 기준거리, 내림) × 연인원 × 1인당 추가금이 붙는다.
  const distanceKm = Math.min(500, Math.max(0, toNum(c?.distanceKm))); // 라운드258 옛 저장값도 상한
  const baseKm = Math.max(1, getRate(rates, ['travel', 'baseKm'], 15));
  const travelPer = Math.max(0, getRate(rates, ['travel', 'perWorker'], 1));
  const mealPer = Math.max(0, getRate(rates, ['meal', 'perWorker'], 1));
  const crewDayCount = Math.max(0, Math.round((crewDays + adjustDays) * 10) / 10);
  const travelUnits = distanceKm >= baseKm ? Math.floor(distanceKm / baseKm) : 0;
  const travelCost = Math.round(travelUnits * crewDayCount * travelPer);
  const mealCost = Math.round(crewDayCount * mealPer);
  const crewCost = travelCost + mealCost;
  if (crewCost > 0) {
    items.push({
      id: 'crew_cost',
      category: '노무',
      name: '교통비 · 식비',
      detail: [
        `연인원 ${crewDayCount}명·일`,
        mealPer ? `식비 ${mealPer}만/인·일` : '',
        travelUnits ? `원거리 ${distanceKm}km ÷ ${baseKm}km ${travelUnits}회 × ${travelPer}만` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      amount: crewCost,
    });
    laborTotal += crewCost;
  }
  const crew = {
    days: crewDayCount,
    distanceKm,
    baseKm,
    travelUnits,
    travelPer,
    mealPer,
    travelCost,
    mealCost,
    total: crewCost,
  };

  // ---- 작업일수 변경 자동 재계산 (라운드8) ----
  // '사람이 더 들어갑니다'(people)만 인건비·식비·교통비가 일수만큼 늘고 준다.
  // '기다리는 날'(wait)은 비용 그대로, '빨리 끝냅니다'(faster)는 같은 연인원을 압축 투입이라 비용 그대로.
  const schedEdit = c?.scheduleEdit && typeof c.scheduleEdit === 'object' ? c.scheduleEdit : {};
  // 라운드121: 일수 오입력(3650일)이 인건비를 그대로 곱하던 경로 차단 — 표시 일수와 같은 상한을 돈 계산에도 쓴다.
  const schedToDays = Math.min(MAX_SCHEDULE_DAYS, Number(schedEdit.days) || 0);
  const schedFromDays = Math.max(0.5, Math.round(((workDays || 1) + adjustDays) * 10) / 10);
  let scheduleDelta = 0;
  if (schedEdit.mode === 'people' && Number.isFinite(schedToDays) && schedToDays > 0 && Math.abs(schedToDays - schedFromDays) >= 0.1) {
    const deltaDays = schedToDays - schedFromDays;
    const laborBase = Math.max(0, laborTotal - crewCost);
    const perDayLabor = laborBase / schedFromDays;
    const crewPerDay = crewDayCount > 0 ? crewDayCount / schedFromDays : 1;
    const extraCrewDays = crewPerDay * deltaDays;
    scheduleDelta = Math.round(perDayLabor * deltaDays + extraCrewDays * (mealPer + travelUnits * travelPer));
    scheduleDelta = Math.min(MAX_LINE_MAN, scheduleDelta); // 라운드121: 일수 변경 줄도 한 줄 상한
    if (scheduleDelta < 0) scheduleDelta = Math.max(scheduleDelta, -Math.round(laborBase * 0.8));
    if (scheduleDelta !== 0) {
      items.push({
        id: 'schedule_labor',
        category: '노무',
        name: `일수 변경 인건비 (${schedFromDays}일 → ${schedToDays}일)`,
        detail: `하루 인건비 약 ${Math.round(perDayLabor)}만 × ${deltaDays > 0 ? '+' : ''}${Math.round(deltaDays * 10) / 10}일 · 식비·교통비 포함`,
        amount: scheduleDelta,
        isAdjust: true,
      });
      laborTotal += scheduleDelta;
    }
  }

  // ---- 실전 원가 절감 스위치 (보조 인력 1명 감축 — 사람을 쓰는 공종만) ----
  const helperTrades = ['demolition', 'wallpaper', 'bathroom', 'kitchen', 'plaster', 'tilewaterproof', 'combined', 'custom'];
  if (c?.cuts?.helper && helperTrades.includes(trade)) {
    const cut = Math.round(getRate(rates, ['labor', 'helper'], 17));
    items.push({
      id: 'helper_cut',
      category: '노무',
      name: '보조 인력 1명 감축',
      detail: '현장 정리·운반을 직접 하는 조건',
      amount: -cut,
      isAdjust: true,
    });
    laborTotal -= cut;
  }

  // ---- 추천 자재 세트(실속/표준/고급) 반영: 세트를 바꾸면 견적이 즉시 바뀐다 ----
  // 단, 철거·폐기물·기초·정지·인력처럼 자재 등급 개념이 없는 현장은 항상 표준(1.0)으로 계산한다.
  // (공종을 철거로 바꿨는데 예전에 고른 '고급' 세트가 남아 견적을 흔드는 일을 막는다)
  const mset = interiorStyle ? materialSetFor(c, trade) : null; // 철거·폐기물·정지엔 자재 세트 자체가 없다
  const matMul = mset && Number.isFinite(mset.mul) && mset.mul > 0 ? mset.mul : 1;
  if (matMul !== 1) {
    items.forEach((it) => {
      if (it.category === '자재') it.amount = Math.round((Number(it.amount) || 0) * matMul);
    });
    materialTotal = Math.round(materialTotal * matMul);
  }

  // ── 줄 직접 수정·추가 작업 (사람이 고친 값이 엔진값을 이긴다) ──
  const lineEdits = c?.lineEdits && typeof c.lineEdits === 'object' ? c.lineEdits : {};
  const seenKeys = {};
  items.forEach((it) => {
    const baseKey = `${it.id}:${axisOf(it)}`;
    seenKeys[baseKey] = (seenKeys[baseKey] || 0) + 1;
    it.key = seenKeys[baseKey] > 1 ? `${baseKey}#${seenKeys[baseKey]}` : baseKey;
    it.engineAmount = Number(it.amount) || 0;
    const ed = lineEdits[it.key] || lineEdits[it.id];
    if (ed) {
      const amt = ed.kind === 'qty' ? Math.round(qtyNum(ed.qty) * qtyNum(ed.unit))
        : ed.kind === 'labor' ? Math.round(qtyNum(ed.people) * qtyNum(ed.days) * qtyNum(ed.wage))
        : Math.round(qtyNum(ed.amount));
      it.amount = Math.min(MAX_LINE_MAN, Math.max(0, amt)); // 음수·과대 줄 수정 차단 (수량×단가 곱셈 폭발 포함)
      it.edited = true;
      it.editStale = ed.engineAmountMan != null && Math.abs(it.engineAmount - Number(ed.engineAmountMan)) >= Math.max(5, Math.abs(it.engineAmount) * 0.1);
      it.detail = `${it.detail || ''} · 직접 수정${ed.reason ? ` (${ed.reason})` : ''}`.trim();
    }
  });
  (Array.isArray(c?.extraLines) ? c.extraLines.filter((x) => x && typeof x === 'object') : []).forEach((x) => {
    const amt = x.kind === 'qty' ? Math.round(qtyNum(x.qty) * qtyNum(x.unit))
      : x.kind === 'labor' ? Math.round(qtyNum(x.people) * qtyNum(x.days) * qtyNum(x.wage))
      : Math.round(qtyNum(x.amount));
    items.push({
      id: `extra_${x.id}`, key: `extra_${x.id}`, category: x.axis === 'material' ? '자재' : x.axis === 'waste' ? '폐기물' : x.axis === 'equip' ? '장비' : '노무',
      name: x.name || '추가 작업', clientName: x.clientName || x.name || '추가 작업', detail: x.reason || '현장에서 추가',
      amount: Math.min(10000, Math.max(0, amt)), engineAmount: 0, isExtraLine: true, agreed: x.agreed === true,
      clientDelta: Math.min(10000, Math.max(0, x.clientDelta != null && x.clientDelta !== '' ? finiteMan(x.clientDelta) : amt)),
      conditional: x.agreed !== true, // 합의 전 추가작업은 원가·손님 가격 모두 제외, 목록으로만 표시
    });
  });

  // 항목별 포함/제외 (견적서에서 한 줄씩 끌 수 있다)
  const excludedIds = Array.isArray(c?.excludedItems) ? c.excludedItems : [];
  const excludedAmount = items
    .filter((i) => excludedIds.includes(i.id) || excludedIds.includes(i.key))
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);
  // 소형·부품 현장은 원가 바닥도 낮춘다 (에어컨 1대 철거가 30만원으로 보이지 않게)
  const costFloor = smallJob ? 12 : 30;

  // ── 4축 합계는 **줄에서 다시 센다** ─────────────────────────
  // 위에서 만든 줄(items) 하나하나가 자기 축(자재·인건비·장비·폐기물)을 갖고 있고,
  // 합계는 그 줄들의 합이다. 예전처럼 laborTotal += … 로 따로 더하지 않으므로
  // 같은 돈이 두 축에 겹쳐 들어가거나 빠지는 일이 구조적으로 생기지 않는다.
  items.forEach((it) => {
    it.amount = finiteMan(it.amount);
    it.axis = axisOf(it);
  });
  const ledger = createLedger();
  items.forEach((it) =>
    ledger.add({ ...it, phase: it.id === 'survey_adjust' ? 'change' : it.isSurcharge ? 'surcharge' : 'base' })
  );
  const countedLines = ledger.lines.filter((l) => !l.conditional && !excludedIds.includes(l.id) && !excludedIds.includes(l.key));
  const axisSum = (axis, pred = () => true) =>
    countedLines.filter((l) => l.axis === axis && pred(l)).reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
  const axisTotals = AXES.reduce((out, axis) => ({ ...out, [axis]: axisSum(axis) }), {});
  const baseAxisTotals = AXES.reduce((out, axis) => ({ ...out, [axis]: axisSum(axis, (l) => l.id !== 'survey_adjust') }), {});
  laborTotal = axisTotals.labor;
  materialTotal = axisTotals.material;
  wasteTotal = axisTotals.waste;
  equipTotal = axisTotals.equip;

  // 실지 원가(변동 전) — 견적가는 이 값으로 잡고, 답사 변동은 금액·원가에 각각 한 번씩만 더한다.
  // (변동을 원가에도 넣은 뒤 그 원가로 다시 가격을 계산하면 -40만이 -90만으로 두 번 빠진다)
  const baseLineSum = AXES.reduce((sum, axis) => sum + baseAxisTotals[axis], 0);
  let baseDirectCost = Math.max(costFloor, Math.round(baseLineSum));
  if (baseDirectCost > Math.round(baseLineSum)) {
    // 최소 공사비 하한을 적용하면 그 차액도 줄로 남긴다 (합계 = 줄 합계 불변식)
    const gap = baseDirectCost - Math.round(baseLineSum);
    const floorLine = { id: 'cost_floor', category: '추가(현장)', name: '최소 공사비 하한', detail: '출동·현장 확인·마감 최소선', amount: gap, axis: 'labor' };
    items.push(floorLine);
    ledger.add(floorLine);
    baseAxisTotals.labor += gap;
    axisTotals.labor += gap;
    laborTotal += gap;
  }
  let totalDirectCost = Math.max(costFloor, baseDirectCost + adjustTotal);
  // 축합 = 원가 불변식 — 변동 감소가 원가 바닥을 뚫으면 그 차액도 줄로 남긴다
  const axisSumNow = AXES.reduce((sum, axis) => sum + axisTotals[axis], 0);
  if (totalDirectCost > axisSumNow) {
    const gap = totalDirectCost - axisSumNow;
    const floorLine = { id: 'cost_floor_adjust', category: '추가(현장)', name: '최소 공사비 하한', detail: '변동 감소 후에도 출동·마감 최소선 유지', amount: gap, axis: 'labor' };
    items.push(floorLine);
    ledger.add(floorLine);
    axisTotals.labor += gap;
    laborTotal += gap;
  }

  // 라운드531 전수 크리틱: 합의 추가작업은 원가(amount)와 손님 합의금
  // (clientDelta)이 따로 있다. 원가를 가격 산출 원가에 넣고 합의금까지
  // 더하면 17만 합의가 손님 가격 +40만으로 이중 반영됐다(화면 문구는
  // "그만큼 더해집니다"). 가격 산출에서는 합의 추가 원가를 빼고,
  // 손님 가격에는 합의금만 한 번 더한다. 원가·남는 돈·하한에는 그대로 남는다.
  const agreedExtraLines = items.filter((i) => i.isExtraLine && i.agreed && !excludedIds.includes(i.id) && !excludedIds.includes(i.key));
  const agreedExtraCost = agreedExtraLines.reduce((sum, i) => sum + Math.max(0, Number(i.amount) || 0), 0);
  const agreedExtraDeltaEarly = agreedExtraLines.reduce((sum, i) => sum + (Number(i.clientDelta) || 0), 0);
  const priceBaseCost = Math.max(0, baseDirectCost - agreedExtraCost);

  // ---- 관공서 공고: 설계내역서 확인 전까지 실행원가를 수주금액의 80%로 넉넉히 잡는다 ----
  // (일반 15평 공식으로 두면 2,720만짜리 공고가 원가 338만으로 보여 '남는 돈 +2,382만' 착시가 생긴다)
  const bidPriceMan = Math.round(Number(c?.bid?.bidPrice || 0) / 10000) || Math.round(Number(c?.bidBudget) || 0);
  const isBid = bidPriceMan > 0;
  const bidCostFloor = isBid ? Math.round(bidPriceMan * 0.8) : 0;
  if (isBid && totalDirectCost < bidCostFloor) {
    const gap = bidCostFloor - totalDirectCost;
    items.push({
      id: 'bid_cost_floor',
      category: '추가(공고)',
      name: '공고 실행원가 보정 (수주금액의 80%)',
      detail: '설계내역서·물량 확인 전까지 넉넉히 잡은 실행원가',
      amount: gap,
      isAdjust: true,
    });
    totalDirectCost += gap;
    baseDirectCost += gap;
    // 축 합계도 같이 올려야 분류 합계 = 기본 원가가 맞는다
    axisTotals.labor += gap;
    laborTotal += gap;
  }
  // 공고 원가 메모는 내부 값(bidNote)으로만 둔다 — 손님 문서·이웃 안내문에 새면 안 된다
  const bidNote = isBid ? `공고 수주금액 ${bidPriceMan.toLocaleString('ko-KR')}만의 80%를 실행원가 하한으로 반영` : '';
  if (isBid) {
    const work = workTypeLabel(c?.bid?.workTypes) || info.label;
    targetSummary = `${String(c?.bid?.title || c?.title || '공고').slice(0, 40)} · ${work} · 수주금액 ${bidPriceMan.toLocaleString('ko-KR')}만원`;
  }

  const markedItems = items.map((i) => ({ ...i, excluded: excludedIds.includes(i.id) || excludedIds.includes(i.key) }));
  const lineEditWarnings = markedItems
    .filter((i) => i.edited && !i.excluded)
    .flatMap((i) => {
      const eng = Number(i.engineAmount) || 0;
      const amt = Number(i.amount) || 0;
      if (amt < 0) return [`'${i.name}' 줄을 음수(${amt}만원)로 고쳤습니다 (원래 ${eng}만원). 실수면 되돌려 주세요.`];
      if (amt === 0 && eng > 0) return [`'${i.name}' 줄을 0원으로 고쳤습니다 (원래 ${eng}만원). 실수면 되돌려 주세요.`];
      // 라운드122: 원래 줄이 작아도(20만 미만) 극단 편집은 경고한다 — 소모품 10만→9,999만이 경고 없이 나가던 구멍.
      if (amt >= MAX_LINE_MAN || (amt >= eng * 10 && amt - eng >= 50) || (eng >= 20 && amt <= eng * 0.05)) return [`'${i.name}' 줄을 ${eng}만원에서 ${amt}만원으로 극단적으로 고쳤습니다. 오타가 아닌지 확인해 주세요.`];
      if (eng >= 20 && Math.abs(amt - eng) >= Math.max(50, eng * 0.6)) return [`'${i.name}' 줄을 ${eng}만원에서 ${amt}만원으로 크게 고쳤습니다. 맞는 금액인지 확인해 주세요.`];
      return [];
    });
  // 라운드122: 합의 추가 작업이 상한(1억)에 닿으면 입력 오타 가능성을 문서 게이트에서 막는다.
  markedItems.filter((i) => i.isExtraLine && i.agreed && !i.excluded && Number(i.amount) >= MAX_LINE_MAN)
    .forEach((i) => lineEditWarnings.push(`추가 작업 '${i.name}' 금액이 ${Number(i.amount).toLocaleString('ko-KR')}만원으로 극단적으로 큽니다. 오타가 아닌지 확인해 주세요.`));
  // 라운드121: 직접 계획·일수 변경으로 만든 줄이 상한에 닿아도 같은 게이트로 막는다.
  markedItems.filter((i) => !i.isExtraLine && !i.edited && !i.conditional && !i.excluded && Number(i.amount) >= MAX_LINE_MAN)
    .forEach((i) => lineEditWarnings.push(`'${i.name}' 금액이 ${Number(i.amount).toLocaleString('ko-KR')}만원으로 극단적으로 큽니다. 인원·일수·단가(만원 단위)를 확인해 주세요.`));
  // 라운드121: 원래 일수의 6배를 넘는 일수 변경(3650일 오입력 등)은 최종 문서 전에 확인받는다.
  if (schedEdit.mode === 'people' && schedToDays >= 30 && schedToDays > schedFromDays * 6) {
    lineEditWarnings.push(`작업일수를 ${schedFromDays}일에서 ${schedToDays}일로 극단적으로 늘렸습니다. 숫자가 맞는지 확인해 주세요.`);
  }
  const lineEditSevereWarnings = lineEditWarnings.filter((w) => /0원으로|음수|극단적으로/.test(w));

  // ── 마진·예비비 ──────────────────────────────────────────────
  // 폐기물 단독은 자재·시공이 아니라 차량 실비를 그대로 받는 일이다. 일반 시공 마진(22~35%)을
  // 얹으면 2.5톤 한 차가 113만원이 되어 현실 시세(85~95만)를 벗어나고 반차는 26만으로 손해가 된다.
  // → 운용 마진 13%(10~15% 구간), 예비비 0%(차량 실비는 시공처럼 흔들리지 않는다).
  const wasteOnly = trade === 'waste';
  const WASTE_MARGIN = WASTE_QUOTE_MARGIN;
  const marginTouched =
    typeof c?.marginRate === 'number' && Number.isFinite(c.marginRate) && (!wasteOnly || c.marginRate !== TRADES.waste.defaultMargin);
  const marginTarget = marginTouched ? c.marginRate : wasteOnly ? WASTE_MARGIN : info.defaultMargin;
  // 폐기물 단독은 차량 실비를 그대로 받는 일 — 다른 공종에서 물려받은 20~35% 마진이 남아 있어도
  // 운용 마진 상한(15%)까지만 적용해 현실 시세(2.5톤 85~95만)를 넘지 않게 한다.
  let safeMargin = wasteOnly
    ? Math.min(15, Math.max(5, marginTarget))
    : Math.min(60, Math.max(5, marginTarget));

  let clientPrice;
  const customPrice = manwonAmountOf(c?.customClientPrice);

  // ---- 2026 넉넉히 잡은 보호: 예비비(안전 버퍼) ----
  // 원가를 그대로 믿지 않고 5~8% 예비비를 더한 '넉넉히 잡은 원가'로 견적가를 낸다.
  const bufferDefault = getRate(rates, ['buffer'], 6);
  let bufferRate = Math.max(
    0,
    Math.min(15, typeof c?.bufferRate === 'number' && Number.isFinite(c.bufferRate) ? c.bufferRate : bufferDefault)
  );
  if (wasteOnly && (!(typeof c?.bufferRate === 'number' && Number.isFinite(c.bufferRate)) || c.bufferRate === bufferDefault)) bufferRate = 0;
  let costBuffer = Math.round((totalDirectCost * bufferRate) / 100);
  let costWithBuffer = totalDirectCost + costBuffer;

  // 주방 싱크대+상판은 도급 매입가(설치 포함)다 — 일반 마진을 다시 얹으면 도급가에
  // 마진+노무가 이중으로 붙는다. 매입액에는 통과·관리 마진 10%만, 나머지에 일반 마진.
  const passThroughCost = ['kitchen', 'combined'].includes(trade) && sanityKind !== 'counterOnly'
    ? countedLines.filter((l) => ['sink', 'top'].includes(l.id)).reduce((sum, l) => sum + Math.max(0, Number(l.amount) || 0), 0)
    : 0;
  const passThroughMargin = RATE_BOOK.kitchen.passThroughMargin;
  const suggestedFromCost = (baseCost, buf, margin) => {
    const pass = Math.min(passThroughCost, baseCost);
    const own = Math.max(0, baseCost - pass);
    return Math.round((own * (1 + buf / 100)) / (1 - margin / 100) + pass / (1 - passThroughMargin / 100));
  };

  const minJobBase = getRate(rates, ['minimumJob'], 40);
  // 소형 전체철거·원복(12평 이하) 손님 가격 하한 150만 — 고정비(출동·차량·최소 인력) 방어.
  // 부분·마감 단품에는 적용하지 않는다(간판 36만이 150만이 되면 안 된다).
  // v3: 기간 성격으로 가른 소형 전체철거(하루형=kind finish로 표시)도 하한을 받는다.
  // 마감재만으로 범위를 확인한 소형 단품은 제외한다.
  const expectedDaysAnswered = (c?.calibrationVersion || 1) >= 3 ? Math.min(30, Math.max(0, toNum(c?.demolition?.expectedDays))) : 0;
  const durationAnswered = (c?.calibrationVersion || 1) >= 3 && (['oneDay', 'twoDay', 'multiDay'].includes(c?.demolition?.durationKind) || expectedDaysAnswered >= 4) && c?.demolition?.scopeConfirmed !== true;
  const smallDemolitionMin = trade === 'demolition' && (['full', 'restore'].includes(demolitionKind) || durationAnswered) && demolitionPyung > 0 && demolitionPyung <= 12 && c?.survey?.wasteExcluded !== true
    ? getRate(rates, ['minimumDemolitionSmall'], 150)
    : 0;
  const minJob = Math.max(smallJob ? Math.min(20, minJobBase) : minJobBase, smallDemolitionMin);
  // 보정 v3 구간 계수 — 기간 답이 있고 원복·구조·품목이 아닌 전체철거만.
  // 원가는 그대로 두고 손님 가격만 시장 분포 쪽으로 옮긴다 (sanity 조정과 같은 성격).
  // 라운드10: 계단식을 앵커 보간으로 바꿔 35→36평 절벽을 없앴다 (rate-book segmentFactorFor).
  const segmentEligible = durationAnswered && trade === 'demolition' && !['restore', 'structural', 'partial'].includes(demolitionKind) && demolitionPyung > 0;
  const segmentFactor = opts._segmentFactorOff ? 1
    : segmentEligible
    ? segmentFactorFor(demolitionPyung)
      // 며칠형 기간 계수 (라운드11) — 며칠형만 체계적으로 싸게 나오던 편향 교정
      * (c?.demolition?.durationKind === 'multiDay' || expectedDaysAnswered >= 4 ? RATE_BOOK.demolition.multiDayFactor : 1)
      // 예상 일수 4일+ 추가 계수 (라운드13) — 3일 이하는 기존 가격 그대로
      * (expectedDaysAnswered >= 4 ? RATE_BOOK.demolition.fourDayFactor : 1)
    : 1;
  // 원복 설비 많은 업종 계수 (라운드10) — 범위 확인된 원복 + 음식·주점·미용 업종만 상향.
  const restoreTradeText = `${ownNotes} ${c?.spaceType || ''} ${c?.placeText || ''}`;
  const restoreTradeFactor = (c?.calibrationVersion || 1) >= 3 && trade === 'demolition' && demolitionKind === 'restore' && c?.demolition?.scopeConfirmed === true
    && RATE_BOOK.demolition.restoreTradePattern.test(restoreTradeText)
    ? RATE_BOOK.demolition.restoreTradeFactor
    : 1;
  const priceFactor = segmentFactor * restoreTradeFactor;
  const applySegmentFactor = (price) => (priceFactor === 1 ? price : Math.round(price * priceFactor));
  // 단조 하한 (라운드10) — 더 큰 집이 더 싸게 나가지 않게 한다.
  // 구간 계수가 내려가는 구간(30평+)과 소형 하한이 끝나는 구간(12~18평)에서는
  // 원가 계단(인원·차량) 때문에 1평 작은 집보다 싸지는 역전이 생길 수 있다.
  // 같은 조건으로 1평 작은 집 가격을 하한으로 쓴다 (60평 이하 철거만, 재귀 깊이 최대 55).
  const monotonicBounds = () => {
    if (opts._mono === false || trade !== 'demolition' || demolitionKind === 'partial' || demolitionKind === 'structural') return { floor: 0, cap: 0 };
    if ((c?.calibrationVersion || 1) < 3) return { floor: 0, cap: 0 }; // 옛 현장 금액 고정 원칙
    if (customPrice !== null || isBid || !(demolitionPyung > 5) || demolitionPyung > 130) return { floor: 0, cap: 0 }; // 라운드13: 60평+ 평탄 해소로 130평까지 연장
    const smaller = { ...c, sizeValue: String(Math.max(1, demolitionPyung - 1)), sizeUnit: '평' };
    const smallerPrice = computeEstimate(smaller, opts).suggestedPrice || 0;
    // 기울기 하한 — 평탄 구간(같은 금액이 여러 평 이어지는 구간)을 푼다.
    // 며칠형은 +0.5%/평(라운드11), 하루·이틀형은 2평마다 최소 +1만(라운드12 —
    // +0.5%/평을 하루·이틀형에 주면 holdout이 나빠져 완만하게만 건다).
    let floor = smallerPrice;
    if (segmentEligible && !opts._segmentFactorOff) {
      // 라운드13 번들A: 하루·이틀·며칠 모두 +0.25%/평 기울기 (기존 +1만/2평·며칠 0.5% 대체)
      floor = Math.ceil(smallerPrice * (1 + RATE_BOOK.demolition.multiDaySlope));
    } else if (Math.round(demolitionPyung) % RATE_BOOK.demolition.gentleSlopeEveryPyung === 0) {
      floor = smallerPrice + 1;
    }
    // 점프 캡 (라운드12) — 인원·차량 계단이 겹쳐 한 평에 +48% 뛰는 가격을
    // 1평 작은 집의 +15%까지로 눌러 계단을 몇 평에 나눠 반영한다.
    const cap = Math.floor(smallerPrice * (1 + RATE_BOOK.demolition.jumpCapRate));
    return { floor, cap };
  };
  const { floor: monoFloor, cap: jumpCap } = monotonicBounds();
  // 앱 계산가가 넉넉히 잡은 원가 이하로 나가지 않게 — 인력 1명 청구 26만 < 원가 30만 같은 적자 확정가 방지.
  // 점프 캡보다 원가 방어·최소 고객가·단조 하한이 우선한다(적자 가격으로 캡을 맞추지 않는다).
  const clampSuggested = (price, buf) => {
    let v = price;
    if (jumpCap > 0 && v > jumpCap) v = jumpCap;
    // 라운드46 적자 회피: 하한 = 예비비 포함 원가 ÷ (1−최소마진 8%). 신호등 빨강 기준과 같은 값.
    const defenseFloor = Math.ceil(priceBaseCost * (1 + buf / 100) / 0.92);
    if (v < defenseFloor) v = defenseFloor;
    if (minJob > 0 && v < minJob) v = minJob;
    if (monoFloor > v) v = monoFloor;
    return v;
  };
  const rawSuggested = applySegmentFactor(suggestedFromCost(priceBaseCost, bufferRate, safeMargin));
  let suggestedPrice = clampSuggested(rawSuggested, bufferRate);
  const minApplied = minJob > 0 && rawSuggested < minJob;
  let quotedLabor = null;
  if (trade === 'labor' && customPrice === null) {
    const people = capQty(sizeUnit === '명' && sizeVal > 0 ? sizeVal : Math.max(1, parseInt(sizeVal, 10) || 1), 100);
    const days = Math.min(365, Math.max(1, parseInt(c?.laborDays, 10) || 1));
    quotedLabor = Math.round(people * days * laborChargeOf(rates, notes));
    // 청구 단가가 원가보다 낮으면 원가 최소 금액까지 올린다(적자 확정가 금지)
    quotedLabor = Math.max(quotedLabor, Math.ceil(priceBaseCost * (1 + bufferRate / 100) / 0.92));
  }
  let baseClientPrice = customPrice !== null ? Math.max(customPrice, 0) : quotedLabor !== null ? quotedLabor : suggestedPrice;

  // ── 관공서 공고: 부를 금액은 공고 수주금액이다 ────────────────────────────
  // 예전에는 1,500만 공고에 실행원가 80%(1,200만)·마진 25%로 1,590만을 제시해
  // 공고금액을 넘는 금액이 화면에 떴다. 낙찰금액은 수주금액을 넘지 않으므로
  // 손님이 직접 부른 금액·직접 입력가가 없으면 수주금액으로 잡고 마진을 그 안에서 보여 준다.
  const bidLocked = isBid && customPrice === null && quotedLabor === null;

  // 현장 변동(추가·감소) 누적 — 위에서 뽑은 값을 그대로 쓴다 (견적가에만 더하지 않고 원가에도 반영했다)

  // 앱이 계산한 최종 견적(참고용) — 단가·변동을 모두 반영한 값
  let appClientPrice = bidLocked
    ? Math.max(0, bidPriceMan + adjustmentTotal)
    : Math.max(0, baseClientPrice + adjustmentTotal);

  // 내가 부른 금액(손님에게 실제로 부른 합의가) — 있으면 이 금액이 최종 견적이다.
  // 답사 변동·자재 변경을 이미 반영해 손님과 말한 숫자이므로, 앱 계산가로 다시 더하지 않는다.
  const calledPrice = manwonAmountOf(c?.calledPrice);
  const hasCalledPrice = calledPrice !== null;
  const agreedExtraDelta = agreedExtraDeltaEarly;
  clientPrice = Math.max(0, finiteMan((calledPrice !== null ? calledPrice : appClientPrice) + agreedExtraDelta));

  // ── 시세 상식 검증 (v3.20, engine/sanity.js) ─────────────────────────────
  // 전 공종(철거·폐기물·인력·욕실·주방·타일·도배·바닥·필름·도장·전기·방수·창호·목공·복합)의
  // 계산 결과가 규모별 현실 시세 [min, 보통, 보통, max]를 벗어나면 마진·예비비를 자동으로 조정한다.
  // 부대비용·현장 할증까지 포함한 최종 손님 가격으로 판정한다 — 빼고 보면 시세 high를
  // 넘었는데도 초록이 뜨고, 화면마다 초과분이 달라진다(숫자 단일화).
  const surchargeShare = 0;
  const sanityParts = {
    vehicle: wasteVehicleCost,
    ticket: wasteTicket,
    people: laborPeople,
    days: laborDaysN || (plannedCrew ? plannedCrew.days : workDays),
    charge: laborCharge,
    crew: plannedCrew ? plannedCrew.crew : 0,
    labor: laborTotal,
    material: materialTotal,
    waste: wasteTotal,
    equip: equipTotal,
    lifting: lifting ? lifting.cost : 0,
    floor: lifting ? lifting.floor : 0,
  };
  // 규모 미정이어도 추정 계산의 기준 규모는 공종 기본값으로 본다(금액이 갑자기 싸지지 않게).
  // 단, 그 규모를 확정처럼 표시하지 않는다 — calc.sizeUnknown으로 화면·문서가 '추정'이라고 밝힌다.
  const assumedSize = { demolition: [15, '평'], combined: [15, '평'], wallpaper: [24, '평'], tilewaterproof: [12, '㎡'], plaster: [10, '평'], window: [6, '㎡'], groundwork: [20, '㎡'], film: [9.9, '㎡'] }[trade];
  const sanitySize = sizeVal > 0 && sizeUnit !== '모름' ? [sizeVal, sizeUnit] : assumedSize || [sizeVal, sizeUnit];
  let sanity = marketSanity({
    trade,
    kind: demolitionKind || sanityKind,
    units: demolitionUnits,
    sizeValue: sanitySize[0],
    sizeUnit: sanitySize[1],
    notes,
    subScopes: c?.subScopes || c?.includedScopes || [],
    bathroomMode: effectiveBathroomMode(c),
    kitchenMode: c?.kitchen?.mode === 'counterOnly' || isCounterOnlyText(notes) ? 'counterOnly' : '',
    bathroomPremium: c?.bathroom?.premium === 'premium600',
    fullInterior: c?.fullInterior === true,
    tons: wasteTons,
    people: laborPeople,
    days: laborDaysN,
    baseCost: priceBaseCost,
    cost: Math.max(0, totalDirectCost - agreedExtraCost),
    bufferRate,
    margin: safeMargin,
    price: Math.round(Math.max(0, clientPrice - agreedExtraDelta)),
    disabled: isBid ? 'bid' : '',
    locked: customPrice !== null || hasCalledPrice || bidLocked || quotedLabor !== null,
  });
  if (sanity.adjusted) {
    safeMargin = sanity.margin;
    bufferRate = sanity.bufferRate;
    costBuffer = Math.round((totalDirectCost * bufferRate) / 100);
    costWithBuffer = totalDirectCost + costBuffer;
    // 시세 조정으로 다시 계산해도 점프 캡·단조 하한은 같은 규칙으로 적용한다 (라운드12)
    suggestedPrice = clampSuggested(applySegmentFactor(suggestedFromCost(priceBaseCost, bufferRate, safeMargin)), bufferRate);
    baseClientPrice = customPrice !== null ? Math.max(customPrice, 0) : quotedLabor !== null ? quotedLabor : suggestedPrice;
    appClientPrice = bidLocked ? Math.max(0, bidPriceMan + adjustmentTotal) : Math.max(0, baseClientPrice + adjustmentTotal);
    clientPrice = Math.max(0, finiteMan((calledPrice !== null ? calledPrice : appClientPrice) + agreedExtraDelta));
    const compare = Math.round(clientPrice);
    sanity = { ...sanity, price: compare, position: marketPosition(compare, sanity.band) };
  }

  const bandMaxForDisplay = Number(sanity?.band?.max) || 0;
  const priceDisplayCap = !isBid && bandMaxForDisplay > 0 ? Math.max(bandMaxForDisplay * 4, bandMaxForDisplay + 5000) : 0;
  const priceOverBand = priceDisplayCap > 0 && clientPrice > priceDisplayCap;
  const displayClientPrice = priceOverBand ? Math.round(priceDisplayCap) : clientPrice;
  const displayAppClientPrice = priceDisplayCap > 0 && appClientPrice > priceDisplayCap ? Math.round(priceDisplayCap) : appClientPrice;
  const vatAmount = c?.includeVat ? Math.round(clientPrice * 0.1) : 0;
  const finalPrice = clientPrice + vatAmount;
  const netProfit = clientPrice - totalDirectCost;
  const marginPercent = clientPrice > 0 ? Math.round((netProfit / clientPrice) * 100) : 0;
  const isBelowBreakEven = netProfit <= 0;
  const netProfitBuffered = clientPrice - costWithBuffer;
  const marginBuffered = clientPrice > 0 ? Math.round((netProfitBuffered / clientPrice) * 100) : 0; // 넉넉히 잡은(예비비 포함) 마진

  // 수금 계획 (기본 계약금 30 / 중도 40 / 잔금 30)
  const planInput = c?.paymentPlan && typeof c.paymentPlan === 'object' ? c.paymentPlan : {};
  const planRatio = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback;
  };
  const plan = {
    deposit: planRatio(planInput.deposit, 30),
    mid: planRatio(planInput.mid, 40),
    balance: planRatio(planInput.balance, 30),
  };
  // 라운드733: 60/60/-20처럼 음수·100% 초과 비율로 합계만 100으로 위장하면
  // planSum 검사를 통과했다. 원본 비율이 범위를 벗어나면 planInvalid로 표시해
  // 문서 게이트가 막는다 (금액 자체는 위 클램프로 이미 안전하게 계산된다).
  const planInvalid = ['deposit', 'mid', 'balance'].some((key) => {
    const v = planInput[key];
    if (v === undefined || v === null || v === '') return false;
    // 라운드743: true·[30]·{} 같은 깨진 타입이 Number()로 1·30·NaN이 되어
    // 합계만 100으로 위장하던 경로를 막는다 — 숫자·숫자 문자열만 받는다.
    if (typeof v !== 'number' && !(typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v.trim()))) return true;
    const n = Number(v);
    return !Number.isFinite(n) || n < 0 || n > 100;
  });
  // 계약금+중도금이 100%를 넘으면 비율대로 줄인다 — 지급합이 최종가를 넘는 문서 방지
  if (plan.deposit + plan.mid > 100) {
    const scale = 100 / (plan.deposit + plan.mid);
    plan.deposit = Math.round(plan.deposit * scale * 10) / 10;
    plan.mid = Math.round((100 - plan.deposit) * 10) / 10;
  }
  const enteredBalance = plan.balance;
  plan.balance = Math.round((100 - plan.deposit - plan.mid) * 10) / 10;
  // 합계 표시는 입력한 비율 기준 — 100%가 아니면 화면이 경고한다. 금액은 잔금=나머지로 맞춘다.
  const planSum = Math.round((plan.deposit + plan.mid + enteredBalance) * 10) / 10;
  const depositAmount = Math.min(Math.round(finalPrice), Math.round((finalPrice * plan.deposit) / 100));
  // 반올림으로 합계가 최종가를 넘지 않게 중도금에서 캡을 건다 (50/50/0에서 244>243 방지, 라운드13)
  const midAmount = Math.min(Math.max(0, Math.round(finalPrice) - depositAmount), Math.round((finalPrice * plan.mid) / 100));
  const balanceAmount = Math.max(0, Math.round(finalPrice - depositAmount - midAmount));
  const payments = {
    deposit: { ratio: plan.deposit, amount: depositAmount },
    mid: { ratio: plan.mid, amount: midAmount },
    balance: { ratio: plan.balance, amount: balanceAmount },
  };
  const paid = paidOf(c); // 입금 단일 원장 합계 — 홈·4단계·5단계가 같은 기록을 본다
  const remaining = Math.max(0, finalPrice - paid);
  const balanceRatio = plan.balance;
  const remainingRatio = finalPrice > 0 ? Math.round((remaining / finalPrice) * 100) : 0;

  const missingInfos = [];
  const isPartialJob = trade === 'demolition' && !!partialOf(c).on;
  // 규모 미정 판정은 한 곳에서 — 비어 있거나 '모름'이거나, 분류가 채운 가정 규모
  // (sizeEstimated, 라운드12 전 현장은 가정값이 sizeValue에 남아 있다)면 미정이다.
  // 게이트·문서·구간 추정이 전부 이 값을 본다.
  const kitchenLengthKnown = trade === 'kitchen' && c?.kitchen?.lengthAnswered === true && Number(c?.kitchen?.lengthM) > 0;
  const calcSizeUnknown = !isPartialJob && !kitchenLengthKnown && (c?.sizeEstimated === true || !sizeVal || sizeUnit === '모름');
  if (!c?.photos?.length) missingInfos.push('현장 사진');
  // 부분 철거는 품목·수량이 곧 규모다 — '공사 규모·층수'를 비었다고 보지 않는다
  if (calcSizeUnknown) missingInfos.push('공사 규모');
  if (!isPartialJob && !lifting.floor && !/\d+층/.test(notes)) missingInfos.push('층수·엘베');
  if (trade === 'unclassified') missingInfos.push('공종');

  // 공사일수 — 앞 단계(가견적·최종·시공·문서)가 모두 같은 하루를 쓰도록 최종값을 하나로 정한다.
  // 답사에서 일정이 늘거나 줄면(예: '하루 더 걸림 +1일') 그만큼 반영한다.
  const baseWorkDays = workDays > 0 ? workDays : estimateWorkDays(c, { trade });
  workDays = Math.max(0.5, Math.round((baseWorkDays + adjustDays) * 10) / 10);
  const schedDays = Number(c?.scheduleEdit?.days);
  if (Number.isFinite(schedDays) && schedDays > 0) workDays = Math.max(0.5, Math.min(MAX_SCHEDULE_DAYS, Math.round(schedDays * 10) / 10));
  if (!Number.isFinite(workDays) || workDays <= 0) workDays = 1;
  workDays = Math.min(365, workDays);

  // 인원 × 일수 추천 — 철거는 위에서 계산했고, 나머지 공종은 실제 투입 인원이 정해져 있다
  if (!plannedCrew) {
    const team = { wallpaper: 2, bathroom: 2, kitchen: 2, tilewaterproof: 2, plaster: 2, window: 2, combined: 3, carpentry: 1, electric: 1, plumbing: 1, film: 1, repair: 1, waste: 1, labor: 1, groundwork: 2 }[trade] || 1;
    plannedCrew = {
      crew: team,
      days: workDays,
      why: team > 1 ? `${josa(TRADES[trade]?.short || '시공', '은/는')} ${team}명이 나눠 하면 원가가 가장 적게 듭니다` : `1명이 ${workDays}일 처리`,
    };
  } else if (plannedCrew.days !== workDays) {
    // 답사에서 일정이 늘었으면 추천 일수도 같이 맞춘다 (한 화면에 4일·5일이 섞이면 안 된다)
    plannedCrew = {
      ...plannedCrew,
      days: workDays,
      why: adjustDays > 0 ? `답사에서 일정이 늘어 ${plannedCrew.crew}명 × ${workDays}일로 잡았습니다` : plannedCrew.why,
    };
  }

  // 구간 추정 — 실제/예측 비율 분포 기반 보통/넓은 범위 + 신뢰도(내부 전용, 손님 문서 비노출)
  const interval = estimateInterval({
    trade,
    kind: demolitionKind || sanityKind,
    pyung: demolitionPyung || toPyung(sizeVal, sizeUnit, 0),
    price: clientPrice,
    band: sanity.band,
    sizeUnknown: calcSizeUnknown,
    scopeConfirmed: intervalFacts.scopeConfirmed,
    durationKnown: intervalFacts.durationKnown,
    durationKind: intervalFacts.durationKind || '',
    breakingKnown: intervalFacts.breakingKnown,
    placeKnown: intervalFacts.placeKnown,
    wasteKnown: intervalFacts.wasteKnown,
    wasteExcluded: intervalFacts.wasteExcluded,
    subsidyKnown: intervalFacts.subsidyKnown,
    subsidyNeeded: intervalFacts.subsidyNeeded,
    subsidyBasis: intervalFacts.subsidyBasis || '',
    restoreBaselineKnown: intervalFacts.restoreBaselineKnown,
    restoreBaselineNeeded: intervalFacts.restoreBaselineNeeded,
    restoreBaseline: intervalFacts.restoreBaseline || '',
    placeUnknown: intervalFacts.placeUnknown,
    scopeUnknown: intervalFacts.scopeUnknown,
    wasteUnknown: intervalFacts.wasteUnknown,
    subsidyUnknown: intervalFacts.subsidyUnknown,
    baselineUnknown: intervalFacts.baselineUnknown,
    durationUnknown: intervalFacts.durationUnknown,
    breakingUnknown: intervalFacts.breakingUnknown,
    floorKnown: !!lifting.floor || /\d+층/.test(notes),
    restorePartialHint: demolitionKind === 'restore' && /가벽|텍스|샷시|천장만|바닥만/.test(ownNotes),
    bidLocked,
  });

  // ── 안전선 (라운드51) — "이 정도 받으면 적자는 아니다" ──────────────
  // 하한(원가+예비비÷0.92)은 원가 유추가 틀리면 적자를 못 막는다. 공정별
  // 잔여 꼬리 버퍼(백테스트 P75 축소 잠정값, interior-bottomup-r51.md)를
  // 얹은 안전선을 따로 두고, 식별 질문이 끝나야만 초록으로 보여준다.
  const SAFE_BUFFER = { wallpaper: 0.17, kitchen: 0.24, tilewaterproof: 0.42, bathroom: 0.6, demolition: 0.35, combined: 0.45, plaster: 0.4, film: 0.3, window: 0.3, repair: 0.3, carpentry: 0.3, electric: 0.25, plumbing: 0.25, groundwork: 0.35, waste: 0.1, labor: 0.1 };
  const safeBuffer = SAFE_BUFFER[trade] ?? 0.35;
  const floorPrice51 = Math.ceil(costWithBuffer / 0.92);
  // 식별 완료 판정 — 단일 표(identifyAxes)를 본다 (라운드66 P0-1·P0-2).
  // 복합·부분 철거 답도 c에서 직접 읽고, 전용 축 없는 공종은 현장 조건 확인이 필요하다.
  const identifyMissing = identifyMissingAxes(c, {
    trade,
    sizeUnknown: calcSizeUnknown,
    sizeVal,
    sizeUnit,
    partialDemolition: demolitionKind === 'partial',
  });
  // 줄 편집 자기참조 하한 방지 (라운드66 P1-1 → 라운드722 강화): 편집·항목 제외로
  // 원가를 깎으면 하한도 같이 내려가 경고가 사라졌다. 하한은 항상 편집·제외 전
  // 엔진 원가 기준 아래로 내려가지 않는다(25% 인하+원래 하한-10도 하한 아래다).
  // 제외한 줄은 문서 제외사항에 명시되고, 노무·폐기물 제외는 게이트가 따로 막는다.
  // 예비비를 직접 낮춘 경우에도 엔진 하한은 기본 예비비 기준으로 지킨다.
  const engineDirectCost = Math.round(items
    .filter((i) => !i.conditional && i.id !== 'cost_floor' && i.id !== 'cost_floor_adjust')
    .reduce((sum, i) => sum + (Number(i.engineAmount ?? i.amount) || 0), 0));
  const engineBufferRate = wasteOnly ? (bufferRate || 0)
    : Math.max(bufferRate || 0, typeof c?.bufferRate === 'number' && Number.isFinite(c.bufferRate) ? bufferDefault : 0);
  const engineFloorPrice = engineDirectCost > 0 ? Math.ceil((engineDirectCost * (1 + engineBufferRate / 100)) / 0.92) : floorPrice51;
  const lineEditShrinkPct = engineDirectCost > 0
    ? Math.max(0, Math.round(((engineDirectCost - totalDirectCost) / engineDirectCost) * 1000) / 10) : 0;
  const effectiveFloorPrice = Math.max(floorPrice51, engineFloorPrice);
  // 안전선도 엔진 원가 기준 아래로 표시하지 않는다 (줄 편집으로 안전선이 같이 내려가던 구멍).
  const safeFloor = Math.max(
    Math.ceil((totalDirectCost * (1 + safeBuffer)) / 0.92),
    engineDirectCost > 0 ? Math.ceil((engineDirectCost * (1 + safeBuffer)) / 0.92) : 0,
    effectiveFloorPrice
  );
  const identifyComplete = identifyMissing.length === 0;
  const safetyLevel = clientPrice > 0 && clientPrice < effectiveFloorPrice ? 'danger'
    : !identifyComplete ? 'unknown'
    : clientPrice >= safeFloor ? 'safe' : 'caution';
  const safetyMessage = safetyLevel === 'danger' ? `이 아래로 받으면 적자 위험이에요 (하한 ${effectiveFloorPrice.toLocaleString('ko-KR')}만원${lineEditShrinkPct >= 10 ? ` · 줄 편집·제외로 원가가 ${lineEditShrinkPct}% 줄었어요` : ''})`
    : safetyLevel === 'unknown' ? '범위를 확인해야 안전선을 정할 수 있어요 — 확인 질문에 먼저 답해 주세요'
    : safetyLevel === 'safe' ? `이 정도 받으면 적자는 아니에요 (안전선 ${safeFloor.toLocaleString('ko-KR')}만원)`
    : `남을 수도, 모자랄 수도 있어요 — 안전선 ${safeFloor.toLocaleString('ko-KR')}만원 쪽이 안전해요`;
  // 공정 순서·양생 연결 (라운드51): 달력일 = 작업일 + 양생 대기. 식비는
  // 연인원(작업일) 기준이라 양생 대기일에는 붙지 않는다. 복합은 공종
  // 순차 합산이 이미 workDays에 반영돼 있다(병행 겹침 없음 명시).
  // 안전선 근거 풀어보기 (라운드51) — 버퍼를 위험 요인별로 나눠 금액으로 보여준다.
  // 수정(줄·수량·단가·일수)이 들어오면 totalDirectCost가 바뀌어 전부 같이 갱신된다.
  const bufferAmount = Math.round(totalDirectCost * safeBuffer);
  const RISK_SPLIT = {
    demolition: [['폐기물 양이 늘어날 수 있어요', 0.45], ['범위가 넓어질 수 있어요', 0.35], ['일정이 늘어날 수 있어요', 0.2]],
    bathroom: [['배관·방수 상태가 나쁠 수 있어요', 0.4], ['도기·타일 등급이 올라갈 수 있어요', 0.35], ['일정이 늘어날 수 있어요', 0.25]],
    wallpaper: [['바탕 상태가 나쁠 수 있어요', 0.5], ['자재가 더 들 수 있어요', 0.25], ['일정이 늘어날 수 있어요', 0.25]],
    kitchen: [['길이·설비가 달라질 수 있어요', 0.45], ['자재값이 오를 수 있어요', 0.3], ['일정이 늘어날 수 있어요', 0.25]],
  };
  const riskRows = (RISK_SPLIT[trade] || [['범위가 넓어질 수 있어요', 0.4], ['자재값이 오를 수 있어요', 0.3], ['일정이 늘어날 수 있어요', 0.3]])
    .map(([label, share]) => ({ label, amount: Math.round(bufferAmount * share) }));
  const safetyExplain = {
    cost: Math.round(totalDirectCost),
    axis: { labor: Math.round(laborTotal), material: Math.round(materialTotal), waste: Math.round(wasteTotal), equip: Math.round(equipTotal) },
    bufferRate: Math.round(safeBuffer * 100),
    bufferAmount,
    risks: riskRows,
    floorPrice: effectiveFloorPrice,
    safeFloor,
    targetMarginAmount: Math.max(0, Math.round(clientPrice - costWithBuffer)),
    marginTargetRate: safeMargin,
    overBufferNote: `일이 버퍼 ${bufferAmount.toLocaleString('ko-KR')}만원보다 더 늘어나면, 안전선으로 받아도 남는 돈이 줄기 시작해요. 하한 ${effectiveFloorPrice.toLocaleString('ko-KR')}만원 아래로 받으면 원가만으로도 적자예요.`,
  };
  const procPlan = processPlan(c, { trade, workDays });
  const cureDays = procPlan.cureDays;
  const calendarDays = Math.round((workDays + cureDays) * 10) / 10;

  return {
    trade,
    tradeLabel,
    calibrationVersion: c?.calibrationVersion || 1,
    demolitionKind,
    demolitionScopeKind: c?.demolition?.scopeKind || '',
    demolitionScopeConfirmed: c?.demolition?.scopeConfirmed === true,
    demolitionBreaking: c?.demolition?.breaking || '',
    segmentFactor,
    restoreTradeFactor,
    demolitionDurationKind: (c?.calibrationVersion || 1) >= 3 && ['oneDay', 'twoDay', 'multiDay'].includes(c?.demolition?.durationKind) ? c.demolition.durationKind : '',
    targetSummary: calcSizeUnknown ? `규모 미정(추정) · ${targetSummary}` : targetSummary,
    // 규모 미정 손님 요약에는 가정 규격(3.2m·1칸·13.2㎡ 등)을 남기지 않는다 (라운드12)
    clientSummary: calcSizeUnknown
      ? clientSafeText(targetSummary).replace(/\d+(?:\.\d+)?\s*(?:평|㎡|칸|개소|톤|명|m)/g, '규모 미정')
      : clientSafeText(targetSummary),
    interiorStyle,
    materialSet: mset,
    items: markedItems,
    lineEditWarnings,
    lineEditSevereWarnings,
    excludedIds,
    excludedAmount,
    baseLabor,
    baseMaterial,
    laborTotal,
    materialTotal,
    axisTotals,
    ledgerLines: ledger.lines,
    wasteTotal,
    equipTotal,
    surchargeTotal,
    surchargeExtra,
    // 견적서 '폐기물 ○대' 표기용 — 화면·문서가 같은 대수를 쓰게 한다
    wasteTrucks: (() => {
      const w = markedItems.find((i) => /폐기물/.test(i.category || '') && !i.excluded && Number(i.amount) > 0);
      const m = w && String(w.name || '').match(/(\d+)\s*대/);
      return m ? Number(m[1]) : Math.max(1, parseInt(c?.waste?.trucks, 10) || 1);
    })(),
    detailSurcharge: detail,
    lifting,
    crew,
    crewCosts: crew,
    totalDirectCost,
    bufferRate,
    costBuffer,
    costWithBuffer,
    netProfitBuffered,
    marginBuffered,
    marginTarget: safeMargin,
    suggestedPrice,
    baseClientPrice,
    appClientPrice,
    calledPrice,
    hasCalledPrice,
    adjustmentTotal,
    agreedExtraDelta,
    adjustTotal,
    adjustDays,
    crewPlan: plannedCrew,
    scheduleDelta,
    scheduleFromDays: schedFromDays,
    scheduleMode: schedEdit.mode || '',
    changeLogs,
    clientPrice,
    displayClientPrice,
    displayAppClientPrice,
    priceDisplayCap: Math.round(priceDisplayCap),
    priceOverBand,
    customPrice,
    vatAmount,
    finalPrice,
    netProfit,
    marginPercent,
    isBelowBreakEven,
    // 예상 범위 = 구간 추정의 보통 범위(P25~P75). 넓은 범위·중앙값·신뢰도는 interval에 있다.
    interval,
    passThrough: passThroughCost > 0 ? { amount: passThroughCost, marginRate: passThroughMargin } : null,
    restoreDefense: intervalFacts.restoreDefense === true,
    rangeMin: interval.typicalLow,
    rangeMax: interval.typicalHigh,
    rangeBase: clientPrice,
    minimumDefense: effectiveFloorPrice,
    // 하한(원가+최소마진 8%) — 이 아래로 부르면 적자 위험. 가격 인하와 분리해 고정한다(라운드46).
    floorPrice: effectiveFloorPrice,
    belowFloor: clientPrice > 0 && clientPrice < effectiveFloorPrice,
    engineDirectCost,
    engineFloorPrice,
    effectiveFloorPrice,
    lineEditShrinkPct,
    safeFloor,
    safeBuffer,
    safetyLevel,
    safetyMessage,
    safetyExplain,
    identifyComplete,
    identifyMissing,
    baseIncluded: (() => {
      const it = markedItems.find((i) => i.id === 'full_package' && !i.excluded && Number(i.amount) !== 0);
      return it ? { amount: Math.round(Number(it.amount) || 0), processes: it.bundleProcesses || baseIncludedInfo(c?.subScopes || [], it.amount).processes, separateProcesses: it.separateProcesses || [], bundled: true } : null;
    })(),
    estimateStage: estimateStage(identifyComplete),
    customerQuestions: customerQuestions(trade, c?.subScopes),
    siteChecklist: siteChecklist(trade, c?.subScopes),
    cureDays,
    calendarDays,
    minApplied,
    minJob,
    plan,
    planSum,
    planInvalid,
    payments,
    paid,
    remaining,
    balanceRatio,
    remainingRatio,
    missingInfos,
    isBid,
    bidNote,
    bidPriceMan,
    bidCostFloor,
    isUncertain: missingInfos.length >= 2,
    // 규모를 모르는 현장 — 화면·견적·보낼 글이 '추정'이라고 밝혀야 한다 (기본 평수 확정 표시 금지)
    sizeUnknown: calcSizeUnknown,
    displayTotal: priceOverBand ? displayClientPrice + Math.round(displayClientPrice * (c?.includeVat ? 0.1 : 0)) : finalPrice,
    // '보통 시세 안내' — 범위·현재 위치·왜 이 금액인지까지 화면이 그대로 읽는다
    sanity: {
      ...sanity,
      fullPrice: clientPrice,
      surchargeShare,
      cost: totalDirectCost,
      margin: marginPercent,
      why: marketWhy({ ...sanity, cost: totalDirectCost, margin: marginPercent, fullPrice: clientPrice, parts: sanityParts }),
    },
    marketBand: sanity.band,
    workDays,
  };
}

// 카드/현황판용 짧은 요약
export function caseSummary(c) {
  const calc = computeEstimate(c);
  return {
    price: calc.displayTotal,
    cost: calc.totalDirectCost,
    costWithBuffer: calc.costWithBuffer,
    profit: calc.netProfitBuffered, // 화면마다 같은 '남는 돈 (넉넉히 잡아도)' 하나만 쓴다
    profitBuffered: calc.netProfitBuffered,
    margin: calc.marginPercent,
    marginBuffered: calc.marginBuffered,
    bufferRate: calc.bufferRate,
    below: calc.isBelowBreakEven,
  };
}
