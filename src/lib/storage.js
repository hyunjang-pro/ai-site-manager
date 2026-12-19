// 저장·예시 데이터 — LocalStorage 자동 저장
import { STORAGE_KEY, TRADES, STAGE_KEYS, COLLECTION_STAGES } from './constants.js';
import { autoCaseTitle } from './title.js';
import { emptyWasteScopes } from './waste.js';
import { DEFAULT_RATES, cloneRates, mergeRates } from './rates.js';
import { migratePayments, storedManwonOf } from './payments.js';
import { kstToday, normalizeISODate } from './date.js';
import { inferPlace } from './place.js';
import { normalizeContactLog } from './contactLog.js';
import { normalizeDefectLog } from './defectLog.js';
import { normalizeWasteLog } from './wasteLog.js';
import { normalizeSafetyChecks } from './safetyCheck.js';
import { normalizeMaterialReturns, normalizeCrewLog, normalizeEquipmentLog, normalizeSatisfaction, normalizeReferralLog } from './siteRecords.js';
import { normalizeCompetitorQuotes, normalizeVisitLog, normalizeStockLog, normalizeVehicleLog } from './opsRecords.js';
import { normalizeDiaryLog, normalizeOptionLog, normalizeMaterialSpecLog, normalizeDelayLog } from './diaryRecords.js';
import { normalizeFinishChecks, normalizeKeyLog, normalizeDocLog } from './closingRecords.js';
import { normalizeComplaintLog, normalizePartnerLog, normalizeAccessLog, normalizeDeliveryLog, normalizeThanksSentDate } from './fieldRecords.js';

const todayISO = () => kstToday();

function baseCase(overrides = {}) {
  const trade = overrides.trade || 'demolition';
  const info = TRADES[trade];
  return {
    id: `case-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: todayISO(),
    updatedAt: todayISO(),
    title: '새 현장',
    clientName: '',
    clientPhone: '',
    location: '',
    region: '안동',
    trade,
    place: '', // commercial/residential — 장소 질문 답 (라운드30)
    sizeValue: '',
    sizeUnit: info.defaultUnit,
    notes: '',
    supplement: '',
    rawInput: '',
    ocrRaw: '',
    photos: [],
    // v3 — 시공 시작일·자재 세트·업체별 발주 체크
    startDate: '',
    workDays: '',
    materialSet: '',
    orderChecks: {},
    subsidyCheck: {},
    design: { preset: '', keywords: '', details: [] },
    waste: {
      scopes: emptyWasteScopes(),
      trucks: '',
      heavy: false,
      applyActual: false,
      actualCost: 0,
      assignMode: 'separated',
    },
    wasteVehicle: '',
    asbestos: { builtYear: '', usage: 'unknown', ceiling: 'unknown', roof: 'unknown', insulation: 'no', areaSqm: '' },
    lifting: { floor: '', elevator: 'unknown', ladderAllowed: 'unknown', carryDistance: '', mode: '' },
    demolition: { mode: '', items: [], access: '', exterior: false, scopeKind: '', scopeConfirmed: false, breaking: '', bathIncluded: false, durationKind: '', expectedDays: '', restoreBaseline: '' }, // scopeKind: fixture/strip/finish/restore/structural, restoreBaseline: fixture/finish, durationKind: oneDay/twoDay/multiDay, ''=미확인
    calibrationVersion: 3, // 보정 v3 (라운드9: 기간 성격 분기+인원 배치) — 기존 저장 현장은 sanitize에서 옛 버전 고정
    fullInterior: false, // 집 전체·올수리 — 기본 포함 공정 보정
    survey: {},
    surveyAmounts: {},
    tradeName: '',
    subScopes: [],
    customChecklist: [],
    subsidyApplicant: { shopName: '', owner: '', bizNo: '', closeDate: '', address: '', areaSqm: '' },
    excludedScopes: [],
    customPlan: { people: '', days: '', wage: '', material: '', equip: '', waste: '' },
    aiAnalysis: null,
    preview: null,
    evidence: {},
    marginRate: info.defaultMargin,
    bufferRate: undefined, // 만들 때 단가표의 예비비를 복사
    laborDays: 1,
    tileWork: { mode: 'both' },
    // 시공 식별 답 (라운드34) — 기본값은 현행 가격과 같고, 질문에서 고른 것만 반영한다.
    // bathroom.mode: ''|fixtureOnly(도기만), premium: ''|premium600,
    // includeDemolition/includeWaterproof/includeWaste: false일 때만 제외.
    bathroom: { scope: '', method: '', mode: '', premium: '', partialWaterproof: false, methodAnswered: false, includeAnswered: false, sharedDemolition: '' },
    kitchen: { scope: '', method: '', mode: '', sharedDemolition: '' },
    wallpaper: { baseTier: '', baseTierAnswered: false, moldRemoval: false }, // baseTier: ''/basic(기본)|mid(띄움·부직포)|full(풀공정 초배)
    plaster: { heating: false, tile: false },
    extraWorks: [],
    excludedWorks: [],
    smsStrength: true,
    bid: null,
    customClientPrice: '',
    calledPrice: '', // 내가 손님께 실제로 부른 금액(만원) — 비우면 앱 계산가로 계산
    includeVat: false,
    stage: 'prelim',
    collection: 'deposit_wait',
    paidAmount: 0,
    paymentsLog: [], // 입금 기록 [{date,amount,memo}] — 있으면 합계가 받은 돈
    contactLog: [], // 손님 연락 기록 [{id,date,kind,memo}] — 내부 전용, 문서에 안 나감 (라운드155)
    defectLog: [], // 하자·보증 기록 [{id,date,text,done,doneDate}] — 내부 전용 (라운드164)
    wasteLog: [], // 폐기물 실제 반출 기록 [{id,date,vehicle,trips,costMan,memo}] — 내부 전용 (라운드166)
    safetyChecks: {}, // 착공 전 안전 점검 {id:{done,date}} — 내부 전용 (라운드167)
    materialReturns: [], // 자재 반품·교환 기록 — 내부 전용 (라운드171)
    crewLog: [], // 인부 출역·일당 정산 기록 — 내부 전용 (라운드172)
    equipmentLog: [], // 장비 대여·반납 기록 — 내부 전용 (라운드173)
    satisfaction: { score: 0, askedDate: '', reviewAskedDate: '', reviewDone: false, memo: '' }, // 만족·후기 (라운드174)
    referralLog: [], // 재방문·소개 기록 — 내부 전용 (라운드175)
    competitorQuotes: [], // 경쟁 견적 메모 — 내부 전용, 원가 복사 금지 (라운드176)
    visitLog: [], // 현장 방문 예약 — 내부 전용 (라운드177)
    stockLog: [], // 자재 재고·창고 기록 — 내부 전용 (라운드178)
    vehicleLog: [], // 차량·유류 기록 — 내부 전용 (라운드179)
    diaryLog: [], // 현장 일지 — 내부 전용 (라운드181)
    optionLog: [], // 손님 선택 옵션 기록 — 내부 전용 (라운드182)
    materialSpecLog: [], // 자재 브랜드·모델 기록 — 내부 전용 (라운드183)
    delayLog: [], // 공사 중단·연기 기록 — 내부 전용 (라운드184)
    finishChecks: {}, // 입주 청소·마무리 체크 {id:{done,date}} — 내부 전용 (라운드187)
    keyLog: [], // 열쇠·출입 기록 — 내부 전용, 비밀번호 자체는 안 적음 (라운드188)
    docLog: [], // 공사 보험·안전 서류 — 내부 전용 (라운드189)
    complaintLog: [], // 손님 민원·요청 기록 — 내부 전용 (라운드191)
    partnerLog: [], // 협력업체 연락처·평가 — 내부 전용 (라운드192)
    accessLog: [], // 현장 주차·엘베 예약 — 내부 전용 (라운드193)
    deliveryLog: [], // 자재 납품 확인 — 내부 전용 (라운드194)
    thanksSentDate: '', // 완료 감사 문자 보낸 날 (라운드195)
    paymentPlan: { deposit: 30, mid: 40, balance: 30 },
    gates: {
      deposit: false,
      midPaid: false,
      lift: { notice: false, protect: false, neighbor: false, ladder: false },
      waterproof: { startedAt: '', checks: { level: false, h24: false, beforeDrain: false }, belowOk: false },
      strip: false,
      primer: false,
      dry: false,
      demo: false,
      water: false,
      gas: false,
      measure: false,
      separate: false,
      plan: false,
      evidence: false,
      donePhoto: false,
      defect: false,
      balancePaid: false,
    },
    changeLogs: [],
    lineEdits: {}, // 줄 직접 수정 {key:{kind,qty,unit,people,days,wage,amount,engineAmountMan,reason,at}}
    extraLines: [], // 현장에서 발견한 추가 작업 [{id,name,clientName,axis,amount,clientDelta,agreed,reason,at}]
    quoteVersions: [], // 발행한 보낸 견적 기록 스냅샷 (보낸 버전은 수정·삭제 불가)
    editJournal: [], // 바꾼 내역·되돌리기 [{at,label,before,after}]
    placeAnswer: '', // 부모님이 답한 장소 (commercial/residential) — 추론과 분리 (라운드32)
    placeInferred: '', // 자동 추론 장소 — 답처럼 굳히지 않는다
    actuals: { days: '', waitDays: '', crewDays: '', costMan: '', contractMan: '', sentMan: '', settledMan: '', identify: {}, note: '' }, // 실측: 발송가(자동/수동)·계약가·정산가·식별 답 정답 여부 (라운드31)
    scheduleEdit: { days: '', mode: '' }, // mode: people|wait|faster
    crew: [],
    dispatch: { date: '', time: '08:00', endTime: '', dayPay: '', payDay: '', vehicle: '1톤 포터', safetyEdu: true, meeting: '', parking: '' },
    agencyFeeRate: 10,
    negotiation: { proposal: '' },
    // 이 현장을 만들 때의 단가표 — 나중에 설정을 바꿔도 이 값으로 계속 계산된다
    unitPriceSnapshot: cloneRates(overrides.unitPriceSnapshot || DEFAULT_RATES),
    ...overrides,
  };
}

function scopes(on = {}) {
  const base = emptyWasteScopes();
  Object.entries(on).forEach(([k, area]) => {
    base[k] = { on: true, area };
  });
  return base;
}

const SEED_CASES = [
  baseCase({
    id: 'case-demolition',
    createdAt: '2026-11-14',
    title: '안동 풍산읍 15평 상가 원상복구 철거',
    clientName: '김 사장님',
    clientPhone: '010-0000-0001',
    location: '안동시 풍산읍 상가 2층',
    region: '안동',
    trade: 'demolition',
    sizeValue: 15,
    sizeUnit: '평',
    notes: '집게차 포함, 천장 텍스·경량벽체·데코타일 철거. 2층, 엘베 없음.',
    supplement: '',
    design: { preset: 'value', keywords: '철거 원상복구', details: [] },
    waste: { scopes: scopes({ floor: 45, ceiling: 45, wall: 10 }), trucks: 3, heavy: false, applyActual: false, actualCost: 0, assignMode: 'separated' },
    asbestos: { builtYear: '1996', usage: 'nonhouse', ceiling: 'tex', roof: 'unknown', insulation: 'no', areaSqm: '45' },
    lifting: { floor: 2, elevator: 'no', ladderAllowed: 'no', carryDistance: 20, mode: 'carry' },
    survey: { noElevator: true, longCarry: false, wasteIncluded: true, scopeCreep: true, protectLevel: true },
    evidence: { floor: true, wall: true, ceiling: true, hallway: true, elevator: true, neighbor: false },
    marginRate: 20,
    customClientPrice: 374,
    stage: 'balance',
    collection: 'balance_wait',
    paidAmount: 330,
    gates: {
      deposit: true,
      lift: { notice: true, protect: true, neighbor: true, ladder: true },
      waterproof: { startedAt: '', checks: {}, belowOk: false },
      separate: true,
      plan: true,
      evidence: true,
      donePhoto: true,
      defect: false,
      balancePaid: false,
    },
    dispatch: { date: '2026-11-15', time: '08:00', vehicle: '1톤 포터', safetyEdu: true },
  }),
  baseCase({
    id: 'case-wallpaper',
    createdAt: '2026-11-18',
    title: '포항 두호동 24평 빌라 도배·장판',
    clientName: '이 주무관',
    clientPhone: '010-0000-0002',
    location: '포항시 북구 두호동 빌라 3층',
    region: '포항',
    trade: 'wallpaper',
    sizeValue: 24,
    sizeUnit: '평',
    notes: '합지 + 1.8T 장판 실속형, 엘베 없음 3층, 빈집.',
    design: { preset: 'wood', keywords: '화이트 우드 밝게', details: [] },
    waste: { scopes: scopes({ floor: 55 }), trucks: 1, heavy: false, applyActual: false, actualCost: 0, assignMode: 'separated' },
    lifting: { floor: 3, elevator: 'no', ladderAllowed: 'yes', carryDistance: 15, mode: 'carry' },
    survey: { noElevator: true, residential: false, wasteIncluded: true },
    marginRate: 20,
    customClientPrice: 324,
    stage: 'survey',
    collection: 'deposit_wait',
    paidAmount: 0,
    gates: { deposit: false, lift: { notice: false, protect: false, neighbor: false, ladder: false } },
    dispatch: { date: '2026-11-22', time: '08:00', vehicle: '1톤 포터', safetyEdu: true },
  }),
  baseCase({
    id: 'case-bathroom',
    createdAt: '2026-11-12',
    title: '구미 형곡동 32평 아파트 욕실 1칸',
    clientName: '박영희 고객님',
    clientPhone: '010-0000-0003',
    location: '구미시 형곡동 아파트 8층',
    region: '구미',
    trade: 'bathroom',
    sizeValue: 1,
    sizeUnit: '칸',
    notes: '전체 철거 후 600각 포세린, 아메리칸스탠다드 도기.',
    design: { preset: 'premium', keywords: '호텔식 욕실', details: [] },
    asbestos: { builtYear: '1997', usage: 'house', ceiling: 'tex', roof: 'unknown', insulation: 'no', areaSqm: '12' },
    waste: { scopes: scopes({ tile: 12, fixture: 0 }), trucks: 1, heavy: true, applyActual: false, actualCost: 0, assignMode: 'separated' },
    lifting: { floor: 8, elevator: 'yes', ladderAllowed: 'unknown', carryDistance: 20, mode: 'elevator' },
    survey: { protectLevel: true, wasteIncluded: true },
    marginRate: 30,
    customClientPrice: 560,
    stage: 'prelim',
    collection: 'deposit_wait',
    paidAmount: 0,
  }),
  baseCase({
    id: 'case-kitchen',
    createdAt: '2026-11-05',
    title: '안동 용상동 주방 3.2m 싱크대 교체',
    clientName: '최민수 고객님',
    clientPhone: '010-0000-0004',
    location: '안동시 용상동 아파트 5층',
    region: '안동',
    trade: 'kitchen',
    sizeValue: 3.2,
    sizeUnit: 'm',
    notes: '기본형(무늬 필름) 싱크대 + 인조대리석 상판, 기존 후드 재사용.',
    design: { preset: 'modern', keywords: '모던 화이트', details: [] },
    waste: { scopes: scopes({ kitchen: 4 }), trucks: 1, heavy: false, applyActual: false, actualCost: 0, assignMode: 'separated' },
    lifting: { floor: 5, elevator: 'yes', ladderAllowed: 'unknown', carryDistance: 25, mode: 'elevator' },
    survey: { residential: true, protectLevel: true, wasteIncluded: true },
    marginRate: 25,
    customClientPrice: 450,
    stage: 'working',
    collection: 'mid_paid',
    paidAmount: 260,
    gates: {
      deposit: true,
      lift: { notice: true, protect: true, neighbor: true, ladder: false },
      demo: true,
      water: true,
      gas: true,
      measure: true,
      donePhoto: false,
      defect: false,
      balancePaid: false,
    },
    dispatch: { date: '2026-11-19', time: '08:30', vehicle: '1톤 포터', safetyEdu: true },
  }),
  baseCase({
    id: 'case-closed-wall',
    createdAt: '2026-10-28',
    title: '안동 옥동 32평 실크 도배·장판',
    clientName: '정 사장님',
    clientPhone: '010-0000-0005',
    location: '안동시 옥동 아파트 12층',
    region: '안동',
    trade: 'wallpaper',
    sizeValue: 32,
    sizeUnit: '평',
    notes: '실크 벽지 + 2.2T 장판, 엘베 사용.',
    marginRate: 20,
    customClientPrice: 452,
    stage: 'closed',
    collection: 'settled',
    paidAmount: 452,
    lifting: { floor: 12, elevator: 'yes', ladderAllowed: 'unknown', carryDistance: 20, mode: 'elevator' },
    gates: { deposit: true, lift: { notice: true, protect: true, neighbor: true, ladder: false }, strip: true, primer: true, dry: true, donePhoto: true, defect: true, balancePaid: true },
  }),
  baseCase({
    id: 'case-closed-demo',
    createdAt: '2026-10-15',
    title: '예천읍 20평 상가 철거',
    clientName: '한 대표님',
    clientPhone: '010-0000-0006',
    location: '예천군 예천읍 상가 1층',
    region: '예천',
    trade: 'demolition',
    sizeValue: 20,
    sizeUnit: '평',
    notes: '경량벽체·천장 철거, 집게차 1회, 1층.',
    marginRate: 20,
    customClientPrice: 520,
    stage: 'closed',
    collection: 'settled',
    paidAmount: 520,
    lifting: { floor: 1, elevator: 'no', ladderAllowed: 'yes', carryDistance: 10, mode: 'carry' },
    gates: { deposit: true, lift: { notice: true, protect: true, neighbor: true, ladder: true }, separate: true, plan: true, evidence: true, donePhoto: true, defect: true, balancePaid: true },
  }),
];

// 저장 파일이 오래됐거나 일부가 깨져도 앱이 죽지 않게, 예전 현장은 지금 기본값으로 한 번 덮어 읽는다.
// (배열·객체 자리에 문자열이 들어간 경우가 실제로 있었다 — 그대로 쓰면 화면이 하얗게 죽는다)
// 배열은 '배열인지'만 보지 않고 원소까지 거른다 — extraLines:[null] 같은 깨진 백업이
// 계산·판단 표시을 throw시켜 장부 전체가 흰 화면이 되던 경로를 여기서 끊는다.
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const finiteOr = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
// 금액·규모 상한 — 1e308 같은 값이 들어와도 Infinity 견적이 나가지 않게 자른다
const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
// 라운드542: 백업·병합으로 온 금액이 '17만원·삼십만원' 문자열이면 0으로
// 지워져 합의금이 사라졌다. 금액 칸은 공용 파서로 읽는다.
// 라운드723: 저장본 금액 문자열은 5자리 이상 원 단위·₩·전각까지 읽는다.
const manwonOf = (v) => storedManwonOf(v);
// 같은 id·같은 내용의 돈줄 복사본은 한 번만 남긴다 (라운드723).
const dedupeIdenticalById = (rows) => {
  const seen = new Set();
  return rows.filter((x) => {
    const id = typeof x?.id === 'string' ? x.id.trim() : '';
    if (!id) return true;
    const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]`
      : (v && typeof v === 'object'
        ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`
        : JSON.stringify(v ?? null)));
    const key = `${id}|${stable({ ...x, id })}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
const clampMan = (v, min, max, fallback) => {
  const n = manwonOf(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export function sanitizeStoredCase(c, rates) {
  if (!isObj(c)) return null;
  const base = baseCase({ trade: TRADES[c.trade] ? c.trade : 'demolition' });
  const merged = { ...base, ...c };
  ['waste', 'asbestos', 'lifting', 'design', 'customPlan', 'tileWork', 'plaster', 'dispatch', 'gates', 'subsidyApplicant', 'negotiation', 'paymentPlan', 'demolition', 'lineEdits', 'actuals', 'scheduleEdit'].forEach((k) => {
    if (!isObj(merged[k])) merged[k] = base[k];
  });
  ['survey', 'surveyAmounts', 'orderChecks', 'subsidyCheck', 'evidence', 'preview', 'bathroom', 'kitchen', 'wallpaper'].forEach((k) => {
    if (!isObj(merged[k])) merged[k] = base[k];
  });
  // 객체 배열 — null·문자열·숫자 원소는 버린다
  ['customChecklist', 'changeLogs', 'crew', 'extraLines', 'quoteVersions', 'editJournal', 'photos', 'contactLog', 'defectLog', 'wasteLog', 'materialReturns', 'crewLog', 'equipmentLog', 'referralLog', 'competitorQuotes', 'visitLog', 'stockLog', 'vehicleLog', 'diaryLog', 'optionLog', 'materialSpecLog', 'delayLog', 'keyLog', 'docLog', 'complaintLog', 'partnerLog', 'accessLog', 'deliveryLog'].forEach((k) => {
    // 라운드711: 객체맵 형태로 저장된 기록이 전량 소실됐다 — 값 배열로 복구한다.
    // 라운드723: 객체맵 키가 id다. 승계하지 않으면 다른 폰의 [{id:'p1'}]와
    // 병합 때 같은 기록이 둘로 갈라져 돈이 이중합산된다.
    const raw = Array.isArray(merged[k]) ? merged[k]
      : (isObj(merged[k]) ? Object.entries(merged[k]).map(([key, v]) => (isObj(v)
        ? { ...v, id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : key.trim() } : v)) : []);
    merged[k] = raw.filter(isObj);
  });
  if (isObj(merged.paymentsLog)) {
    merged.paymentsLog = Object.entries(merged.paymentsLog).map(([key, v]) => (isObj(v)
      ? { ...v, id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : key.trim() } : v));
  }
  // 문자열 배열
  ['subScopes', 'excludedScopes', 'extraWorks', 'excludedWorks', 'excludedItems'].forEach((k) => {
    // 라운드691: 같은 범위가 중복 누적되면 그 공종이 여러 번 계산됐다.
    merged[k] = [...new Set((Array.isArray(merged[k]) ? merged[k] : []).filter((x) => typeof x === 'string'))];
  });
  // 중첩 객체가 깨진 경우까지 기본값으로 메운다 (gates.lift 등)
  merged.gates = { ...base.gates, ...merged.gates, lift: { ...base.gates.lift, ...(isObj(merged.gates.lift) ? merged.gates.lift : {}) } };
  merged.dispatch = { ...base.dispatch, ...merged.dispatch };
  merged.design = { ...base.design, ...merged.design, details: Array.isArray(merged.design.details) ? merged.design.details.filter(isObj) : [] };
  merged.demolition = { ...base.demolition, ...merged.demolition, items: Array.isArray(merged.demolition.items) ? merged.demolition.items.filter(isObj) : [] };
  merged.waste = { ...base.waste, ...merged.waste, scopes: isObj(merged.waste.scopes) ? merged.waste.scopes : base.waste.scopes };
  merged.bathroom = { ...base.bathroom, ...merged.bathroom };
  merged.kitchen = { ...base.kitchen, ...merged.kitchen };
  merged.wallpaper = { ...base.wallpaper, ...merged.wallpaper };
  // 라운드651~654: 불리언이 'false'/'true' 문자열로 저장되면 참 오독(게이트
  // 열림·미장 난방 184만 과대·합의금 소실)이 됐다. 전 모듈 플래그를 실제
  // 불리언으로 맞춘다 — 기록 정규화(=== true)보다 먼저 해야 한다.
  const boolStr = (v) => v === true || v === 'true' || v === 1;
  const coerceFlags = (obj, keys) => { if (isObj(obj)) keys.forEach((k) => { if (k in obj) obj[k] = boolStr(obj[k]); }); };
  coerceFlags(merged, ['archived', 'finalQuote', 'taxInvoice', 'titleAuto', 'coherenceAck', 'sizeEstimated', 'sizeUnconfirmed', 'needsCheck']);
  coerceFlags(merged.dispatch, ['safetyEdu']);
  coerceFlags(merged.plaster, ['heating', 'tile']);
  coerceFlags(merged.bathroom, ['partialWaterproof', 'methodAnswered', 'includeAnswered', 'lengthAnswered']);
  coerceFlags(merged.kitchen, ['lengthAnswered']);
  coerceFlags(merged.wallpaper, ['baseTierAnswered', 'moldRemoval']);
  if (isObj(merged.survey)) Object.keys(merged.survey).forEach((k) => {
    if (typeof merged.survey[k] === 'string' && ['true', 'false'].includes(merged.survey[k])) merged.survey[k] = merged.survey[k] === 'true';
  });
  if (isObj(merged.evidence)) Object.keys(merged.evidence).forEach((k) => {
    if (typeof merged.evidence[k] === 'string' && ['true', 'false'].includes(merged.evidence[k])) merged.evidence[k] = merged.evidence[k] === 'true';
  });
  if (isObj(merged.gates)) {
    Object.keys(merged.gates).forEach((k) => {
      if (typeof merged.gates[k] === 'string' && ['true', 'false'].includes(merged.gates[k])) merged.gates[k] = merged.gates[k] === 'true';
    });
    coerceFlags(merged.gates.lift, ['notice', 'protect', 'neighbor', 'ladder']);
    if (isObj(merged.gates.waterproof)) {
      coerceFlags(merged.gates.waterproof, ['belowOk']);
      if (isObj(merged.gates.waterproof.checks)) Object.keys(merged.gates.waterproof.checks).forEach((k) => {
        const v = merged.gates.waterproof.checks[k];
        if (typeof v === 'string' && ['true', 'false'].includes(v)) merged.gates.waterproof.checks[k] = v === 'true';
      });
    }
  }
  Object.values(merged.orderChecks || {}).forEach((v) => coerceFlags(v, ['done']));
  ['extraLines', 'changeLogs'].forEach((k) => (merged[k] || []).forEach((x) => coerceFlags(x, ['agreed'])));
  if (isObj(merged.waste?.scopes)) Object.values(merged.waste.scopes).forEach((v) => {
    coerceFlags(v, ['on']);
    if (isObj(v) && typeof v.area === 'string') { const m = v.area.trim().match(/^(\d+(?:\.\d+)?)\s*(?:㎡|m2|평)?$/i); if (m) v.area = Number(m[1]); }
  });
  // 기록 완료·지급·반납 표시 'true' 문자열 소실 방지 (라운드658)
  ['defectLog', 'materialReturns', 'competitorQuotes', 'visitLog', 'vehicleLog', 'diaryLog', 'optionLog', 'materialSpecLog', 'docLog', 'complaintLog', 'partnerLog', 'accessLog'].forEach((k) => (merged[k] || []).forEach((x) => coerceFlags(x, ['done'])));
  (merged.crewLog || []).forEach((x) => coerceFlags(x, ['paid']));
  (merged.equipmentLog || []).forEach((x) => coerceFlags(x, ['returned']));
  (merged.keyLog || []).forEach((x) => coerceFlags(x, ['returned']));
  (merged.deliveryLog || []).forEach((x) => coerceFlags(x, ['received']));
  (merged.delayLog || []).forEach((x) => coerceFlags(x, ['resumed']));
  (merged.referralLog || []).forEach((x) => coerceFlags(x, ['converted']));
  (merged.stockLog || []).forEach((x) => coerceFlags(x, ['used']));
  if (isObj(merged.satisfaction)) coerceFlags(merged.satisfaction, ['reviewDone']);
  (merged.quoteVersions || []).forEach((x) => coerceFlags(x, ['finalQuote']));
  // 시공 식별 답 정규화 (라운드34 교차검수) — 깨진 값은 기본값으로 되돌리고,
  // 도기만 모드에 남은 프리미엄처럼 죽은 상태는 저장 단계에서 정리한다.
  if (!['', 'fixtureOnly', 'tileOnly', 'singleFixture'].includes(merged.bathroom.mode)) merged.bathroom.mode = '';
  // 라운드319: 샤워부스·욕조 단독(314)이 저장 정화에서 지워져 올수리로 되살아나던 것
  if (!['toilet', 'basin', 'both', 'showerbooth', 'bathtub'].includes(merged.bathroom.fixture)) merged.bathroom.fixture = '';
  merged.bathroom.fixtureCount = Math.max(0, Math.min(20, Math.round(Number(typeof merged.bathroom.fixtureCount === 'string' ? merged.bathroom.fixtureCount.trim().replace(/개$/, '') : merged.bathroom.fixtureCount) || 0))); // 라운드641 '2개' 도기 개수 소실 방지
  if (merged.bathroom.mode !== 'singleFixture') { merged.bathroom.fixture = ''; merged.bathroom.fixtureCount = 0; }
  if (!['', 'full', 'overlay', 'ubr'].includes(merged.bathroom.method)) merged.bathroom.method = '';
  if (!['', 'premium600'].includes(merged.bathroom.premium)) merged.bathroom.premium = '';
  if (['fixtureOnly', 'singleFixture'].includes(merged.bathroom.mode)) merged.bathroom.premium = '';
  else merged.bathroom.partialWaterproof = false;
  merged.bathroom.partialWaterproof = merged.bathroom.partialWaterproof === true;
  merged.bathroom.methodAnswered = merged.bathroom.methodAnswered === true;
  merged.bathroom.includeAnswered = merged.bathroom.includeAnswered === true;
  if (!['', 'included', 'separate'].includes(merged.bathroom.sharedDemolition)) merged.bathroom.sharedDemolition = '';
  ['includeDemolition', 'includeWaterproof', 'includeWaste'].forEach((k) => {
    if (merged.bathroom[k] !== false) delete merged.bathroom[k];
  });
  if (!['', 'counterOnly'].includes(merged.kitchen.mode)) merged.kitchen.mode = '';
  if (!['', 'included', 'separate'].includes(merged.kitchen.sharedDemolition)) merged.kitchen.sharedDemolition = '';
  if (merged.kitchen.includeDemolition !== false) delete merged.kitchen.includeDemolition;
  if (!['', 'basic', 'mid', 'full'].includes(merged.wallpaper.baseTier)) merged.wallpaper.baseTier = '';
  merged.wallpaper.baseTierAnswered = merged.wallpaper.baseTierAnswered === true;
  merged.wallpaper.moldRemoval = merged.wallpaper.moldRemoval === true;
  merged.tileRemain = merged.tileRemain === true;
  // 숫자 칸 유한성 — NaN/Infinity가 판단 표시·문서에 그대로 찍히지 않게
  // 라운드602~608: 단위 붙은 문자열 숫자('25%'·'3일'·'3.6m'·'79㎡')가 NaN으로
  // 기본값·추정으로 돌아가던 것 — 숫자+단위만 정확히 읽는다.
  const unitNum = (v, units) => {
    if (typeof v !== 'string') return v;
    const m = v.trim().match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(?:${units})$`));
    return m ? Number(m[1]) : v;
  };
  merged.marginRate = clampNum(unitNum(merged.marginRate, '%'), 0, 90, base.marginRate);
  merged.bufferRate = merged.bufferRate !== undefined ? unitNum(merged.bufferRate, '%') : merged.bufferRate;
  merged.agencyFeeRate = unitNum(merged.agencyFeeRate, '%');
  merged.laborDays = unitNum(merged.laborDays, '일');
  merged.distanceKm = unitNum(merged.distanceKm, 'km|킬로미터|킬로'); // 라운드673 '30킬로' 소실 방지
  if (merged.kitchen) merged.kitchen.lengthM = unitNum(merged.kitchen.lengthM, 'm|미터');
  if (merged.asbestos) { merged.asbestos.areaSqm = unitNum(merged.asbestos.areaSqm, '㎡|m2|제곱미터'); merged.asbestos.builtYear = unitNum(merged.asbestos.builtYear, '년'); }
  merged.subsidyApplicant = { ...base.subsidyApplicant, ...merged.subsidyApplicant };
  merged.subsidyApplicant.areaSqm = unitNum(merged.subsidyApplicant.areaSqm, '㎡|m2|제곱미터');
  if (merged.bufferRate !== undefined) merged.bufferRate = clampNum(merged.bufferRate, 0, 30, undefined);
  merged.laborDays = clampNum(merged.laborDays, 1, 365, 1); // 라운드319: 0일 인력 견적 차단
  merged.agencyFeeRate = clampNum(merged.agencyFeeRate, 0, 10, 10); // 소개비 상한 10% (라운드134)
  ['customClientPrice', 'calledPrice'].forEach((k) => {
    if (merged[k] !== '' && merged[k] !== null && merged[k] !== undefined) {
      // 라운드527: '삼백만원'·'1억2천'으로 저장된 부른 금액이 복구 때
      // 지워져 앱 계산가로 되돌아갔다. 금액 표기는 파서로 읽는다.
      const n = manwonOf(merged[k]); // 라운드723 '50000'·'₩500000'·전각 숫자도 원 단위로
      // 0·음수·비유한 호출가는 '안 부른 것'으로 되돌린다 — 0원 견적서가 나가는 경로 차단
      merged[k] = Number.isFinite(n) && n > 0 ? String(Math.min(n, 1000000)) : '';
    }
  });
  // 라운드572: 규모가 '24평'·'24 평'·'79㎡' 문자열로 오면 Number()가 NaN이라
  // 규모 미정으로 떨어져 추정 규모(철거 15평)로 과소 견적이 나갔다.
  if (typeof merged.sizeValue === 'string') {
    const m = merged.sizeValue.trim().replace(/,/g, '').match(/^(\d+(?:\.\d+)?)\s*(평|㎡|m2|sqm|평방미터|제곱미터|칸|m)?$/i); // 라운드645·691 단위 변형
    if (m) {
      merged.sizeValue = m[1];
      if (m[2]) merged.sizeUnit = /^(㎡|m2|sqm|평방미터|제곱미터)$/i.test(m[2]) ? '㎡' : m[2];
    }
  }
  const sizeN = Number(merged.sizeValue);
  merged.sizeValue = merged.sizeValue === '' || merged.sizeValue === null || merged.sizeValue === undefined || !Number.isFinite(sizeN) || sizeN <= 0
    ? ''
    : String(Math.min(sizeN, 10000)); // 라운드307: 10만평 같은 오타 규모 상한
  // 라운드691: 단위 칸 자체가 변형('㎡ '·'m2'·'평방미터')이면 ㎡로 맞추고,
  // 철거·인테리어에서 '칸'·'모름' 단위는 규모 미정으로 본다 (24칸=24평 과대 방지).
  if (typeof merged.sizeUnit === 'string') {
    const u = merged.sizeUnit.trim();
    if (/^(㎡|m2|sqm|평방미터|제곱미터)$/i.test(u)) merged.sizeUnit = '㎡';
    else if (u === 'pyung' || u === '평형') merged.sizeUnit = '평';
    else merged.sizeUnit = u;
  }
  if ((merged.sizeUnit === '칸' && merged.trade !== 'bathroom') || merged.sizeUnit === '모름') merged.sizeUnknown = true;
  if (!merged.sizeValue) merged.sizeUnknown = true;
  // surveyAmounts·paymentPlan 안의 비유한 숫자도 걷어낸다
  Object.keys(merged.surveyAmounts).forEach((k) => {
    // 라운드116: 답사 금액 "2천만원" 표기도 만원으로 읽는다
    const n = manwonOf(merged.surveyAmounts[k]);
    if (!Number.isFinite(n) || n < 0) delete merged.surveyAmounts[k];
    else merged.surveyAmounts[k] = Math.min(n, 10000);
  });
  ['deposit', 'mid', 'balance'].forEach((k) => {
    merged.paymentPlan[k] = clampNum(typeof merged.paymentPlan[k] === 'string' ? Number(String(merged.paymentPlan[k]).trim().replace(/%$/, '')) : merged.paymentPlan[k], 0, 100, base.paymentPlan[k]); // 라운드603 '50%' 비율 소실 방지
  });
  // 줄 편집·추가 작업·변동 로그의 금액도 유한하게
  Object.values(merged.lineEdits).forEach((ed) => {
    if (!isObj(ed)) return;
    ['qty', 'people', 'days'].forEach((k) => {
      // 라운드623: 수량·인원·일수가 '2개·2명·3일' 문자열이면 0으로 지워져
      // 직접 수정한 줄 금액(수량×단가·인원×일수×일당)이 0원이 됐다.
      if (ed[k] !== undefined) ed[k] = clampNum(unitNum(ed[k], '개|명|일|대|칸|㎡|m2|평|m|회|박스'), -10000, 10000, 0);
    });
    ['unit', 'wage', 'amount', 'engineAmountMan'].forEach((k) => {
      if (ed[k] !== undefined) ed[k] = clampMan(ed[k], -10000, 10000, 0);
    });
  });
  merged.extraLines = merged.extraLines.slice(0, 50).map((x) => ({
    ...x,
    ...(typeof x.id === 'string' ? { id: x.id.trim() } : {}),
    // 라운드621·622: 추가작업 수량형·노무형 칸이 '2개·10만원·2명·3일·22만원'
    // 문자열이면 pricing이 NaN으로 읽어 합의 추가금이 0원이 됐다.
    ...(x.qty !== undefined ? { qty: clampNum(unitNum(x.qty, '개|대|칸|㎡|m2|평|m|회|박스'), 0, 10000, 0) } : {}),
    ...(x.unit !== undefined ? { unit: clampMan(x.unit, 0, 10000, 0) } : {}),
    ...(x.people !== undefined ? { people: clampNum(unitNum(x.people, '명'), 0, 1000, 0) } : {}),
    ...(x.days !== undefined ? { days: clampNum(unitNum(x.days, '일'), -365, 365, 0) } : {}),
    ...(x.wage !== undefined ? { wage: clampMan(x.wage, 0, 10000, 0) } : {}),
    amount: clampMan(x.amount, -10000, 10000, 0),
    ...(x.clientDelta !== undefined && x.clientDelta !== '' ? { clientDelta: clampMan(x.clientDelta, -10000, 10000, 0) } : {}),
  }));
  merged.extraLines = dedupeIdenticalById(merged.extraLines); // 라운드723 중복 id 동일 내용 1건
  // 합산 상한 (라운드14) — 항목당 클램프만으로는 50줄 합산이 억 단위가 된다.
  // 추가 작업 합계(원가·손님 몫 각각)와 답사 조정 합계에 천장을 둔다.
  const capSum = (rows, key, cap) => {
    let rest = cap;
    rows.forEach((x) => {
      const v = Number(x[key]) || 0;
      if (v > rest) x[key] = Math.max(0, rest);
      rest -= Math.max(0, Number(x[key]) || 0);
    });
  };
  capSum(merged.extraLines, 'amount', 10000);
  capSum(merged.extraLines.filter((x) => x.clientDelta !== undefined && x.clientDelta !== ''), 'clientDelta', 10000);
  {
    let rest = 5000;
    Object.keys(merged.surveyAmounts).forEach((k) => {
      if (merged.surveyAmounts[k] > rest) merged.surveyAmounts[k] = Math.max(0, rest);
      rest -= Math.max(0, merged.surveyAmounts[k]);
    });
  }
  merged.changeLogs = merged.changeLogs.map((l) => ({
    ...l,
    ...(typeof l.id === 'string' ? { id: l.id.trim() } : {}),
    // 부호는 type이 정한다 — amount에 음수가 들어오면 절댓값으로 읽고, 크기는 10억(10만만원)까지만
    type: l.type === 'decrease' ? 'decrease' : 'increase',
    amount: clampMan(Math.abs(manwonOf(l.amount) || 0), 0, 100000, 0),
    ...(l.costAmount !== undefined && l.costAmount !== '' && l.costAmount !== null
      ? { costAmount: clampMan(Math.abs(manwonOf(l.costAmount) || 0), 0, 100000, 0) }
      : {}),
    days: clampNum(unitNum(l.days, '일'), -365, 365, 0), // 라운드624 '2일' 일정 변동 소실 방지
  }));
  merged.changeLogs = dedupeIdenticalById(merged.changeLogs); // 라운드723 중복 id 동일 내용 1건
  // 라운드319: 보낸 견적 판 스냅샷 금액 — 음수·거대값이 이력·비교 표시에 남지 않게
  // 라운드668: 같은 id 보낸 견적판이 두 번 실리면 같은 판의 복사본이라 한 번만 남긴다.
  merged.quoteVersions = merged.quoteVersions.filter((v, i, arr) => !v.id || arr.findIndex((x) => x.id === v.id) === i);
  merged.quoteVersions = merged.quoteVersions.slice(-50).map((v) => ({
    ...v,
    // 라운드593: 보낸 견적판 금액이 문자열이면 0으로 지워져 비교 기준이 사라졌다.
    clientPrice: clampMan(v.clientPrice, 0, 1000000, 0),
    finalPrice: clampMan(v.finalPrice, 0, 1000000, 0),
    lines: (Array.isArray(v.lines) ? v.lines : []).filter(isObj).slice(0, 100)
      .map((l) => ({ ...l, amount: clampMan(l.amount, -100000, 100000, 0) })),
  }));
  // 입금 단일 원장 — 옛 paidAmount를 원장 항목으로 옮기고 비운다(이중 합산 차단)
  merged.paymentsLog = migratePayments(merged);
  merged.paidAmount = 0;
  // 단계·수금 상태가 깨진 값이면 기본값으로
  if (!STAGE_KEYS.includes(merged.stage)) merged.stage = 'prelim';
  if (!COLLECTION_STAGES.some((s) => s.id === merged.collection)) merged.collection = 'deposit_wait';
  // 보정 버전: 저장된 적 없는 현장은 옛 계산(v1) 고정 — 금액이 몰래 바뀌지 않는다
  merged.calibrationVersion = c.calibrationVersion >= 3 ? 3 : c.calibrationVersion >= 2 ? 2 : 1;
  // 기간 성격 답 정규화 — 깨진 값은 미확인으로
  if (!['oneDay', 'twoDay', 'multiDay', 'unknown'].includes(merged.demolition.durationKind)) merged.demolition.durationKind = '';
  if (!['fixture', 'finish', 'unknown'].includes(merged.demolition.restoreBaseline)) merged.demolition.restoreBaseline = '';
  // 식별 축 '아직 몰라요' 값 허용 (라운드33) — 범위·파쇄 모름은 확인으로 치지 않는다
  if (!['fixture', 'finish', 'strip', 'restore', 'structural', 'partial', 'unknown', ''].includes(merged.demolition.scopeKind)) merged.demolition.scopeKind = '';
  if (merged.demolition.scopeKind === 'unknown') merged.demolition.scopeConfirmed = false;
  if (!['yes', 'no', 'unknown', ''].includes(merged.demolition.breaking)) merged.demolition.breaking = '';
  // 실측 기록 정규화 (라운드31) — 깨진 값은 비우고, 식별 답은 yes/no만 남긴다
  merged.actuals = { ...base.actuals, ...merged.actuals };
  ['sentMan', 'settledMan', 'contractMan', 'costMan'].forEach((k) => {
    const v = merged.actuals[k];
    if (v !== '' && v !== null && v !== undefined) {
      // 라운드111: "1억2천"처럼 적은 실측 금액도 만원으로 읽는다.
      // 예전엔 숫자 아닌 글자를 지워 "12"만 남아 12만원으로 오염될 수 있었다.
      const n = manwonOf(v); // 라운드723 '5000000'→500
      merged.actuals[k] = Number.isFinite(n) && n > 0 ? String(Math.min(n, 1000000)) : '';
    }
  });
  // 일수·연인원도 정규화 (라운드32 P2) — 'abc'·'-3'이 그대로 저장되지 않게
  [['days', 365], ['waitDays', 365], ['crewDays', 3650]].forEach(([k, cap]) => {
    const v = merged.actuals[k];
    if (v !== '' && v !== null && v !== undefined) {
      const n = Number(unitNum(v, '일|명')); // 라운드625 실측 '3일·6명' 소실 방지
      merged.actuals[k] = Number.isFinite(n) && n >= 0 ? String(Math.min(n, cap)) : '';
    }
  });
  merged.actuals.identify = isObj(merged.actuals.identify)
    ? Object.fromEntries(Object.entries(merged.actuals.identify).filter(([k, v]) => ['waste', 'subsidy', 'baseline', 'scope', 'duration'].includes(k) && ['yes', 'no', 'unknown'].includes(v)))
    : {};
  // 장소 답/추론 분리 마이그레이션 (라운드32): 옛 c.place는 자동 추론과 답이 섞여 있었다.
  // 문장 추론과 같은 값이면 추론으로 옮기고 답은 비운다(모르는 장소는 다시 묻는다).
  // 추론과 다르면 부모님이 답한 값으로 보고 placeAnswer에 남긴다.
  if (!['commercial', 'residential', 'unknown'].includes(merged.placeAnswer)) merged.placeAnswer = '';
  if (!['commercial', 'residential'].includes(merged.placeInferred)) merged.placeInferred = '';
  if (['commercial', 'residential'].includes(merged.place) && !merged.placeAnswer) {
    const inferredNow = inferPlace(`${merged.notes || ''} ${merged.rawInput || ''} ${merged.spaceType || ''} ${merged.placeText || ''} ${merged.title || ''} ${merged.location || ''}`);
    if (merged.place === inferredNow) {
      merged.placeInferred = merged.place;
      merged.place = '';
    } else if (inferredNow === 'ambiguous') {
      // 오피스텔은 옛 판정이 '오피스' 부분일치로 상가로 굳힌 값일 수 있다 — 답으로 보지 않고 다시 묻는다
      merged.place = '';
      merged.placeInferred = '';
    } else {
      merged.placeAnswer = merged.place;
    }
  }
  if (merged.survey && !['gross', 'net', 'none', 'unknown'].includes(merged.survey.subsidyBasis)) merged.survey.subsidyBasis = '';
  // 폐기물 축 단일 값 동기화 (라운드33): wasteBasis가 정본, 불리언 쌍은 계산용 거울
  if (merged.survey) {
    if (!['included', 'excluded', 'unknown'].includes(merged.survey.wasteBasis)) {
      merged.survey.wasteBasis = merged.survey.wasteExcluded === true ? 'excluded'
        : merged.survey.wasteIncluded === true ? 'included' : '';
    }
    merged.survey.wasteIncluded = merged.survey.wasteBasis === 'included';
    merged.survey.wasteExcluded = merged.survey.wasteBasis === 'excluded';
    if (merged.survey.wasteBasis === 'unknown') merged.survey.wasteAutoFilled = false;
  }
  // 라운드611: 예상일수 '4일' 문자열이 지워져 기간 성격(며칠형) 판단이 빠졌다.
  if (typeof merged.demolition.expectedDays === 'string' && /^\s*\d+(?:\.\d+)?\s*일\s*$/.test(merged.demolition.expectedDays)) merged.demolition.expectedDays = parseFloat(merged.demolition.expectedDays);
  merged.demolition.expectedDays = merged.demolition.expectedDays === '' || merged.demolition.expectedDays == null
    ? '' : clampNum(merged.demolition.expectedDays, 0, 30, '');
  if (typeof merged.id === 'string') merged.id = merged.id.trim(); // 라운드723 ' c1 '→'c1'
  if (typeof c.id !== 'string' || !c.id.trim()) { // base 기본 id(랜덤)를 쓰면 매번 달라진다
    // 라운드691: id 없는·숫자 id 현장은 정화할 때마다 새 id가 생겨 병합 시
    // 같은 현장이 둘로 갈라지고 입금이 이중합산됐다. 내용 해시로 고정한다.
    // 라운드723: 제목·위치가 같은 다른 손님 현장이 한 id로 뭉개져 입금이
    // 사라졌다 — 손님 전화(숫자만)를 해시 씨앗에 넣는다.
    const phoneDigits = String(merged.clientPhone || '').replace(/\D/g, '');
    const seed = `${merged.title || ''}|${merged.createdAt || ''}|${merged.trade || ''}|${merged.sizeValue || ''}|${merged.location || ''}|${phoneDigits}`;
    let h = 0x811c9dc5;
    for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    merged.id = `case-h${(h >>> 0).toString(36)}`;
  }
  if (!TRADES[merged.trade]) merged.trade = 'unclassified';
  if (!merged.title || typeof merged.title !== 'string') merged.title = '이름 없는 현장';
  merged.title = merged.title.slice(0, 120); // 라운드307: 깨진 백업의 거대 제목이 목록을 밀어내지 않게
  const validISODate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
  // 라운드612: 날짜가 '2026.12.20'·'2026/12/20' 표기면 지워져 일정·계약일이 사라졌다.
  const normDate = (v) => {
    const m = String(v || '').trim().match(/^(\d{4})[.\/](\d{1,2})[.\/](\d{1,2})$/);
    return m ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` : v;
  };
  // 라운드632: 만든 날·지급일·폐업일·방수 시작일도 점·슬래시 표기를 읽는다.
  ['createdAt', 'updatedAt'].forEach((k) => { if (merged[k]) merged[k] = normalizeISODate(merged[k]) || merged[k]; });
  if (merged.dispatch?.payDay) merged.dispatch.payDay = normalizeISODate(merged.dispatch.payDay) || merged.dispatch.payDay;
  if (merged.subsidyApplicant?.closeDate) merged.subsidyApplicant.closeDate = normalizeISODate(merged.subsidyApplicant.closeDate) || merged.subsidyApplicant.closeDate;
  if (merged.gates?.waterproof?.startedAt) merged.gates.waterproof.startedAt = normalizeISODate(merged.gates.waterproof.startedAt);
  ['startDate', 'contractDate', 'completedDate', 'quoteIssuedAt'].forEach((k) => {
    if (merged[k]) merged[k] = normDate(merged[k]);
    if (merged[k] && !validISODate(merged[k])) merged[k] = '';
  });
  if (merged.dispatch?.date) merged.dispatch.date = normDate(merged.dispatch.date);
  if (merged.dispatch?.date && !validISODate(merged.dispatch.date)) merged.dispatch.date = '';
  // 라운드287: 깨진 출근·종료 시각이 저장본에 남아 인부 문자에 나가지 않게
  ['time', 'endTime'].forEach((k) => {
    // 라운드643: '오전 8시·오후 5시·8시30분' 표기가 기본값으로 돌아가 인부 문자 시각이 틀렸다.
    const kor = String(merged.dispatch?.[k] || '').trim().match(/^(오전|오후)?\s*(\d{1,2})시\s*(\d{1,2})?분?$/);
    if (kor) {
      let h = Number(kor[2]);
      if (kor[1] === '오후' && h < 12) h += 12;
      if (kor[1] === '오전' && h === 12) h = 0;
      const min = Number(kor[3] || 0);
      merged.dispatch[k] = h <= 23 && min <= 59 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : 'invalid';
    }
    const m = String(merged.dispatch?.[k] || '').match(/^(\d{1,2}):(\d{2})$/);
    if (merged.dispatch?.[k] && !(m && Number(m[1]) <= 23 && Number(m[2]) <= 59)) merged.dispatch[k] = k === 'time' ? '08:00' : '';
  });
  // 라운드723: 기록 금액이 원 단위 문자열('220000' 일당·'1000000' 반품액)이면
  // 기록 정규화의 상한(200·10000)에 걸려 오염된다 — 만원으로 먼저 읽는다.
  [['crewLog', 'wageMan'], ['materialReturns', 'amountMan'], ['equipmentLog', 'costMan'],
    ['wasteLog', 'costMan'], ['competitorQuotes', 'amountMan'], ['vehicleLog', 'amountMan'],
    ['optionLog', 'amountMan']].forEach(([listKey, field]) => {
    merged[listKey] = (merged[listKey] || []).map((x) => (typeof x?.[field] === 'string'
      ? { ...x, [field]: manwonOf(x[field]) } : x));
  });
  // 라운드723: 일지가 text/label 칸으로, 마무리 체크가 clean 별칭으로 온
  // 저장본은 정규화에서 사라져 삭제 전파 판정까지 비었다 — 표준 칸으로 옮긴다.
  merged.diaryLog = (merged.diaryLog || []).map((x) => (x && !x.work && (x.text || x.label)
    ? { ...x, work: x.text || x.label } : x));
  if (isObj(merged.finishChecks) && merged.finishChecks.clean && !merged.finishChecks.cleaning) {
    merged.finishChecks = { ...merged.finishChecks, cleaning: merged.finishChecks.clean };
    delete merged.finishChecks.clean;
  }
  merged.contactLog = normalizeContactLog(merged.contactLog);
  merged.defectLog = normalizeDefectLog(merged.defectLog);
  merged.wasteLog = normalizeWasteLog(merged.wasteLog);
  merged.safetyChecks = normalizeSafetyChecks(merged.safetyChecks);
  merged.materialReturns = normalizeMaterialReturns(merged.materialReturns);
  merged.crewLog = normalizeCrewLog(merged.crewLog);
  merged.equipmentLog = normalizeEquipmentLog(merged.equipmentLog);
  merged.satisfaction = normalizeSatisfaction(merged.satisfaction);
  merged.referralLog = normalizeReferralLog(merged.referralLog);
  merged.competitorQuotes = normalizeCompetitorQuotes(merged.competitorQuotes);
  merged.visitLog = normalizeVisitLog(merged.visitLog);
  merged.stockLog = normalizeStockLog(merged.stockLog);
  merged.vehicleLog = normalizeVehicleLog(merged.vehicleLog);
  merged.diaryLog = normalizeDiaryLog(merged.diaryLog);
  merged.optionLog = normalizeOptionLog(merged.optionLog);
  merged.materialSpecLog = normalizeMaterialSpecLog(merged.materialSpecLog);
  merged.delayLog = normalizeDelayLog(merged.delayLog);
  merged.finishChecks = normalizeFinishChecks(merged.finishChecks);
  merged.keyLog = normalizeKeyLog(merged.keyLog);
  merged.docLog = normalizeDocLog(merged.docLog);
  merged.complaintLog = normalizeComplaintLog(merged.complaintLog);
  merged.partnerLog = normalizePartnerLog(merged.partnerLog);
  merged.accessLog = normalizeAccessLog(merged.accessLog);
  merged.deliveryLog = normalizeDeliveryLog(merged.deliveryLog);
  merged.thanksSentDate = normalizeThanksSentDate(merged.thanksSentDate);
  // 라운드307: 음수·0 작업일수도 비운다 — 하루 수익·일정 계산이 뒤집히지 않게
  // 라운드594: 작업일수가 '3일' 문자열이면 지워져 일정·일당 계산이 추정으로 돌아갔다.
  if (typeof merged.workDays === 'string' && /^\s*\d+(?:\.\d+)?\s*일\s*$/.test(merged.workDays)) merged.workDays = parseFloat(merged.workDays);
  if (merged.workDays !== '' && merged.workDays != null && !(Number(merged.workDays) > 0 && Number(merged.workDays) <= 365)) merged.workDays = '';
  // 라운드595: 층수가 '3층' 문자열이면 Number가 NaN이라 양중·게이트 판단이 어긋났다.
  if (typeof merged.lifting.floor === 'string' && /^\s*\d+\s*층\s*$/.test(merged.lifting.floor)) merged.lifting.floor = parseInt(merged.lifting.floor, 10);
  // 라운드596: 인부 일당이 '22만원' 문자열이면 인부 문자에서 일당이 빠졌다.
  if (typeof merged.dispatch.dayPay === 'string' && merged.dispatch.dayPay.trim() !== '') { const n = manwonOf(merged.dispatch.dayPay); merged.dispatch.dayPay = Number.isFinite(n) && n >= 0 ? String(n) : ''; } // 라운드723 '220000'→'22'
  // 라운드591: 협상 제안가 문자열 정규화
  merged.negotiation = { ...base.negotiation, ...merged.negotiation };
  if (typeof merged.negotiation.proposal === 'string' && merged.negotiation.proposal.trim() !== '') { const n = manwonOf(merged.negotiation.proposal); merged.negotiation.proposal = Number.isFinite(n) && n >= 0 ? String(n) : ''; } // 라운드723 '5000000'→'500'
  // 라운드121: 작업일수 변경·직접 계획 입력 경계 — 깨진/오입력 값이 저장본에 남아
  // 다시 열 때마다 억 단위 견적을 만들지 않게 정규화한다.
  merged.scheduleEdit = { ...base.scheduleEdit, ...merged.scheduleEdit };
  if (!['people', 'wait', 'faster', ''].includes(merged.scheduleEdit.mode)) merged.scheduleEdit.mode = '';
  {
    const d = typeof merged.scheduleEdit.days === 'string' && /^\s*\d+(?:\.\d+)?\s*일\s*$/.test(merged.scheduleEdit.days) ? parseFloat(merged.scheduleEdit.days) : Number(merged.scheduleEdit.days); // 라운드613 '3일' 일정 조정 소실 방지
    merged.scheduleEdit.days = Number.isFinite(d) && d > 0 ? Math.min(90, d) : '';
    if (!merged.scheduleEdit.days) merged.scheduleEdit.mode = '';
  }
  // 라운드615: 폐기물 실비가 '삼백만원' 문자열이면 0으로 읽혀 실비 반영가가 과소해졌다.
  merged.waste = { ...base.waste, ...merged.waste };
  if (typeof merged.waste.actualCost === 'string' && merged.waste.actualCost.trim() !== '') { const n = manwonOf(merged.waste.actualCost); merged.waste.actualCost = Number.isFinite(n) && n >= 0 ? n : 0; } // 라운드723 '3000000'→300
  merged.customPlan = { ...base.customPlan, ...merged.customPlan };
  [['people', 50], ['days', 90], ['wage', 200], ['material', 10000], ['equip', 10000], ['waste', 10000]].forEach(([k, cap]) => {
    const v = merged.customPlan[k];
    if (v !== '' && v !== null && v !== undefined) {
      const n = ['wage', 'material', 'equip', 'waste'].includes(k) ? manwonOf(v) : typeof v === 'string' && /^\s*\d+(?:\.\d+)?\s*(?:명|일)\s*$/.test(v) ? parseFloat(v) : Number(v); // 라운드614 직접계획 '2명·3일' 소실 방지
      merged.customPlan[k] = Number.isFinite(n) && n >= 0 ? String(Math.min(n, cap)) : '';
    }
  });
  // 라운드642: 불리언이 'false' 문자열이면 참으로 읽혀 부가세 포함·실비 적용이
  // 뒤집혔다. 문자열 불리언은 실제 값으로 정규화한다.
  const boolOf = (v) => v === true || v === 'true' || v === 1;
  merged.includeVat = boolOf(merged.includeVat);
  merged.fullInterior = boolOf(merged.fullInterior);
  merged.smsStrength = merged.smsStrength === undefined ? true : boolOf(merged.smsStrength);
  merged.waste.heavy = boolOf(merged.waste.heavy);
  merged.waste.applyActual = boolOf(merged.waste.applyActual);
  merged.demolition.exterior = boolOf(merged.demolition.exterior);
  merged.demolition.scopeConfirmed = boolOf(merged.demolition.scopeConfirmed);
  merged.demolition.bathIncluded = boolOf(merged.demolition.bathIncluded);
  merged.sizeUnknown = boolOf(merged.sizeUnknown) || !merged.sizeValue;
  // 라운드644: 보낸 견적판 발행일·발주 체크일 점 표기 정규화
  merged.quoteVersions = merged.quoteVersions.map((v) => ({ ...v, ...(v.at ? { at: normalizeISODate(v.at) || v.at } : {}) }));
  // 라운드672: 변경 일지·변경로그·추가작업·견적판 보낸 날 점·슬래시 표기 정규화
  merged.editJournal = merged.editJournal.map((x) => ({ ...x, ...(x.at ? { at: normalizeISODate(x.at) || x.at } : {}) }));
  merged.changeLogs = merged.changeLogs.map((x) => ({ ...x,
    ...(x.date ? { date: normalizeISODate(x.date) || x.date } : {}),
    ...(x.at ? { at: normalizeISODate(x.at) || x.at } : {}) }));
  merged.extraLines = merged.extraLines.map((x) => ({ ...x, ...(x.at ? { at: normalizeISODate(x.at) || x.at } : {}) }));
  merged.quoteVersions = merged.quoteVersions.map((v) => ({ ...v, ...(v.sentAt ? { sentAt: normalizeISODate(v.sentAt) || v.sentAt } : {}) }));
  // 라운드673: 보양 곳수·반출 거리·폐기물 대수 단위 문자열 정규화
  if (typeof merged.protectSpots === 'string') { const m = merged.protectSpots.trim().match(/^(\d+)\s*(?:곳|개소)?$/); if (m) merged.protectSpots = Number(m[1]); }
  // 라운드711: 보양 곳수 99999가 견적을 억 단위로 폭발시켰다.
  merged.protectSpots = Math.max(0, Math.min(30, Math.round(Number(merged.protectSpots) || 0)));
  if (typeof merged.lifting.carryDistance === 'string') { const m = merged.lifting.carryDistance.trim().match(/^(\d+(?:\.\d+)?)\s*(?:m|미터)?$/i); if (m) merged.lifting.carryDistance = Number(m[1]); }
  if (typeof merged.waste.trucks === 'string') { const m = merged.waste.trucks.trim().match(/^(\d+(?:\.\d+)?)\s*(?:대|회|차)?$/); if (m) merged.waste.trucks = Number(m[1]); }
  Object.values(merged.orderChecks || {}).forEach((v) => { if (isObj(v) && v.date) v.date = normalizeISODate(v.date) || v.date; });
  merged.unitPriceSnapshot = isObj(merged.unitPriceSnapshot)
    ? mergeRates(DEFAULT_RATES, merged.unitPriceSnapshot)
    : mergeRates(DEFAULT_RATES, isObj(rates) ? rates : {});
  return merged;
}

// 중복 id 정리 — 같은 id가 둘 있으면 수정·삭제가 둘 다 건드린다. 뒤쪽에 새 id를 준다.
export function dedupeCaseIds(cases) {
  const seen = new Set();
  return (Array.isArray(cases) ? cases : []).map((raw) => {
    const c = raw && typeof raw.id === 'string' && raw.id.trim() !== raw.id ? { ...raw, id: raw.id.trim() } : raw;
    if (!c || !seen.has(c.id)) {
      if (c) seen.add(c.id);
      return c;
    }
    const next = { ...c, id: `case-${Math.random().toString(36).slice(2, 9)}` };
    seen.add(next.id);
    return next;
  });
}

const BACKUP_STORAGE_KEY = `${STORAGE_KEY}.backup`;
function parseStoredState(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.cases)) return null;
    const settings = { ...defaultState().settings, ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}) };
    settings.rates = mergeRates(DEFAULT_RATES, isObj(settings.rates) ? settings.rates : {});
    const cases = dedupeCaseIds(parsed.cases.map((c) => sanitizeStoredCase(c, settings.rates)).filter(Boolean));
    const deletedCases = (Array.isArray(parsed.deletedCases) ? parsed.deletedCases : [])
      .filter((x) => x && typeof x.id === 'string' && x.id)
      .slice(-200);
    // 라운드123: 현장을 전부 지운 빈 장부(cases:[])는 깨진 저장본이 아니다.
    // 예전엔 null로 떨어져 백업/예시 6건이 되살아났다. 원래 현장이 있었는데
    // 전부 깨져 걸러진 경우만 깨진 것으로 본다.
    if (!cases.length && parsed.cases.length) return null;
    return { ...defaultState(), ...parsed, settings, cases, deletedCases };
  } catch (e) {
    return null;
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = parseStoredState(raw);
    if (parsed) return parsed;
    if (raw) {
      const corruptKey = `${STORAGE_KEY}.corrupt-${new Date().toISOString().slice(0, 10)}`;
      if (!localStorage.getItem(corruptKey)) localStorage.setItem(corruptKey, raw);
      // 라운드123: 날짜별 깨진 사본이 쌓여 저장 공간을 먹지 않게 최신 1개만 남긴다.
      try {
        Object.keys(localStorage)
          .filter((k) => k.startsWith(`${STORAGE_KEY}.corrupt-`) && k !== corruptKey)
          .forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* 정리 실패는 읽기를 막지 않는다 */ }
    }
    return parseStoredState(localStorage.getItem(BACKUP_STORAGE_KEY)) || defaultState();
  } catch (e) {
    console.warn('저장된 장부를 읽지 못했습니다.', e);
    return defaultState();
  }
}

export function defaultState() {
  return {
    version: 1,
    cases: SEED_CASES.map((c) => sanitizeStoredCase(c)).filter(Boolean),
    settings: { apiKey: '', region: '안동', businessName: '경북 철거·인테리어', useAi: false, agencyFeeRate: 10, rates: cloneRates(DEFAULT_RATES) },
    lastSaved: '',
  };
}

// 사진 용량 예산 (라운드62): localStorage는 보통 5MB 안팎이라 현장 사진이 쌓이면
// 장부 전체 저장이 막힌다. 사진 dataUrl 총량이 예산을 넘으면 오래된·정산 끝난
// 현장 사진부터 본문만 비우고 이름·종류는 남긴다(장부 숫자는 절대 건드리지 않는다).
export const PHOTO_BUDGET_CHARS = 3_200_000;

export function photoChars(state) {
  let total = 0;
  (state?.cases || []).forEach((c) => {
    (c.photos || []).forEach((p) => { total += String(p?.dataUrl || '').length; });
    // 시공 후 미리보기 사진도 같은 저장 공간을 쓴다 (라운드66 P1-4)
    total += String(c.preview?.before || '').length;
    total += String(c.preview?.after || '').length;
  });
  return total;
}

export function prunePhotosForStorage(state, budget = PHOTO_BUDGET_CHARS) {
  const total = photoChars(state);
  if (total <= budget) return { state, stripped: 0, strippedKeys: [], total };
  let over = total - budget;
  let stripped = 0;
  // 정산 끝난 현장 먼저, 그다음 오래된 순
  const order = [...(state.cases || [])].sort((a, b) => {
    const closed = (x) => (x.stage === 'closed' || x.collection === 'settled' ? 0 : 1);
    return closed(a) - closed(b) || String(a.updatedAt || '').localeCompare(String(b.updatedAt || ''));
  });
  const stripIds = new Set();
  const stripPreview = new Set();
  for (const c of order) {
    if (over <= 0) break;
    (c.photos || []).forEach((p, i) => {
      if (over <= 0) return;
      const len = String(p?.dataUrl || '').length;
      if (!len) return;
      stripIds.add(`${c.id}:${i}`);
      over -= len;
      stripped += 1;
    });
    for (const key of ['after', 'before']) {
      if (over <= 0) break;
      const len = String(c.preview?.[key] || '').length;
      if (!len) continue;
      stripPreview.add(`${c.id}:${key}`);
      over -= len;
      stripped += 1;
    }
  }
  const cases = (state.cases || []).map((c) => ({
    ...c,
    photos: (c.photos || []).map((p, i) => (stripIds.has(`${c.id}:${i}`)
      ? { ...p, dataUrl: '', strippedForStorage: true }
      : p)),
    preview: c.preview ? {
      ...c.preview,
      ...(stripPreview.has(`${c.id}:before`) ? { before: '', beforeStrippedForStorage: true } : {}),
      ...(stripPreview.has(`${c.id}:after`) ? { after: '', afterStrippedForStorage: true } : {}),
    } : c.preview,
  }));
  // 라운드146: 어떤 사진이 비워졌는지 키로 알려, 새 사진이 비워질 때 다시 안내한다.
  return { state: { ...state, cases }, stripped, strippedKeys: [...stripIds, ...stripPreview], total };
}

// 저장 결과 상세 (라운드68) — 사진이 비워졌는지, 왜 실패했는지 화면이 안내할 수 있게.
export function saveStateDetailed(state) {
  const attempts = [PHOTO_BUDGET_CHARS, 1_600_000, 0];
  let lastError = null;
  for (const budget of attempts) {
    try {
      const { state: pruned, stripped, strippedKeys } = prunePhotosForStorage(state, budget);
      const previous = localStorage.getItem(STORAGE_KEY);
      if (previous && parseStoredState(previous)) {
        try { localStorage.setItem(BACKUP_STORAGE_KEY, previous); } catch (e) { /* 백업 실패는 본저장을 막지 않는다 */ }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...pruned, lastSaved: new Date().toISOString() }));
      return { ok: true, strippedPhotos: stripped, strippedKeys, budgetUsed: budget };
    } catch (e) {
      lastError = e;
      // 용량 초과면 사진 예산을 줄여 다시 시도한다
      if (budget === 0) console.warn('저장 실패', e);
    }
  }
  // 라운드123: 백업 사본이 공간을 차지해 본저장까지 막는 경우, 백업을 비우고
  // 사진 없는 본문만이라도 저장한다 (장부 숫자가 사진·백업보다 먼저다).
  try {
    const { state: pruned, stripped, strippedKeys } = prunePhotosForStorage(state, 0);
    localStorage.removeItem(BACKUP_STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...pruned, lastSaved: new Date().toISOString() }));
    return { ok: true, strippedPhotos: stripped, strippedKeys, budgetUsed: 0, backupDropped: true };
  } catch (e) {
    lastError = e;
  }
  return { ok: false, strippedPhotos: 0, strippedKeys: [], budgetUsed: 0, errorName: lastError?.name || 'unknown' };
}

export function saveState(state) {
  return saveStateDetailed(state).ok;
}

export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(BACKUP_STORAGE_KEY);
  } catch (e) {
    // ignore
  }
  return defaultState();
}

// 새 현장 만들기 — 화면 미리보기와 실제 장부 등록이 '같은 계산'을 쓰도록 한 곳에서 만든다.
// (만들 때 본 금액과 2단계 가견적 금액이 다르게 보이던 문제의 원인 제거)
// 현장 수정 병합 — 규모를 실제로 입력·변경하면 가정 규모 플래그를 지운다 (라운드12).
// 분류가 채운 가정 규모(sizeEstimated/sizeUnknown)는 게이트를 막는 플래그라서,
// 사람이 규모를 확인해 넣은 뒤에도 남아 있으면 게이트가 영원히 안 열린다.
// 분류 patch처럼 플래그를 명시한 경우는 그 값을 존중한다.
export function mergeCasePatch(c, patch) {
  const next = typeof patch === 'function' ? patch(c) : { ...c, ...patch };
  if (patch && typeof patch === 'object') {
    const sizeTouched =
      (patch.sizeValue !== undefined && String(patch.sizeValue) !== String(c?.sizeValue ?? '')) ||
      (patch.sizeUnit !== undefined && patch.sizeUnit !== c?.sizeUnit);
    const sizeConfirmed = sizeTouched && Number(next.sizeValue) > 0 && next.sizeUnit && next.sizeUnit !== '모름';
    if (sizeConfirmed && patch.sizeEstimated === undefined) next.sizeEstimated = false;
    if (sizeConfirmed && patch.sizeUnknown === undefined) next.sizeUnknown = false;
    if (sizeConfirmed && patch.sizeUnconfirmed === undefined) next.sizeUnconfirmed = false;
  }
  return next;
}

export function composeCase({ trade = 'demolition', patch = {}, settings = {} } = {}) {
  const created = newCase(trade, settings.rates);
  created.region = settings.region || '안동';
  created.agencyFeeRate = settings.agencyFeeRate ?? 10;
  const clean = Object.fromEntries(Object.entries(patch || {}).filter(([, v]) => v !== undefined));
  const merged = { ...created, ...clean };
  if (!clean.title) {
    const size = clean.sizeValue ? `${clean.sizeValue}${clean.sizeUnit || ''}` : '';
    merged.title =
      autoCaseTitle({ ...merged, region: clean.region || created.region }) ||
      `${clean.region || created.region} ${size} ${TRADES[trade]?.label || '새 현장'}`.replace(/\s+/g, ' ').trim();
  }
  merged.titleAuto = true;
  return merged;
}

// 새 단가를 이미 만든 현장에도 적용 (라운드40) — 단가 스냅샷만 교체한다.
// 이미 보낸 견적서 버전(스냅샷 문서)과 손님과 합의한 금액(customClientPrice)은
// 건드리지 않는다. 정산이 끝난 현장(stage done)도 그대로 둔다.
export function applyRatesToCases(cases, rates) {
  const snapshot = mergeRates(DEFAULT_RATES, rates || {});
  let applied = 0;
  const next = (Array.isArray(cases) ? cases : []).map((c) => {
    // 라운드140: 잔금까지 받아 정산 완료(collection settled)인 현장도 제외한다.
    // stage만 보면 시공 중 정산 끝난 현장 금액이 새 단가로 바뀌어 받을 돈이 되살아난다.
    // 예비비(bufferRate)도 스냅샷과 함께 맞춘다 — 안 맞추면 새 예비비가 적용 안 된다.
    if (!c || c.stage === 'closed' || c.collection === 'settled' || c.archived) return c;
    applied += 1;
    return { ...c, unitPriceSnapshot: cloneRates(snapshot), bufferRate: Number(snapshot.buffer ?? 6), ratesAppliedAt: new Date().toISOString() };
  });
  return { cases: next, applied };
}


// 현장 복제 (라운드149) — 같은 단지·같은 평형 현장을 템플릿으로 다시 쓴다.
// 공종·규모·범위 선택·단가 스냅샷만 가져오고, 돈 기록·고객 정보·사진·날짜·
// 식별 답은 초기화한다. 식별 답을 그대로 가져오면 답사 없이 식별 완료가 돼
// 최종 견적 게이트가 뚫리고, 입금·실측을 가져오면 지표가 오염된다.
export function duplicateCase(c) {
  if (!c || typeof c !== 'object') return null;
  const next = JSON.parse(JSON.stringify(c));
  const fresh = baseCase({ trade: next.trade || 'demolition' });
  next.id = fresh.id;
  next.createdAt = todayISO();
  next.updatedAt = todayISO();
  next.title = /복제/.test(String(next.title || '')) ? next.title : `${next.title || '새 현장'} (복제)`;
  next.clientName = ''; next.clientPhone = ''; next.location = '';
  next.notes = ''; next.supplement = ''; next.rawInput = ''; next.ocrRaw = '';
  next.photos = []; next.preview = null; next.evidence = {};
  next.startDate = ''; next.orderChecks = {}; next.subsidyCheck = {};
  next.subsidyApplicant = { shopName: '', owner: '', bizNo: '', closeDate: '', address: '', areaSqm: '' };
  next.aiAnalysis = null; next.classifyUndo = null; next.ocrSceneNote = '';
  next.survey = {}; next.surveyAmounts = {};
  if (next.bathroom) { next.bathroom.methodAnswered = false; next.bathroom.includeAnswered = false; }
  if (next.wallpaper) next.wallpaper.baseTierAnswered = false;
  if (next.demolition) next.demolition.scopeConfirmed = false;
  next.customClientPrice = ''; next.calledPrice = '';
  next.stage = 'prelim'; next.collection = 'deposit_wait';
  next.paidAmount = 0; next.paymentsLog = [];
  next.gates = fresh.gates;
  next.changeLogs = []; next.extraLines = []; next.quoteVersions = []; next.editJournal = [];
  next.actuals = fresh.actuals;
  // 라운드154: 전 손님 할 일·줄 직접수정 금액·거리·공사기간·집결/일당 안내가
  // 복제본에 남으면 새 손님 견적·인부 문자에 그대로 묻어간다 — 함께 비운다.
  next.customChecklist = []; next.lineEdits = {}; next.contactLog = []; next.defectLog = [];
  next.wasteLog = []; next.safetyChecks = {}; // 라운드166·167: 전 현장 반출·안전 기록이 새 현장에 묻으면 안 된다
  next.materialReturns = []; next.crewLog = []; next.equipmentLog = [];
  next.satisfaction = { score: 0, askedDate: '', reviewAskedDate: '', reviewDone: false, memo: '' };
  next.referralLog = []; // 라운드171~175: 전 손님 운영 기록이 새 현장에 묻으면 안 된다
  next.competitorQuotes = []; next.visitLog = []; next.stockLog = []; next.vehicleLog = []; // 라운드176~179 동일
  next.diaryLog = []; next.optionLog = []; next.materialSpecLog = []; next.delayLog = []; // 라운드181~184 동일
  next.finishChecks = {}; next.keyLog = []; next.docLog = []; // 라운드187~189 동일
  next.complaintLog = []; next.partnerLog = []; next.accessLog = []; next.deliveryLog = []; next.thanksSentDate = ''; // 라운드191~195 동일
  next.workDays = ''; next.distanceKm = ''; next.scheduleEdit = fresh.scheduleEdit;
  next.dispatch = { ...fresh.dispatch };
  next.negotiation = { proposal: '' };
  next.bid = null; next.archived = false;
  // 라운드269: 전 손님 날짜·세금계산서 약속·폐기물 실비·양중 조건이 복제본에
  // 남아 새 손님 문서·견적에 묻어갔다 — 현장 고유 사실은 비운다(공종·규모만 틀).
  next.contractDate = ''; next.completedDate = ''; next.quoteIssuedAt = '';
  next.taxInvoice = false; next.includeVat = false;
  if (next.waste) { next.waste.applyActual = false; next.waste.actualCost = 0; next.waste.trucks = ''; }
  next.lifting = { ...fresh.lifting };
  next.asbestos = { ...fresh.asbestos };
  next.customPlan = { ...fresh.customPlan };
  next.extraWorks = []; next.excludedWorks = []; next.crew = [];
  next.materialSet = ''; next.placeAnswer = ''; next.placeInferred = ''; next.place = '';
  // 라운드282: 최종 견적 표시·게이트 우회·AI 감사/답사 계획·전 손님 입금
  // 비율이 복제본에 남아 새 손님 현장이 최종인 것처럼 보이고 전 손님
  // 조건으로 문서가 나가던 것을 비운다.
  next.finalQuote = false; next.gateBypass = null;
  next.expertAudit = null; next.expertAuditAt = ''; next.expertAuditError = '';
  next.surveyPlan = null; next.surveyPlanAt = ''; next.aiSurveySignal = null;
  next.coherenceAck = false; next.undoStack = [];
  next.paymentPlan = { ...fresh.paymentPlan };
  return next;
}

export function newCase(trade = 'demolition', rates = null) {
  const snapshot = cloneRates(rates || DEFAULT_RATES);
  return baseCase({
    trade,
    title: '새 현장',
    sizeUnit: TRADES[trade]?.defaultUnit || '평',
    unitPriceSnapshot: snapshot,
    bufferRate: Number(snapshot.buffer ?? 6),
  });
}
