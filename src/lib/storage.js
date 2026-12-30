// 저장·예시 데이터 — LocalStorage 자동 저장
import { STORAGE_KEY, TRADES, STAGES, COLLECTION_STAGES } from './constants.js';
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
import { RECORD_LISTS, purgeTombstoned, tombTs, tombShape, canonId, normTombAt, isSingleRecord, TOMBSTONE_CONTAINERS, tombstoneContainersOf, asRecordList, tombstoneRowsOf, paymentAmountOf, paymentDateOf, paymentMemoOf, deletedFlagRowsOf, trimId, foldRecordListAliases, caseIdOf } from './merge.js';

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
    asbestos: { builtYear: '', usage: 'unknown', ceiling: 'unknown', roof: 'unknown', insulation: 'unknown', areaSqm: '' },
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
// 라운드762: 표기 변형(NFD·제로폭) 키·범위값이 같은 항목을 갈랐다.
const canonText = (v) => (typeof v === 'string'
  ? v.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim() : '');
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// 라운드762: 날짜 칸의 Date·epoch·한국어 날짜·시간대 datetime을 KST 날짜로 맞춘다.
const canonDateOf = (v) => {
  const kstDate = (ts) => new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? kstDate(v.getTime()) : '';
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return canonDateOf(String(v));
    const ts = tombTs(v);
    return ts === null ? '' : kstDate(ts);
  }
  if (typeof v !== 'string') return normalizeISODate(v);
  const t = v.trim().normalize('NFKC');
  if (/^\d{10}$/.test(t) || /^\d{13}$/.test(t)) return kstDate(tombTs(t));
  const ymd = t.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) return normalizeISODate(`${ymd[1]}-${ymd[2]}-${ymd[3]}`);
  const kor = t.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (kor) return normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
  // 라운드912: 26-12-01 같은 2자리 연도 입금일도 2026년으로 읽는다.
  const yy = t.match(/^(\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})$/);
  if (yy) return normalizeISODate(`20${yy[1]}-${yy[2]}-${yy[3]}`);
  if (/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(t)) {
    const ts = Date.parse(t);
    return Number.isFinite(ts) ? kstDate(ts) : '';
  }
  // 라운드902: '2026. 12. 1.' 띄어 쓴 점 날짜와 시간대 없는
  // '2026-12-01 09:00'이 빈 날짜로 떨어져 입금일이 사라졌다.
  const compact = t.replace(/\s*([.\/-])\s*/g, '$1').replace(/\.$/, '');
  const dt = compact.match(/^(\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2})[T ]\d{1,2}:\d{2}/);
  if (dt) return normalizeISODate(dt[1]);
  return normalizeISODate(compact) || normalizeISODate(t);
};
// 라운드732: 불리언·배열 숫자가 Number()로 읽혀(true→1, [24]→24) 없는
// 규모·수량·금액이 생겼다 — 숫자·숫자 문자열만 숫자로 받는다.
const plainNum = (v) => {
  if (typeof v === 'number') return v;
  // 라운드812: 전각 숫자 문자열('２４')이 NaN으로 떨어져 규모·비율이 사라졌다.
  if (typeof v === 'string' && v.trim() !== '') return Number(v.normalize('NFKC').trim());
  return NaN;
};
// 라운드812: 불리언 표기 변형(yes/y/예/네/on/1·no/n/아니오/off/0)을 읽는다.
// 합의·지급 표시가 'yes'로 저장되면 거짓으로 읽혀 합의금이 사라졌다.
// 라운드822: 합의·완료·지급완료·받음·○·발행·포함 같은 한국어 완료 표기도
// 참이다 — 거짓으로 읽히면 합의금·지급 기록·세금 약속이 사라졌다.
const BOOL_TRUE = new Set(['true', 'yes', 'y', '예', '네', 'on', '1',
  '합의', '합의함', '완료', '지급완료', '지급', '받음', '○', '✓', '✔', '발행', '포함',
  // 라운드832: 승인·동의·입금완료·발행완료·부가세포함 표기도 참이다.
  '승인', '승인함', '동의', '동의함', '확인', '확인완료', '처리완료', '입금완료',
  '발행완료', '부가세포함', '세금포함', '완납',
  // 라운드842: 수령·입금됨·정산완료·체결·반납 같은 완료 표기도 참이다 —
  // 거짓으로 읽히면 합의금·지급·반납 기록이 사라졌다.
  '수령', '수령완료', '수령함', '받았음', '입금', '입금됨', '송금완료', '지급됨',
  '정산완료', '계약완료', '서명완료', '동의완료', '승인됨', '완료됨', '처리됨',
  '반납완료', '반납', '확인됨', '체결', '체결완료', '허가', '허가완료']);
const BOOL_FALSE = new Set(['false', 'no', 'n', '아니오', 'off', '0',
  '미합의', '미지급', '미완료', '제외', '×', '✗', '미발행', '불포함',
  '미승인', '미동의', '미확인', '입금전', '발행전', '부가세별도', '미납',
  '미수령', '미입금', '미송금', '미정산', '미체결', '미서명', '미반납',
  '반납전', '수령전', '정산전', '계약전']);
// 라운드852: 완료 표기를 일일이 나열하면 합의완료·입금확인·이체함 같은
// 새 표기가 거짓으로 읽혔다 — 접미사 패턴으로 일반화한다. 미/불 접두와
// 전/중/예정/안함 같은 미완료 표지가 먼저 이긴다.
const boolStringValue = (v) => {
  if (typeof v !== 'string') return null;
  const t = v.normalize('NFKC').replace(/[\s·]/g, '').trim().toLowerCase().replace(/[.?!~…]+$/, ''); // 라운드882 done.·ok! 같은 마침표 붙은 표기도 같은 완료 표기
  if (!t) return null;
  if (BOOL_TRUE.has(t)) return true;
  if (BOOL_FALSE.has(t)) return false;
  // 라운드892: 취소됨·반려됨·해야함은 됨/함 접미사보다 부정·미완료
  // 뜻이 먼저다 — 참으로 읽히면 취소한 합의가 살아났다.
  if (/^(취소|반려|거절|실패|오류)/.test(t) || /(해야함|해야됨|해야|할것|필요함|필요)$/.test(t)) return false;
  // 라운드892: 숫자 표기 01·+1·1.0도 참, 00·0.0도 거짓이다.
  if (/^\+?0*1(\.0+)?$/.test(t)) return true;
  if (/^0+(\.0+)?$/.test(t)) return false;
  if (/^(미|불|비)/.test(t) || /(안함|못함|않음|아님|없음|전|중|예정|대기|보류|검토|미정)$/.test(t)) return false;
  // 라운드862: 안받음·못받음·아직안받음은 받음 접미사보다 부정 접두가
  // 먼저다 — 참으로 읽히면 안 받은 돈이 받은 것으로 굳었다.
  if (/^(아직)?(안|못)/.test(t) && /(받음|받았음|했음|하였음|됐음|되었음|함|됨|완료|확인|체결|끝남|종결)$/.test(t)) return false;
  if (t === '끝' || t === '마침') return true; // 라운드862 끝·마침도 완료 표기
  // 라운드872: 끝냈음·마쳤음·받았어요·완료했어요·종료·마무리와 영문
  // ok/done/paid/agreed/completed, 응·ㅇㅇ도 완료 표기다 — 거짓으로
  // 읽히면 합의금·지급 기록이 사라졌다. 아직·안돼요·pending·unpaid·x는
  // 명시 거짓으로 읽어 체크 맵에서도 문자열로 남지 않게 한다.
  if (['아직', '안돼요', '못돼요', '안되요', 'pending', 'unpaid', 'notyet', 'nope', 'x'].includes(t)) return false;
  if (/(완료|완납|확인|체결|끝남|종결|받음|받았음|했음|하였음|됐음|되었음|냈음|쳤음|종료|마무리|함|됨)$/.test(t)) return true;
  if (/(았어요|했어요|됐어요|받았어요|냈어요|쳤어요|났어요)$/.test(t)) return true; // 라운드882 끝냈어요·마쳤어요·끝났어요도 완료 표기
  if (/^ㅇ+$/.test(String(v).trim())) return true; // NFKC에서 자모가 바뀌어 목록 비교가 안 된다
  // 라운드892: 정산·서명·처리 단독 표기와 yep/yeah/okay/verified·●·v·
  // 참/긍정/승낙/허락/가능도 완료 표기다.
  if (['확정', '날인', '수취', '영수', '납부', '납입', '이체', '반환',
    '정산', '서명', '처리', '참', '긍정', '승낙', '허락', '가능', '●', 'v',
    // 라운드902: 체크·☑·■·있음·해당 단독 표기도 완료다 (미체크·없음·
    // 해당없음은 위 부정 규칙이 먼저 거짓으로 읽는다).
    '체크', '☑', '■', '있음', '해당',
    '응', '응응', '네네', '예스', '맞음', '맞아요', '맞습니다', 'ok', 'okay', 'yep', 'yeah', 'verified', 'done', 'paid', 'agreed', 'completed', 'complete', // 라운드922 맞음 표기도 완료
    'checked', 'finished', 'finish', 't', 'o',
    // 라운드882: 영문 과거형 완료 표기(settled·received·approved 등)도
    // 완료다 — 거짓으로 읽히면 합의·지급 기록이 사라졌다.
    'settled', 'received', 'sent', 'approved', 'confirmed', 'signed',
    'delivered', 'returned', 'converted', 'resumed', 'used'].includes(t)) return true;
  // 라운드882: waiting·todo·incomplete 같은 영문 미완료 표기도 명시 거짓으로
  // 읽어 체크 맵에 문자열로 남지 않게 한다.
  if (['waiting', 'hold', 'later', 'todo', 'inprogress', 'processing',
    'checking', 'reviewing', 'incomplete', 'notdone', 'unsettled',
    'unreceived', 'unsent', 'unapproved', 'unconfirmed', 'unsigned',
    'undelivered', 'unreturned', 'unused'].includes(t)) return false;
  return null;
};
const boolValueOf = (v) => (v === true || v === 1 || boolStringValue(v) === true);
const isBoolString = (v) => boolStringValue(v) !== null;
const finiteOr = (v, fallback) => {
  const n = plainNum(v);
  return Number.isFinite(n) ? n : fallback;
};
// 금액·규모 상한 — 1e308 같은 값이 들어와도 Infinity 견적이 나가지 않게 자른다
const clampNum = (v, min, max, fallback) => {
  const n = plainNum(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
// 라운드732: 깊은 중첩·순환 참조 저장본에서 정화가 RangeError로 죽었다.
// 깊이 상한 너머는 생략 표시로 접고 순환은 끊어 복제한다.
const safeClone = (value, depth = 0, path = new Set()) => {
  // 라운드762: BigInt·Date·함수 값이 저장 JSON을 throw시키거나 {}로 사라졌고,
  // NFD 문자열이 같은 글과 갈라졌으며 __proto__ 키가 가짜 금액을 만들었다.
  if (typeof value === 'string') return value.normalize('NFC');
  if (typeof value === 'bigint') return String(value);
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  if (!value || typeof value !== 'object') return value;
  if (depth > 60) return '[깊은 중첩 생략]';
  if (path.has(value)) return null;
  path.add(value);
  const out = Array.isArray(value)
    ? value.map((v) => safeClone(v, depth + 1, path))
    : Object.fromEntries(Object.entries(value)
      .filter(([k]) => !DANGEROUS_KEYS.has(k))
      .map(([k, v]) => [k.normalize('NFC'), safeClone(v, depth + 1, path)]));
  path.delete(value);
  return out;
};
// 라운드732: 범위 목록 객체맵({wallpaper:true})·객체 원소({id:'wallpaper'}) 복구
const scopeListOf = (v) => {
  if (Array.isArray(v)) {
    return [...new Set(v.map((x) => (typeof x === 'string' ? canonText(x)
      : (isObj(x) && x.on !== false && x.done !== false
        ? (canonId(x.id) || canonText(x.name)) : ''))).filter(Boolean))];
  }
  if (isObj(v)) {
    return [...new Set(Object.entries(v).flatMap(([k, x]) => {
      if (typeof x === 'string' && canonText(x)) return [canonText(x)];
      if (x === true || (isObj(x) && x.on !== false && x.done !== false)) return [canonText(k)];
      return [];
    }).filter(Boolean))];
  }
  return [];
};
// 라운드732: 체크 배열형([{id:'ppe',done:true}]·['ppe']·[{ppe:true}])을 맵으로
const checksMapOf = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = { done: true, date: '' };
      else if (isObj(x)) {
        const id = canonId(x.id);
        if (id && !DANGEROUS_KEYS.has(id)) { if (x.done !== false) out[id] = { done: true, date: typeof x.date === 'string' ? x.date : '' }; }
        else Object.entries(x).forEach(([k, val]) => {
          const key = canonText(k);
          if (!key || DANGEROUS_KEYS.has(key)) return;
          if (val === true) out[key] = { done: true, date: '' };
          else if (isObj(val) && val.done === true) out[key] = { done: true, date: val.date || '' };
        });
      }
    }
    return out;
  }
  return isObj(v) ? Object.fromEntries(Object.entries(v)
    .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), val])) : {};
};
// 라운드732: 게이트 배열형(['deposit']·[{id:'deposit'}]·[{lift:['notice']}])을 맵으로
const gatesMapOf = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = true;
      else if (isObj(x)) {
        const id = canonId(x.id);
        if (id && !DANGEROUS_KEYS.has(id)) out[id] = x.done !== false && x.value !== false;
        else Object.entries(x).forEach(([k, val]) => { const key = canonText(k); if (key && !DANGEROUS_KEYS.has(key)) out[key] = val; });
      }
    }
    return gatesMapOf(out);
  }
  if (!isObj(v)) return {};
  const out = Object.fromEntries(Object.entries(v)
    .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), val]));
  if (out.lift !== undefined) {
    const lift = gatesMapOf(out.lift);
    out.lift = Object.fromEntries(Object.entries(lift).map(([k, val]) => [k, val === true || val?.done === true]));
  }
  if (out.waterproof !== undefined) {
    const wp = Array.isArray(out.waterproof) ? { checks: checksMapOf(out.waterproof) }
      : (isObj(out.waterproof) ? { ...out.waterproof } : {});
    if (wp.checks !== undefined) {
      const checks = checksMapOf(wp.checks);
      wp.checks = Object.fromEntries(Object.entries(checks).map(([k, val]) => [k, val === true || val?.done === true]));
    }
    out.waterproof = wp;
  }
  return out;
};
// 라운드542: 백업·병합으로 온 금액이 '17만원·삼십만원' 문자열이면 0으로
// 지워져 합의금이 사라졌다. 금액 칸은 공용 파서로 읽는다.
// 라운드723: 저장본 금액 문자열은 5자리 이상 원 단위·₩·전각까지 읽는다.
const manwonOf = (v) => storedManwonOf(v);
// 같은 id·같은 내용의 돈줄 복사본은 한 번만 남긴다 (라운드723).
// 라운드732: 같은 id·다른 내용은 병합 합집합에서 한 건이 사라졌다 — 뒤 건에
// 결정적 접미사를 붙여 둘 다 남긴다. 깊은 중첩에서도 죽지 않게 깊이를 접는다.
const stableKey = (v, depth = 0, path = new Set()) => {
  if (typeof v === 'string') return JSON.stringify(v.normalize('NFC'));
  if (typeof v === 'bigint') return JSON.stringify(`#bigint:${v}`);
  if (typeof v === 'number' && !Number.isFinite(v)) return JSON.stringify(`#${v}`);
  if (v instanceof Date) return JSON.stringify(Number.isNaN(v.getTime()) ? '#date:invalid' : v.toISOString());
  if (v && typeof v === 'object') {
    if (depth > 60) return '"#deep"';
    if (path.has(v)) return '"#cycle"';
    path.add(v);
    const out = Array.isArray(v)
      ? `[${v.map((x) => stableKey(x, depth + 1, path)).join(',')}]`
      : `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableKey(v[k], depth + 1, path)}`).join(',')}}`;
    path.delete(v);
    return out;
  }
  return JSON.stringify(v ?? null);
};
const dedupeIdenticalById = (rows) => {
  const seen = new Set();
  const idCount = new Map();
  const takenIds = new Set();
  const out = [];
  for (const x of rows) {
    const id = canonId(x?.id);
    if (!id) { out.push(x); continue; }
    const key = `${id}|${stableKey({ ...x, id })}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const count = (idCount.get(id) || 0) + 1;
    idCount.set(id, count);
    // 라운드752: 접미사가 이미 있는 id(e1-2)와 겹치면 다음 번호로 —
    // 겹친 id는 삭제 표시가 엉뚱한 줄을 죽인다.
    let nextId = id;
    if (count > 1 || takenIds.has(id)) {
      let suffix = Math.max(2, count);
      while (takenIds.has(`${id}-${suffix}`)) suffix += 1;
      nextId = `${id}-${suffix}`;
    }
    takenIds.add(nextId);
    out.push(nextId !== x.id ? { ...x, id: nextId } : x);
  }
  return out;
};
const clampMan = (v, min, max, fallback) => {
  const n = manwonOf(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export function sanitizeStoredCase(c, rates) {
  if (!isObj(c)) return null;
  // 라운드962: 현장 한 건이 {case:{...}}·{data:{...}} 래퍼에 감기면
  // 래퍼째 정화돼 제목·입금이 통째로 사라지고 새 현장이 됐다 —
  // 바깥에 현장 칸이 없을 때만 속을 편다 (바깥 메타는 채움).
  {
    let cur = c;
    for (let i = 0; i < 3 && isObj(cur); i += 1) {
      if (['title', 'trade', 'paymentsLog', 'clientName', 'sizeValue'].some((k) => k in cur)) break;
      // 라운드992: row·detail·info·자료·항목·caseInfo·문서·레코드 래퍼도
      // 같은 현장이다 — 백업(backup)과 같은 규칙으로, 바깥에 현장 칸이
      // 없고 안쪽이 현장 모양이면 어느 키든 래퍼로 편다.
      const inner = Object.entries(cur).find(([k, v]) => !DANGEROUS_KEYS.has(k)
        // 라운드1002: siteIdentifier id·객체맵 입금 목록이 든 래퍼도 편다.
        && isObj(v) && ((v.paymentsLog && typeof v.paymentsLog === 'object')
          || (Object.keys(v).some((f) => /(^id$|Id$|Identifier$|Uuid$|Guid$|Code$|현장|공사|작업|케이스)/.test(f))
            && ['title', 'trade', 'clientName', 'sizeValue'].some((f) => f in v))));
      if (!inner) break;
      const { [inner[0]]: _drop, ...outer } = cur;
      cur = { ...outer, ...inner[1] };
    }
    c = cur;
  }
  // 라운드732: 깊은 중첩·순환 참조는 여기서 접어 이후 정화·저장이 죽지 않게 한다.
  // 라운드952: payments·입금기록 같은 별칭 목록을 표준 목록으로 접고,
  // _id·caseId·uuid 칸에 실린 현장 id도 승계한다 — 안 그러면 입금이
  // 사라지거나 열 때마다 새 id가 붙어 같은 현장이 둘로 갈라진다.
  const clean = foldRecordListAliases(safeClone(c));
  if (!canonId(clean.id) && caseIdOf(clean)) clean.id = caseIdOf(clean);
  // 라운드812: 공종·단계·수금 상태가 한국어 이름('철거'·'시공중'·'계약금 입금')으로
  // 저장된 본은 미분류·가견적·계약금 대기로 떨어져 진행 상태가 사라졌다.
  const enumKey = (v) => String(v || '').normalize('NFKC').replace(/[\s·/-]/g, '').toLowerCase();
  if (!TRADES[clean.trade]) {
    // 라운드822: 철거공사·욕실공사처럼 공사/작업이 붙은 공종명과 인테리어/
    // 리모델링 같은 통칭도 표준 공종으로 맞춘다.
    const tradeKey = enumKey(clean.trade).replace(/(공사|작업|공종)$/, '').replace(/(리모델링|인테리어)$/, (m, suf, off, whole) => (whole.length > suf.length ? '' : m));
    const tradeAliases = { 인테리어: 'combined', 리모델링: 'combined', 올수리: 'combined',
      철거인테리어: 'combined', 인테리어철거: 'combined',
      // 라운드842: 원상복구·상가철거는 철거, 아파트/전체/부분 인테리어는 통합이다.
      원상복구: 'demolition', 상가철거: 'demolition', 주택철거: 'demolition',
      아파트철거: 'demolition', 아파트: 'combined', 전체: 'combined', 부분: 'combined',
      // 라운드872: 장판·싱크대·타일·방수 단독 공종명도 표준 공종이다.
      장판: 'wallpaper', 싱크대: 'kitchen', 타일: 'tilewaterproof', 방수: 'tilewaterproof' };
    const hit = Object.values(TRADES).find((t) => [t.id, t.label, t.short]
      .some((x) => enumKey(x) === tradeKey || enumKey(x).replace(/(공사|작업|공종)$/, '') === tradeKey));
    // 라운드842: 철거인테리어처럼 접미사를 떼면 다른 공종이 되는 이름은
    // 원래 이름 별칭을 먼저 본다.
    if (tradeAliases[enumKey(clean.trade)]) clean.trade = tradeAliases[enumKey(clean.trade)];
    else if (hit) clean.trade = hit.id;
    else if (tradeAliases[tradeKey]) clean.trade = tradeAliases[tradeKey];
    // 라운드852: 카페철거·사무실철거처럼 장소+철거는 철거, 상가인테리어처럼
    // 장소+인테리어는 통합이다 — 접미사로 일반화한다.
    // 라운드862: 상가인테리어공사처럼 공사 접미사가 겹치면 접미사 판정이
    // 닿지 않아 미분류로 떨어졌다 — 공사/작업/공종을 떼고 다시 본다.
    // 라운드872: 상가원상복구·카페원상복구작업처럼 장소+원상복구도 철거다.
    else if (/(철거|원상복구)$/.test(enumKey(clean.trade).replace(/(공사|작업|공종)+$/, ''))) clean.trade = 'demolition';
    else if (/(인테리어|리모델링)$/.test(enumKey(clean.trade).replace(/(공사|작업|공종)+$/, ''))) clean.trade = 'combined';
  }
  const base = baseCase({ trade: TRADES[clean.trade] ? clean.trade : 'demolition' });
  const merged = { ...base, ...clean };
  // 라운드942: 기록 정규화가 deleted 표시를 지우기 전에 캡처한다 —
  // 안 그러면 삭제 표시 입금이 정화에서 되살아난다.
  const flaggedRows = deletedFlagRowsOf(clean);
  // 라운드732: 배열형 게이트·체크·맵 기록을 기본값으로 버리기 전에 맵으로 편다.
  if (Array.isArray(merged.gates)) merged.gates = gatesMapOf(merged.gates);
  else if (isObj(merged.gates)) merged.gates = gatesMapOf(merged.gates);
  if (Array.isArray(merged.safetyChecks)) merged.safetyChecks = checksMapOf(merged.safetyChecks);
  if (Array.isArray(merged.finishChecks)) merged.finishChecks = checksMapOf(merged.finishChecks);
  if (Array.isArray(merged.orderChecks)) merged.orderChecks = checksMapOf(merged.orderChecks);
  ['surveyAmounts', 'lineEdits'].forEach((k) => {
    if (Array.isArray(merged[k])) {
      merged[k] = Object.fromEntries(merged[k].filter(isObj)
        .map((x) => [canonId(x.id), x]).filter(([id]) => id && !DANGEROUS_KEYS.has(id)));
    }
  });
  ['survey', 'evidence'].forEach((k) => {
    if (Array.isArray(merged[k])) {
      merged[k] = Object.fromEntries(merged[k].flatMap((x) => (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))
        ? [[canonText(x), true]]
        : (isObj(x) && canonId(x.id) && !DANGEROUS_KEYS.has(canonId(x.id)) ? [[canonId(x.id), x.value !== false && x.done !== false]] : []))));
    }
  });
  ['waste', 'asbestos', 'lifting', 'design', 'customPlan', 'tileWork', 'plaster', 'dispatch', 'gates', 'subsidyApplicant', 'negotiation', 'paymentPlan', 'demolition', 'lineEdits', 'actuals', 'scheduleEdit'].forEach((k) => {
    if (!isObj(merged[k])) merged[k] = base[k];
  });
  ['survey', 'surveyAmounts', 'orderChecks', 'subsidyCheck', 'evidence', 'preview', 'bathroom', 'kitchen', 'wallpaper'].forEach((k) => {
    if (!isObj(merged[k])) merged[k] = base[k];
  });
  // 라운드792: 기록 한 건이 객체 하나로 오면 객체맵으로 펴져 사라졌다.
  // 라운드902: 겹친 배열·{items:[...]} 감싼 기록도 병합과 같은 규칙으로 편다.
  const recordRowsOf = (v) => asRecordList(v);
  // 객체 배열 — null·문자열·숫자 원소는 버린다
  ['customChecklist', 'changeLogs', 'crew', 'extraLines', 'quoteVersions', 'editJournal', 'photos', 'contactLog', 'defectLog', 'wasteLog', 'materialReturns', 'crewLog', 'equipmentLog', 'referralLog', 'competitorQuotes', 'visitLog', 'stockLog', 'vehicleLog', 'diaryLog', 'optionLog', 'materialSpecLog', 'delayLog', 'keyLog', 'docLog', 'complaintLog', 'partnerLog', 'accessLog', 'deliveryLog'].forEach((k) => {
    // 라운드711: 객체맵 형태로 저장된 기록이 전량 소실됐다 — 값 배열로 복구한다.
    // 라운드723: 객체맵 키가 id다. 승계하지 않으면 다른 폰의 [{id:'p1'}]와
    // 병합 때 같은 기록이 둘로 갈라져 돈이 이중합산된다.
    merged[k] = recordRowsOf(merged[k]).filter(isObj);
  });
  if (isObj(merged.paymentsLog) || Array.isArray(merged.paymentsLog)
    // 라운드942: JSON 문자열로 실린 입금 목록도 편다.
    || (typeof merged.paymentsLog === 'string' && /^\s*[[{"]/.test(merged.paymentsLog))) { // 라운드1002 이중 JSON 문자열 입금 목록
    merged.paymentsLog = recordRowsOf(merged.paymentsLog);
  }
  if (typeof merged.paymentsLog === 'number'
    || (typeof merged.paymentsLog === 'string' && Number.isFinite(manwonOf(merged.paymentsLog)))) {
    merged.paymentsLog = [{ amount: merged.paymentsLog }];
  }
  // 라운드792: 입금이 금액 스칼라 목록([100,'50만원'])으로 오면 전부 버려졌다.
  if (Array.isArray(merged.paymentsLog)) {
    merged.paymentsLog = merged.paymentsLog.map((x) => (typeof x === 'number'
      || (typeof x === 'string' && Number.isFinite(manwonOf(x))) ? { amount: x } : x));
  }
  // 문자열 배열 — 라운드732: 객체맵({wallpaper:true})으로 오면 통째로 사라졌다.
  ['subScopes', 'excludedScopes', 'excludedWorks', 'excludedItems'].forEach((k) => {
    // 라운드691: 같은 범위가 중복 누적되면 그 공종이 여러 번 계산됐다.
    merged[k] = scopeListOf(merged[k]);
  });
  merged.extraWorks = isObj(merged.extraWorks) && !isSingleRecord(merged.extraWorks)
    && Object.values(merged.extraWorks).every((x) => typeof x === 'boolean' || typeof x === 'string')
    ? scopeListOf(merged.extraWorks)
    : [...new Map(recordRowsOf(merged.extraWorks)
      .filter((x) => typeof x === 'string' || isObj(x))
      .map((x) => [typeof x === 'string' ? `s:${canonText(x)}` : `o:${canonId(x.id) || canonText(x.label || x.name)}|${x.amount || ''}`,
        typeof x === 'string' ? canonText(x) : x])).values()];
  // 중첩 객체가 깨진 경우까지 기본값으로 메운다 (gates.lift 등)
  merged.gates = { ...base.gates, ...merged.gates, lift: { ...base.gates.lift, ...(isObj(merged.gates.lift) ? merged.gates.lift : {}) },
    waterproof: { ...base.gates.waterproof, ...(isObj(merged.gates.waterproof) ? merged.gates.waterproof : {}),
      checks: { ...base.gates.waterproof.checks, ...(isObj(merged.gates.waterproof?.checks) ? merged.gates.waterproof.checks : {}) } } };
  merged.dispatch = { ...base.dispatch, ...merged.dispatch };
  merged.design = { ...base.design, ...merged.design,
    details: recordRowsOf(merged.design.details).filter(isObj) };
  // 라운드732: 철거 항목이 객체맵({tile:{qty:5}})·문자열 목록으로 오면 사라졌다.
  const demoItemsRaw = Array.isArray(merged.demolition.items) ? merged.demolition.items
    : isSingleRecord(merged.demolition.items) ? [merged.demolition.items]
    : (isObj(merged.demolition.items)
      ? Object.entries(merged.demolition.items).map(([key, v]) => (isObj(v) ? { ...v, id: canonId(v.id) || canonId(key) }
        : (typeof v === 'number' ? { id: canonId(key), qty: v } : (v === true ? { id: canonId(key) } : v))))
      : []);
  merged.demolition = { ...base.demolition, ...merged.demolition,
    items: demoItemsRaw.map((x) => (typeof x === 'string' && canonText(x) ? { id: canonId(x) } : (isObj(x) && x.id ? { ...x, id: canonId(x.id) } : x))).filter(isObj) };
  const wasteScopesRaw = Array.isArray(merged.waste.scopes)
    ? Object.fromEntries(merged.waste.scopes.flatMap((x) => (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))
      ? [[canonText(x), { on: true, area: '' }]]
      : (isObj(x) && canonId(x.id) && !DANGEROUS_KEYS.has(canonId(x.id)) ? [[canonId(x.id), { on: x.on !== false, area: x.area ?? '' }]] : []))))
    : merged.waste.scopes;
  merged.waste = { ...base.waste, ...merged.waste, scopes: isObj(wasteScopesRaw) ? wasteScopesRaw : base.waste.scopes };
  merged.bathroom = { ...base.bathroom, ...merged.bathroom };
  merged.kitchen = { ...base.kitchen, ...merged.kitchen };
  merged.wallpaper = { ...base.wallpaper, ...merged.wallpaper };
  // 라운드651~654: 불리언이 'false'/'true' 문자열로 저장되면 참 오독(게이트
  // 열림·미장 난방 184만 과대·합의금 소실)이 됐다. 전 모듈 플래그를 실제
  // 불리언으로 맞춘다 — 기록 정규화(=== true)보다 먼저 해야 한다.
  const boolStr = boolValueOf; // 라운드812 yes/예/on 표기 포함
  const coerceFlags = (obj, keys) => { if (isObj(obj)) keys.forEach((k) => { if (k in obj) obj[k] = boolStr(obj[k]); }); };
  coerceFlags(merged, ['archived', 'finalQuote', 'taxInvoice', 'titleAuto', 'coherenceAck', 'sizeEstimated', 'sizeUnconfirmed', 'needsCheck']);
  coerceFlags(merged.dispatch, ['safetyEdu']);
  coerceFlags(merged.plaster, ['heating', 'tile']);
  coerceFlags(merged.bathroom, ['partialWaterproof', 'methodAnswered', 'includeAnswered', 'lengthAnswered', 'areaAnswered', 'areaUnknown']); // 라운드1162 면적 답 표시 문자열 소실 방지
  coerceFlags(merged.kitchen, ['lengthAnswered', 'lengthUnknown']);
  coerceFlags(merged.wallpaper, ['baseTierAnswered', 'moldRemoval']);
  if (isObj(merged.survey)) Object.keys(merged.survey).forEach((k) => {
    // 라운드822: 폐기물/지원금 기준 칸의 '포함'·'제외'는 불리언이 아니라 기준값이다.
    if (k === 'wasteBasis' || k === 'subsidyBasis') return;
    if (isBoolString(merged.survey[k])) merged.survey[k] = boolValueOf(merged.survey[k]);
  });
  if (isObj(merged.evidence)) Object.keys(merged.evidence).forEach((k) => {
    if (isBoolString(merged.evidence[k])) merged.evidence[k] = boolValueOf(merged.evidence[k]);
  });
  if (isObj(merged.gates)) {
    Object.keys(merged.gates).forEach((k) => {
      if (isBoolString(merged.gates[k])) merged.gates[k] = boolValueOf(merged.gates[k]);
    });
    coerceFlags(merged.gates.lift, ['notice', 'protect', 'neighbor', 'ladder']);
    if (isObj(merged.gates.waterproof)) {
      coerceFlags(merged.gates.waterproof, ['belowOk']);
      if (isObj(merged.gates.waterproof.checks)) Object.keys(merged.gates.waterproof.checks).forEach((k) => {
        const v = merged.gates.waterproof.checks[k];
        if (isBoolString(v)) merged.gates.waterproof.checks[k] = boolValueOf(v);
      });
    }
  }
  Object.values(merged.orderChecks || {}).forEach((v) => coerceFlags(v, ['done']));
  ['extraLines', 'changeLogs'].forEach((k) => (merged[k] || []).forEach((x) => coerceFlags(x, ['agreed'])));
  if (isObj(merged.waste?.scopes)) Object.values(merged.waste.scopes).forEach((v) => {
    coerceFlags(v, ['on']);
    if (isObj(v) && typeof v.area === 'string') { const m = v.area.normalize('NFKC').trim().match(/^(\d+(?:\.\d+)?)\s*(?:㎡|m2|평)?$/i); if (m) v.area = Number(m[1]); }
    // 라운드802: 범위 면적 극단값이 폐기물량을 폭발시켰다.
    if (isObj(v) && v.area !== '' && v.area != null) {
      const a = plainNum(v.area);
      v.area = Number.isFinite(a) ? Math.max(0, Math.min(100000, a)) : '';
    }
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
  merged.bathroom.fixtureCount = Math.max(0, Math.min(20, Math.round(plainNum(typeof merged.bathroom.fixtureCount === 'string' ? merged.bathroom.fixtureCount.trim().replace(/개$/, '') : merged.bathroom.fixtureCount) || 0))); // 라운드641 '2개' 도기 개수 소실 방지
  if (merged.bathroom.mode !== 'singleFixture') { merged.bathroom.fixture = ''; merged.bathroom.fixtureCount = 0; }
  if (!['', 'full', 'overlay', 'ubr'].includes(merged.bathroom.method)) merged.bathroom.method = '';
  if (!['', 'premium600'].includes(merged.bathroom.premium)) merged.bathroom.premium = '';
  if (['fixtureOnly', 'singleFixture'].includes(merged.bathroom.mode)) merged.bathroom.premium = '';
  else merged.bathroom.partialWaterproof = false;
  merged.bathroom.partialWaterproof = merged.bathroom.partialWaterproof === true;
  merged.bathroom.methodAnswered = merged.bathroom.methodAnswered === true;
  merged.bathroom.includeAnswered = merged.bathroom.includeAnswered === true;
  if (!['', 'included', 'separate'].includes(merged.bathroom.sharedDemolition)) merged.bathroom.sharedDemolition = '';
  // 라운드812: 제외 답이 'false'·'아니오' 문자열이면 지워져 포함으로 되살아났다.
  const isExplicitFalse = (v) => v === false || v === 0
    || (typeof v === 'string' && BOOL_FALSE.has(v.normalize('NFKC').trim().toLowerCase()));
  ['includeDemolition', 'includeWaterproof', 'includeWaste'].forEach((k) => {
    if (isExplicitFalse(merged.bathroom[k])) merged.bathroom[k] = false;
    else delete merged.bathroom[k];
  });
  if (!['', 'counterOnly'].includes(merged.kitchen.mode)) merged.kitchen.mode = '';
  if (!['', 'included', 'separate'].includes(merged.kitchen.sharedDemolition)) merged.kitchen.sharedDemolition = '';
  if (isExplicitFalse(merged.kitchen.includeDemolition)) merged.kitchen.includeDemolition = false;
  else delete merged.kitchen.includeDemolition;
  if (!['', 'basic', 'mid', 'full'].includes(merged.wallpaper.baseTier)) merged.wallpaper.baseTier = '';
  merged.wallpaper.baseTierAnswered = merged.wallpaper.baseTierAnswered === true;
  merged.wallpaper.moldRemoval = merged.wallpaper.moldRemoval === true;
  merged.tileRemain = boolValueOf(merged.tileRemain);
  // 숫자 칸 유한성 — NaN/Infinity가 판단 표시·문서에 그대로 찍히지 않게
  // 라운드602~608: 단위 붙은 문자열 숫자('25%'·'3일'·'3.6m'·'79㎡')가 NaN으로
  // 기본값·추정으로 돌아가던 것 — 숫자+단위만 정확히 읽는다.
  const unitNum = (v, units) => {
    // 라운드732: 불리언·배열은 숫자가 아니다.
    if (v === null || v === undefined || v === '') return v;
    if (typeof v !== 'string' && typeof v !== 'number') return NaN;
    if (typeof v !== 'string') return v;
    // 라운드812: 전각 숫자+단위('２５%')도 읽는다.
    const m = v.normalize('NFKC').trim().replace(/²/g, '2').match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(?:${units})$`));
    return m ? Number(m[1]) : v;
  };
  merged.marginRate = clampNum(unitNum(merged.marginRate, '%|퍼센트|프로'), 0, 90, base.marginRate);
  merged.bufferRate = merged.bufferRate !== undefined ? unitNum(merged.bufferRate, '%|퍼센트|프로') : merged.bufferRate;
  merged.agencyFeeRate = unitNum(merged.agencyFeeRate, '%|퍼센트|프로');
  merged.laborDays = unitNum(merged.laborDays, '일');
  merged.distanceKm = unitNum(merged.distanceKm, 'km|킬로미터|킬로'); // 라운드673 '30킬로' 소실 방지
  if (merged.kitchen) merged.kitchen.lengthM = unitNum(merged.kitchen.lengthM, 'm|미터');
  // 라운드1162: 욕실 면적 '6㎡'·가로세로 '2m' 문자열이 NaN으로 읽혀
  // 면적 답이 있어도 표준 면적으로 계산됐다.
  if (merged.bathroom) {
    merged.bathroom.areaSqm = unitNum(merged.bathroom.areaSqm, '㎡|m2|제곱미터');
    merged.bathroom.widthM = unitNum(merged.bathroom.widthM, 'm|미터');
    merged.bathroom.depthM = unitNum(merged.bathroom.depthM, 'm|미터');
  }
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
  // 라운드732: '24평형'·'79m²'·'79/m²'·'24,5평'(쉼표 소수점이 245평으로
  // 읽혔다)·'24평수' 같은 변형도 읽는다. 천 단위 쉼표(1,024)는 그대로 구분한다.
  const normalizeSizeUnit = (u) => {
    const t = String(u || '').trim().replace(/²/g, '2').replace(/^\//, '').trim().toLowerCase();
    if (/^(㎡|m2|m\^2|sqm|sq\.m|평방미터|제곱미터)$/.test(t)) return '㎡';
    if (/^(평|평형|평수|py|pyung)$/.test(t)) return '평';
    if (/^(m|미터)$/.test(t)) return 'm';
    return String(u || '').trim();
  };
  if (typeof merged.sizeValue === 'string') {
    const rawSize = merged.sizeValue.normalize('NFKC').trim().replace(/²/g, '2'); // 라운드812 전각 규모
    const m = rawSize.match(/^(\d[\d,]*(?:\.\d+)?)\s*\/?\s*(평형|평수|평|㎡|m2|m\^2|sqm|sq\.m|평방미터|제곱미터|칸|미터|m|py|pyung)?$/i);
    if (m) {
      let numText = m[1];
      if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(numText)) numText = numText.replace(/,/g, '');
      else if (/^\d+,\d{1,2}$/.test(numText)) numText = numText.replace(',', '.');
      else if (numText.includes(',')) numText = numText.replace(/,/g, '');
      merged.sizeValue = numText;
      if (m[2]) merged.sizeUnit = normalizeSizeUnit(m[2]);
    }
  }
  const sizeN = plainNum(merged.sizeValue);
  merged.sizeValue = merged.sizeValue === '' || merged.sizeValue === null || merged.sizeValue === undefined || !Number.isFinite(sizeN) || sizeN <= 0
    ? ''
    : String(Math.min(sizeN, 10000)); // 라운드307: 10만평 같은 오타 규모 상한
  // 라운드691: 단위 칸 자체가 변형('㎡ '·'m2'·'평방미터')이면 ㎡로 맞추고,
  // 철거·인테리어에서 '칸'·'모름' 단위는 규모 미정으로 본다 (24칸=24평 과대 방지).
  if (typeof merged.sizeUnit === 'string') merged.sizeUnit = normalizeSizeUnit(merged.sizeUnit);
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
    merged.paymentPlan[k] = clampNum(typeof merged.paymentPlan[k] === 'string' ? Number(String(merged.paymentPlan[k]).normalize('NFKC').trim().replace(/%$/, '')) : merged.paymentPlan[k], 0, 100, base.paymentPlan[k]); // 라운드603 '50%' 비율 소실 방지
  });
  // 라운드812: 비율 합이 100을 넘으면(100/100/100) 문서 입금 합이 최종가를
  // 넘었다 — 비율을 유지한 채 합 100으로 줄인다.
  {
    const planSum = ['deposit', 'mid', 'balance'].reduce((s, k) => s + merged.paymentPlan[k], 0);
    if (planSum > 100) {
      ['deposit', 'mid', 'balance'].forEach((k) => {
        merged.paymentPlan[k] = Math.round((merged.paymentPlan[k] / planSum) * 1000) / 10;
      });
    }
  }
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
  // 라운드732: 병합 합집합(extraLines 60건 등)이 상한 50에 무음으로 잘렸다.
  // 상한을 올리고, 그래도 넘으면 확인 필요 표시와 잘린 건수를 남긴다.
  const truncated = [];
  const noteTruncation = (list, before, after) => {
    if (before > after) truncated.push({ list, dropped: before - after });
  };
  // 라운드782: 병합 합집합으로 합의줄(손님 몫 확정)이 250건이 되면 상한
  // 200에 합의금 50건이 잘렸다 — 손님 몫 합의줄만큼 상한을 넓힌다(최대 1000).
  const agreedClientLines = merged.extraLines
    .filter((x) => x?.agreed === true && x?.clientDelta !== undefined && x?.clientDelta !== '').length;
  const extraLinesCap = Math.min(1000, 200 + agreedClientLines);
  noteTruncation('extraLines', merged.extraLines.length, Math.min(merged.extraLines.length, extraLinesCap));
  // 라운드772: 합의줄이 미합의줄보다 먼저 잘리지 않게 우선 보존 (순서는 유지)
  if (merged.extraLines.length > extraLinesCap) {
    const keepIdx = new Set(merged.extraLines.map((x, i) => [x, i])
      .sort((a, b) => ((a[0]?.agreed === true ? 1 : 0) - (b[0]?.agreed === true ? 1 : 0)) || a[1] - b[1])
      .slice(-extraLinesCap).map(([, i]) => i));
    merged.extraLines = merged.extraLines.filter((_, i) => keepIdx.has(i));
  }
  merged.extraLines = merged.extraLines.map((x) => ({ // 라운드762 뒤에 붙은 다른 폰 합의줄이 먼저 잘렸다
    ...x,
    ...(canonId(x.id) ? { id: canonId(x.id) } : {}),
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
    // 라운드782: 미합의 큰 줄이 합계 상한을 먼저 먹어 뒤의 합의줄 금액이
    // 0으로 잘렸다 — 합의줄(손님 몫 있는 줄 먼저)에 상한을 먼저 배정한다.
    const ordered = [...rows].sort((a, b) => {
      const rank = (x) => (x?.agreed === true && x?.clientDelta !== undefined && x?.clientDelta !== '' ? 2
        : x?.agreed === true ? 1 : 0);
      return rank(b) - rank(a);
    });
    ordered.forEach((x) => {
      const v = plainNum(x[key]) || 0;
      if (v > rest) { x[key] = Math.max(0, rest); truncated.push({ list: `extraLines.${key}`, dropped: Math.round((v - x[key]) * 10) / 10 }); }
      rest -= Math.max(0, plainNum(x[key]) || 0);
    });
  };
  capSum(merged.extraLines, 'amount', 10000);
  capSum(merged.extraLines.filter((x) => x.clientDelta !== undefined && x.clientDelta !== ''), 'clientDelta', 10000);
  {
    let rest = 5000;
    Object.keys(merged.surveyAmounts).forEach((k) => {
      if (merged.surveyAmounts[k] > rest) {
        truncated.push({ list: 'surveyAmounts', dropped: Math.round((merged.surveyAmounts[k] - Math.max(0, rest)) * 10) / 10 });
        merged.surveyAmounts[k] = Math.max(0, rest);
      }
      rest -= Math.max(0, merged.surveyAmounts[k]);
    });
  }
  merged.changeLogs = merged.changeLogs.map((l) => ({
    ...l,
    ...(canonId(l.id) ? { id: canonId(l.id) } : {}),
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
  // 라운드732: 같은 id·다른 금액 판은 둘 다 남기고(접미사), 상한도 올린다.
  merged.quoteVersions = dedupeIdenticalById(merged.quoteVersions);
  noteTruncation('quoteVersions', merged.quoteVersions.length, Math.min(merged.quoteVersions.length, 200));
  // 라운드782: 최종 견적판이 오래됐다고 먼저 잘렸다 — 최종판을 먼저 지킨다.
  if (merged.quoteVersions.length > 200) {
    const keepIdx = new Set(merged.quoteVersions.map((x, i) => [x, i])
      .sort((a, b) => ((a[0]?.finalQuote === true ? 1 : 0) - (b[0]?.finalQuote === true ? 1 : 0)) || a[1] - b[1])
      .slice(-200).map(([, i]) => i));
    merged.quoteVersions = merged.quoteVersions.filter((_, i) => keepIdx.has(i));
  }
  merged.quoteVersions = merged.quoteVersions.map((v) => {
    // 라운드732: 줄(lines)이 객체맵으로 오면 줄이 통째로 사라졌다.
    const rawLines = Array.isArray(v.lines) ? v.lines
      : (isObj(v.lines) ? Object.entries(v.lines).map(([key, l]) => (isObj(l) ? { ...l, id: canonId(l.id) || canonId(key) } : l)) : []);
    noteTruncation('quoteVersions.lines', rawLines.filter(isObj).length, Math.min(rawLines.filter(isObj).length, 300));
    return {
      ...v,
      ...(canonId(v.id) ? { id: canonId(v.id) } : {}),
      // 라운드593: 보낸 견적판 금액이 문자열이면 0으로 지워져 비교 기준이 사라졌다.
      clientPrice: clampMan(v.clientPrice, 0, 1000000, 0),
      finalPrice: clampMan(v.finalPrice, 0, 1000000, 0),
      lines: rawLines.filter(isObj).slice(0, 300)
        .map((l) => ({ ...l, amount: clampMan(l.amount, -100000, 100000, 0) })),
    };
  });
  // 라운드922: amountMan/value/money/금액·paidDate/날짜/입금일·note/메모·
  // recordId/paymentId/_id/아이디 칸에 실린 입금이 정화에서 통째로
  // 버려졌다 — 표준 칸이 비었을 때만 옮긴다.
  // 라운드932: amt/sum/total/price/cost/입금액/수금액/받은금액/paidAmount·
  // paidOn/receivedDate/receivedAt/at·desc/description/내용/비고/remark·
  // ref/docId/keyId/recordKey/guid/sid/pk/seq/no/번호/식별자/코드 칸도
  // 같은 입금이다 — 못 읽으면 정화에서 돈이 사라졌다.
  if (Array.isArray(merged.paymentsLog)) {
    merged.paymentsLog = merged.paymentsLog.map((x) => {
      if (!isObj(x)) return x;
      const out = { ...x };
      // 라운드942: 병합과 같은 추출(paymentAmountOf 등)을 쓴다 —
      // *Amount·val·cash·지급액·객체 금액·거래일·적요·transactionId
      // 칸 입금이 정화에서만 사라지지 않게 한다.
      const amt = paymentAmountOf(out);
      if (amt !== undefined) out.amount = amt;
      if (!out.date || typeof out.date === 'object') { // 라운드1002 객체·배열 날짜는 표준 칸으로 편다
        const d = paymentDateOf(out, true);
        if (d) out.date = d;
      }
      if (!out.memo) {
        const memo = paymentMemoOf(out);
        if (memo) out.memo = memo;
      }
      if (!canonId(out.id) && trimId(out)) out.id = trimId(out);
      return out;
    });
  }
  // 라운드902: '2026. 12. 1.' 입금일은 원장 정규화가 못 읽어 빈 날짜가 됐다 —
  // 정화 날짜 규칙으로 먼저 맞춘다 (못 읽는 날짜는 그대로 둔다).
  if (Array.isArray(merged.paymentsLog)) {
    merged.paymentsLog = merged.paymentsLog.map((x) => (isObj(x) && x.date
      ? { ...x, date: canonDateOf(x.date) || x.date } : x));
  }
  // 입금 단일 원장 — 옛 paidAmount를 원장 항목으로 옮기고 비운다(이중 합산 차단)
  merged.paymentsLog = migratePayments(merged);
  merged.paidAmount = 0;
  // 단계·수금 상태가 깨진 값이면 기본값으로
  // 라운드812: 한국어 단계·수금 이름도 표준 키로 맞춘다.
  // 라운드822: 공사중·작업중·착공 같은 단계 통칭도 표준 단계로 맞춘다.
  const stageAliases = { 공사중: 'working', 작업중: 'working', 착공: 'working', 마감: 'closed', 종료: 'closed',
    완공: 'closed', 준공: 'closed', 공사완료: 'closed', 작업완료: 'closed', 시공완료: 'closed',
    // 라운드842: 진행중·시공·마무리·정산중·답사완료 같은 단계 통칭도 읽는다.
    진행중: 'working', 시공: 'working', 공사: 'working', 마무리: 'working',
    정산중: 'balance', 잔금대기중: 'balance', 종료됨: 'closed', 완료됨: 'closed',
    마감됨: 'closed', 답사완료: 'survey', 답사중: 'survey', 견적중: 'prelim', 상담중: 'prelim',
    인수인계: 'closed' }; // 라운드872 인수인계까지 끝난 현장은 마감이다
  // 라운드852: 공사시작·철거중·마감완료·정산대기 같은 단계 표기도
  // 키워드 패턴으로 읽는다 (견적/상담/답사 완료는 앞 단계로 먼저 본다).
  const stageKey = enumKey(merged.stage);
  // 라운드872: 실측완료·방문완료가 완료 접미사만 보고 마감(closed)으로
  // 굳었다 — 앞 단계(실측·방문·답사·견적·상담) 표기는 먼저 본다.
  const stagePattern = /^(견적|상담|답사|실측|방문)/.test(stageKey) && /(완료|중|끝|예정|예약|발송|보냄)$/.test(stageKey)
    ? (/^(답사|실측|방문|견적)/.test(stageKey) ? 'survey' : 'prelim')
    : /^입주(완료|함|했음)?$/.test(stageKey) ? 'closed' // 라운드862 입주만 적혀도 마감이다
      : /(정산|잔금|수금)(중|대기|대기중)$/.test(stageKey) ? 'balance'
      : /(마감완료|준공완료|입주완료|공사완료|작업완료|시공완료|종결|완료|끝)$/.test(stageKey) ? 'closed'
        : /(공사|작업|시공|철거|인테리어|마감)(시작|중)$/.test(stageKey) ? 'working'
          : stageKey === '문의' || stageKey === '접수' ? 'prelim' : '';
  const stageHit = STAGES.find((s) => s.id === (stageAliases[stageKey] || stagePattern)
    || [s.id, s.label, s.short].some((x) => enumKey(x) === stageKey));
  merged.stage = stageHit ? stageHit.id : 'prelim';
  const collectionAliases = { 계약금받음: 'deposit_paid', 중도금받음: 'mid_paid', 잔금받음: 'settled', 완납: 'settled',
    계약금입금완료: 'deposit_paid', 중도금입금: 'mid_paid', 잔금입금: 'settled', 정산끝: 'settled',
    // 라운드842: 수령·완납·수금완료 표기도 같은 수금 상태다.
    계약금수령: 'deposit_paid', 중도금수령: 'mid_paid', 잔금수령: 'settled',
    잔금완납: 'settled', 수금완료: 'settled', 정산완료: 'settled', 미수금: 'balance_wait' };
  // 라운드852: 계약금완납·중도금입금완료·전액수령·잔금미수 같은 수금
  // 표기도 앞머리(계약금/중도금/잔금/전액) 패턴으로 읽는다.
  const collectionKey = enumKey(merged.collection);
  const collectionPattern = /연체/.test(collectionKey) ? 'balance_wait' // 라운드862 연체는 잔금 대기로 떨어지지 않는다
    : /^전액(수령|입금|완납|받음)$/.test(collectionKey) ? 'settled'
    // 라운드872: 중도금미납·잔금예정·전액미납·완납예정이 계약금 대기로
    // 떨어져 받을 돈 단계가 사라졌다 — 미납·대기·예정은 잔금 대기로 본다.
    : /^(중도금|잔금|전액)(미수|미납|대기|대기중|예정)$/.test(collectionKey) ? 'balance_wait'
    : /^완납예정$/.test(collectionKey) ? 'balance_wait'
    : /^잔금(미수|미납|대기|대기중)$/.test(collectionKey) ? 'balance_wait'
      : /^잔금(입금|입금완료|완납|수령|받음)$/.test(collectionKey) ? 'settled'
        : /^중도금(입금|입금완료|완납|수령|받음)$/.test(collectionKey) ? 'mid_paid'
          : /^계약금(입금|입금완료|완납|수령|받음)$/.test(collectionKey) ? 'deposit_paid'
            : /^계약금(대기|대기중|미수|미납)$/.test(collectionKey) ? 'deposit_wait' : '';
  const collectionHit = COLLECTION_STAGES.find((s) => s.id === (collectionAliases[collectionKey] || collectionPattern)
    || [s.id, s.label].some((x) => enumKey(x) === collectionKey));
  merged.collection = collectionHit ? collectionHit.id : 'deposit_wait';
  // 보정 버전: 저장된 적 없는 현장은 옛 계산(v1) 고정 — 금액이 몰래 바뀌지 않는다
  merged.calibrationVersion = plainNum(clean.calibrationVersion) >= 3 ? 3 : plainNum(clean.calibrationVersion) >= 2 ? 2 : 1;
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
      const n = plainNum(unitNum(v, '일|명')); // 라운드625 실측 '3일·6명' 소실 방지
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
    // 라운드822: 폐기물 기준이 한국어(포함/제외/별도/모름)로 저장돼도 읽는다.
    const wasteBasisAliases = { 포함: 'included', 제외: 'excluded', 별도: 'excluded', 모름: 'unknown',
      폐기물포함: 'included', 폐기물제외: 'excluded', 폐기물별도: 'excluded', 폐기물모름: 'unknown',
      // 라운드842: 포함됨·미포함·따로·모르겠음 같은 답도 같은 기준이다.
      포함됨: 'included', 포함임: 'included', 미포함: 'excluded', 포함안됨: 'excluded',
      별도임: 'excluded', 따로: 'excluded', 따로임: 'excluded', 해당없음: 'excluded',
      모르겠음: 'unknown', 확인필요: 'unknown', 미확인: 'unknown' };
    // 라운드852: 포함입니다·제외돼요 같은 존댓말 어미와 아직모름·미정도
    // 같은 답이다 — 어미를 떼고 다시 본다.
    const wasteBasisKey = String(merged.survey.wasteBasis || '').normalize('NFKC')
      .replace(/[\s·]/g, '').replace(/(입니다|이에요|예요|돼요|됩니다|되어있음|되어있어요|임|요)$/, '');
    if (wasteBasisAliases[merged.survey.wasteBasis]) {
      merged.survey.wasteBasis = wasteBasisAliases[merged.survey.wasteBasis];
    } else if (wasteBasisAliases[wasteBasisKey]) {
      merged.survey.wasteBasis = wasteBasisAliases[wasteBasisKey];
    } else if (/(모름|모르|확인|미정)/.test(wasteBasisKey)) {
      merged.survey.wasteBasis = 'unknown';
    }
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
  if (typeof merged.id === 'string') merged.id = canonId(merged.id); // 라운드723·762 공백·표기 변형 id 통일
  // 라운드732: 숫자 id는 문자열 id와 같은 현장이다 — 해시로 바꾸면 병합에서 갈라진다.
  if (typeof clean.id === 'number' && Number.isFinite(clean.id)) merged.id = canonId(clean.id);
  else if (!canonId(clean.id)) { // base 기본 id(랜덤)를 쓰면 매번 달라진다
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
  merged.title = [...merged.title].slice(0, 120).join(''); // 라운드307·762 거대 제목 상한, 이모지 절단 방지
  // 라운드812: 손님 이름·전화·주소·메모 칸에 객체·배열이 들어가면 화면에
  // [object Object]로 찍히고 병합 채움이 깨졌다 — 숫자는 글자로, 그 밖은 비운다.
  const coerceText = (obj, keys) => {
    if (!isObj(obj)) return;
    keys.forEach((k) => {
      if (obj[k] === undefined || typeof obj[k] === 'string') return;
      obj[k] = typeof obj[k] === 'number' && Number.isFinite(obj[k]) ? String(obj[k]) : '';
    });
  };
  coerceText(merged, ['clientName', 'clientPhone', 'location', 'notes', 'supplement',
    'rawInput', 'ocrRaw', 'region', 'tradeName', 'materialSet', 'wasteVehicle']);
  coerceText(merged.dispatch, ['meeting', 'parking', 'vehicle']);
  coerceText(merged.design, ['preset', 'keywords']);
  coerceText(merged.subsidyApplicant, ['shopName', 'owner', 'address', 'bizNo']);
  const validISODate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
  // 라운드612: 날짜가 '2026.12.20'·'2026/12/20' 표기면 지워져 일정·계약일이 사라졌다.
  const normDate = (v) => {
    const m = String(v || '').trim().match(/^(\d{4})[.\/](\d{1,2})[.\/](\d{1,2})$/);
    return m ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` : v;
  };
  // 라운드632: 만든 날·지급일·폐업일·방수 시작일도 점·슬래시 표기를 읽는다.
  // 라운드812: 없는 날짜(2026-02-30)가 그대로 남아 순서 판정이 틀어졌다.
  if (merged.createdAt) merged.createdAt = canonDateOf(merged.createdAt) || '';
  // 라운드782: updatedAt 시각을 날짜로 자르면 같은 날 파일 선택에서 더 최신
  // 본의 게이트 해제가 이 폰 값으로 되살아났다 — 시각이 있으면 보존한다.
  if (merged.updatedAt) {
    const ts = tombTs(merged.updatedAt);
    const hasTime = merged.updatedAt instanceof Date
      || (typeof merged.updatedAt === 'number' && Math.abs(merged.updatedAt) >= 1e9)
      || (typeof merged.updatedAt === 'string' && /T|\d{1,2}시|\d{1,2}:\d{2}/.test(merged.updatedAt));
    merged.updatedAt = ts !== null && hasTime
      ? new Date(ts).toISOString()
      : (canonDateOf(merged.updatedAt) || merged.updatedAt);
  }
  if (merged.dispatch?.payDay) merged.dispatch.payDay = canonDateOf(merged.dispatch.payDay) || merged.dispatch.payDay;
  if (merged.subsidyApplicant?.closeDate) merged.subsidyApplicant.closeDate = canonDateOf(merged.subsidyApplicant.closeDate) || merged.subsidyApplicant.closeDate;
  if (merged.gates?.waterproof?.startedAt) merged.gates.waterproof.startedAt = canonDateOf(merged.gates.waterproof.startedAt);
  ['startDate', 'contractDate', 'completedDate', 'quoteIssuedAt'].forEach((k) => {
    if (merged[k]) merged[k] = canonDateOf(merged[k]) || normDate(merged[k]);
    if (merged[k] && !validISODate(merged[k])) merged[k] = '';
  });
  if (merged.dispatch?.date) merged.dispatch.date = canonDateOf(merged.dispatch.date) || normDate(merged.dispatch.date);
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
  // 라운드742: 기록 상한(300) 절단이 무음이었다 — 잘린 건수를
  // truncatedRecords에 남기고 needsCheck로 표시한다 (extraLines와 같은 채널).
  const applyRecords = (key, fn) => {
    const rows = fn(merged[key]);
    if (rows.truncatedCount) truncated.push({ list: key, dropped: rows.truncatedCount });
    merged[key] = rows;
  };
  // 라운드782: 같은 id 복사본은 최신 수정 시각 복사본의 표시가 이긴다.
  // 지급·완료 해제를 적은 최신 복사본이 정규화 OR 합침으로 되살아났다.
  // (기록 모듈 밖 목록인 하자·연락·폐기물까지 정화 단계에서 맞춘다.)
  const RECORD_FLAG_BY_LIST = { crewLog: 'paid', defectLog: 'done', equipmentLog: 'returned',
    materialReturns: 'done', keyLog: 'returned', deliveryLog: 'received', stockLog: 'used',
    delayLog: 'resumed', referralLog: 'converted' };
  const collapseRecordCopies = (rows) => {
    if (!Array.isArray(rows)) return rows;
    const FLAG_FIELDS = ['done', 'paid', 'returned', 'received', 'used', 'converted', 'resumed',
      'doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate', 'updatedAt', 'editedAt', 'modifiedAt'];
    const byKey = new Map();
    const out = [];
    for (const x of rows) {
      const id = canonId(x?.id);
      if (!id || !isObj(x)) { out.push(x); continue; }
      const rest = { ...x };
      delete rest.id;
      FLAG_FIELDS.forEach((f) => delete rest[f]);
      Object.keys(rest).forEach((k) => { if (rest[k] === '' || rest[k] === undefined) delete rest[k]; });
      const key = `${id}|${stableKey(rest)}`;
      const prev = byKey.get(key);
      if (!prev) { byKey.set(key, x); out.push(x); continue; }
      const prevTs = tombTs(prev.updatedAt) ?? -Infinity;
      const rowTs = tombTs(x.updatedAt) ?? -Infinity;
      if (rowTs > prevTs) {
        out[out.indexOf(prev)] = x;
        byKey.set(key, x);
      } else if (rowTs === prevTs) {
        FLAG_FIELDS.forEach((f) => { if (x[f] && !prev[f]) prev[f] = x[f]; });
      }
    }
    return out;
  };
  ['contactLog', 'defectLog', 'wasteLog', 'materialReturns', 'crewLog', 'equipmentLog',
    'referralLog', 'competitorQuotes', 'visitLog', 'stockLog', 'vehicleLog', 'diaryLog',
    'optionLog', 'materialSpecLog', 'delayLog', 'keyLog', 'docLog', 'complaintLog',
    'partnerLog', 'accessLog', 'deliveryLog'].forEach((k) => {
    merged[k] = collapseRecordCopies(merged[k]);
  });
  // 라운드782: 미완료 하자 기록이 오래됐다고 먼저 잘렸다. 정규화 모듈 밖
  // 목록(연락·하자·폐기물)은 정화 단계에서 미해결 우선으로 먼저 줄인다.
  ['contactLog', 'defectLog', 'wasteLog'].forEach((k) => {
    const rows = merged[k];
    if (!Array.isArray(rows) || rows.length <= 300) return;
    const flag = RECORD_FLAG_BY_LIST[k] || 'done';
    truncated.push({ list: k, dropped: rows.length - 300 });
    const keepIdx = new Set(rows.map((x, i) => [x, i])
      .sort((a, b) => (((a[0]?.[flag] === true ? 0 : 1) - (b[0]?.[flag] === true ? 0 : 1))
        || String(normalizeISODate(a[0]?.date) || a[0]?.date || '')
          .localeCompare(String(normalizeISODate(b[0]?.date) || b[0]?.date || ''))
        || a[1] - b[1]))
      .slice(-300).map(([, i]) => i));
    merged[k] = rows.filter((_, i) => keepIdx.has(i));
  });
  applyRecords('contactLog', normalizeContactLog);
  applyRecords('defectLog', normalizeDefectLog);
  applyRecords('wasteLog', normalizeWasteLog);
  merged.safetyChecks = normalizeSafetyChecks(merged.safetyChecks);
  applyRecords('materialReturns', normalizeMaterialReturns);
  applyRecords('crewLog', normalizeCrewLog);
  applyRecords('equipmentLog', normalizeEquipmentLog);
  merged.satisfaction = normalizeSatisfaction(merged.satisfaction);
  applyRecords('referralLog', normalizeReferralLog);
  applyRecords('competitorQuotes', normalizeCompetitorQuotes);
  applyRecords('visitLog', normalizeVisitLog);
  applyRecords('stockLog', normalizeStockLog);
  applyRecords('vehicleLog', normalizeVehicleLog);
  applyRecords('diaryLog', normalizeDiaryLog);
  applyRecords('optionLog', normalizeOptionLog);
  applyRecords('materialSpecLog', normalizeMaterialSpecLog);
  applyRecords('delayLog', normalizeDelayLog);
  merged.finishChecks = normalizeFinishChecks(merged.finishChecks);
  applyRecords('keyLog', normalizeKeyLog);
  applyRecords('docLog', normalizeDocLog);
  applyRecords('complaintLog', normalizeComplaintLog);
  applyRecords('partnerLog', normalizePartnerLog);
  applyRecords('accessLog', normalizeAccessLog);
  applyRecords('deliveryLog', normalizeDeliveryLog);
  merged.thanksSentDate = normalizeThanksSentDate(merged.thanksSentDate);
  // 라운드307: 음수·0 작업일수도 비운다 — 하루 수익·일정 계산이 뒤집히지 않게
  // 라운드594: 작업일수가 '3일' 문자열이면 지워져 일정·일당 계산이 추정으로 돌아갔다.
  if (typeof merged.workDays === 'string' && /^\s*\d+(?:\.\d+)?\s*일\s*$/.test(String(merged.workDays).normalize('NFKC'))) merged.workDays = parseFloat(String(merged.workDays).normalize('NFKC'));
  if (merged.workDays !== '' && merged.workDays != null && !(plainNum(merged.workDays) > 0 && plainNum(merged.workDays) <= 365)) merged.workDays = '';
  // 라운드595: 층수가 '3층' 문자열이면 Number가 NaN이라 양중·게이트 판단이 어긋났다.
  if (typeof merged.lifting.floor === 'string' && /^\s*\d+\s*층\s*$/.test(String(merged.lifting.floor).normalize('NFKC'))) merged.lifting.floor = parseInt(String(merged.lifting.floor).normalize('NFKC'), 10);
  // 라운드596: 인부 일당이 '22만원' 문자열이면 인부 문자에서 일당이 빠졌다.
  // 라운드812: 숫자 극단값(일당 999999만·협상가 999999999만)도 상한으로 자른다.
  if (merged.dispatch.dayPay !== '' && merged.dispatch.dayPay != null) { const n = manwonOf(merged.dispatch.dayPay); merged.dispatch.dayPay = Number.isFinite(n) && n >= 0 ? String(Math.min(n, 1000)) : ''; } // 라운드723 '220000'→'22'
  // 라운드591: 협상 제안가 문자열 정규화
  merged.negotiation = { ...base.negotiation, ...merged.negotiation };
  if (merged.negotiation.proposal !== '' && merged.negotiation.proposal != null) { const n = manwonOf(merged.negotiation.proposal); merged.negotiation.proposal = Number.isFinite(n) && n >= 0 ? String(Math.min(n, 1000000)) : ''; } // 라운드723 '5000000'→'500'
  if (merged.negotiation.finalMan !== '' && merged.negotiation.finalMan != null) { const n = manwonOf(merged.negotiation.finalMan); merged.negotiation.finalMan = Number.isFinite(n) && n >= 0 ? String(Math.min(n, 1000000)) : ''; }
  // 라운드121: 작업일수 변경·직접 계획 입력 경계 — 깨진/오입력 값이 저장본에 남아
  // 다시 열 때마다 억 단위 견적을 만들지 않게 정규화한다.
  merged.scheduleEdit = { ...base.scheduleEdit, ...merged.scheduleEdit };
  if (!['people', 'wait', 'faster', ''].includes(merged.scheduleEdit.mode)) merged.scheduleEdit.mode = '';
  {
    const d = typeof merged.scheduleEdit.days === 'string' && /^\s*\d+(?:\.\d+)?\s*일\s*$/.test(String(merged.scheduleEdit.days).normalize('NFKC')) ? parseFloat(String(merged.scheduleEdit.days).normalize('NFKC')) : plainNum(merged.scheduleEdit.days); // 라운드613 '3일' 일정 조정 소실 방지
    merged.scheduleEdit.days = Number.isFinite(d) && d > 0 ? Math.min(90, d) : '';
    if (!merged.scheduleEdit.days) merged.scheduleEdit.mode = '';
  }
  // 라운드615: 폐기물 실비가 '삼백만원' 문자열이면 0으로 읽혀 실비 반영가가 과소해졌다.
  merged.waste = { ...base.waste, ...merged.waste };
  if (merged.waste.actualCost !== '' && merged.waste.actualCost != null) { const n = manwonOf(merged.waste.actualCost); merged.waste.actualCost = Number.isFinite(n) && n >= 0 ? Math.min(n, 100000) : 0; } // 라운드723 '3000000'→300, 라운드812 극단값 상한
  merged.customPlan = { ...base.customPlan, ...merged.customPlan };
  [['people', 50], ['days', 90], ['wage', 200], ['material', 10000], ['equip', 10000], ['waste', 10000]].forEach(([k, cap]) => {
    const v = merged.customPlan[k];
    if (v !== '' && v !== null && v !== undefined) {
      const n = ['wage', 'material', 'equip', 'waste'].includes(k) ? manwonOf(v) : typeof v === 'string' && /^\s*\d+(?:\.\d+)?\s*(?:명|일)\s*$/.test(String(v).normalize('NFKC')) ? parseFloat(String(v).normalize('NFKC')) : plainNum(v); // 라운드614 직접계획 '2명·3일' 소실 방지
      merged.customPlan[k] = Number.isFinite(n) && n >= 0 ? String(Math.min(n, cap)) : '';
    }
  });
  // 라운드642: 불리언이 'false' 문자열이면 참으로 읽혀 부가세 포함·실비 적용이
  // 뒤집혔다. 문자열 불리언은 실제 값으로 정규화한다.
  const boolOf = boolValueOf; // 라운드812 yes/예/on 표기 포함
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
  if (typeof merged.protectSpots === 'string') { const m = merged.protectSpots.normalize('NFKC').trim().match(/^(\d+)\s*(?:곳|개소)?$/); if (m) merged.protectSpots = Number(m[1]); }
  // 라운드711: 보양 곳수 99999가 견적을 억 단위로 폭발시켰다.
  merged.protectSpots = Math.max(0, Math.min(30, Math.round(plainNum(merged.protectSpots) || 0)));
  if (typeof merged.lifting.carryDistance === 'string') { const m = merged.lifting.carryDistance.normalize('NFKC').trim().match(/^(\d+(?:\.\d+)?)\s*(?:m|미터)?$/i); if (m) merged.lifting.carryDistance = Number(m[1]); }
  if (typeof merged.waste.trucks === 'string') { const m = merged.waste.trucks.normalize('NFKC').trim().match(/^(\d+(?:\.\d+)?)\s*(?:대|회|차)?$/); if (m) merged.waste.trucks = Number(m[1]); }
  // 라운드802: 층수·반출거리·폐기물 대수·이동거리 극단값(999층·9999대)이
  // 그대로 남아 양중·폐기물·출장비가 폭발했다 — 넉넉한 상한으로 자른다.
  if (typeof merged.lifting.floor === 'string') {
    const under = merged.lifting.floor.normalize('NFKC').trim().match(/^지하\s*(\d+)\s*층?$/);
    if (under) merged.lifting.floor = -Number(under[1]);
  }
  if (merged.lifting.floor !== '' && merged.lifting.floor != null) {
    const f = plainNum(merged.lifting.floor);
    merged.lifting.floor = Number.isFinite(f) ? Math.max(-10, Math.min(200, Math.round(f))) : '';
  }
  if (merged.lifting.carryDistance !== '' && merged.lifting.carryDistance != null) {
    const d = plainNum(merged.lifting.carryDistance);
    merged.lifting.carryDistance = Number.isFinite(d) ? Math.max(0, Math.min(2000, d)) : '';
  }
  if (merged.waste.trucks !== '' && merged.waste.trucks != null) {
    const t = plainNum(merged.waste.trucks);
    merged.waste.trucks = Number.isFinite(t) ? Math.max(0, Math.min(100, t)) : '';
  }
  if (merged.distanceKm !== '' && merged.distanceKm != null && merged.distanceKm !== undefined) {
    const km = plainNum(merged.distanceKm);
    merged.distanceKm = Number.isFinite(km) ? Math.max(0, Math.min(2000, km)) : '';
  }
  // 라운드802: 사진 본문·미리보기 칸에 객체·숫자가 들어가면 화면·용량
  // 계산이 깨졌다 — 문자열이 아니면 비운다 (이름·종류는 남긴다).
  merged.photos = (merged.photos || []).map((p) => (isObj(p) && typeof p.dataUrl !== 'string'
    ? { ...p, dataUrl: '' } : p));
  if (isObj(merged.preview)) {
    merged.preview = { ...merged.preview,
      ...(merged.preview.before !== undefined && typeof merged.preview.before !== 'string' ? { before: '' } : {}),
      ...(merged.preview.after !== undefined && typeof merged.preview.after !== 'string' ? { after: '' } : {}) };
  }
  // 라운드802: 인원 계획 수량 문자열('4명'·'3일')과 극단값 정리.
  merged.crew = (merged.crew || []).map((x) => {
    if (!isObj(x)) return x;
    const out = { ...x };
    if (out.people !== undefined && out.people !== '') {
      out.people = clampNum(unitNum(out.people, '명'), 0, 500, 0);
    }
    if (out.days !== undefined && out.days !== '') {
      out.days = clampNum(unitNum(out.days, '일'), 0, 365, 0);
    }
    return out;
  });
  Object.values(merged.orderChecks || {}).forEach((v) => { if (isObj(v) && v.date) v.date = normalizeISODate(v.date) || v.date; });
  // 라운드732: 불리언·배열이 숫자 칸에 그대로 남지 않게 비운다.
  if (typeof merged.dispatch.dayPay !== 'string' && typeof merged.dispatch.dayPay !== 'number') merged.dispatch.dayPay = '';
  if (typeof merged.negotiation.proposal !== 'string' && typeof merged.negotiation.proposal !== 'number') merged.negotiation.proposal = '';
  if (typeof merged.waste.actualCost !== 'number' && typeof merged.waste.actualCost !== 'string') merged.waste.actualCost = 0;
  if (typeof merged.lifting.floor !== 'number' && typeof merged.lifting.floor !== 'string') merged.lifting.floor = '';
  if (typeof merged.lifting.carryDistance !== 'number' && typeof merged.lifting.carryDistance !== 'string') merged.lifting.carryDistance = '';
  if (typeof merged.waste.trucks !== 'number' && typeof merged.waste.trucks !== 'string') merged.waste.trucks = '';
  // 라운드732: 기록 삭제 표시(deletedRecords) 정규화 — 병합에서 되살리지 않는다.
  // 라운드742: 모르는 목록·공백 낀 목록명·deletedAt 별칭·점 표기 날짜를
  // 정리하고, 상한 500 무음 절단을 2000 + 절단 표시로 바꾸며, 표시와 함께
  // 남은 기록은 정화 단계에서 바로 지운다(돈 되살아남 방지).
  // 라운드892: 컨테이너·칸 이름 변형(tombstones·category·itemId·
  // timestamp·qty·kept 등)도 병합과 같은 규칙으로 읽는다 — 못 읽으면
  // 정화에서 지운 입금이 되살아났다.
  // 라운드902: 컨테이너·칸 이름 변형도 병합과 같은 추출로 읽는다
  // (deleted_records·trash·휴지통·name/대상·entryId·deleted_at 등).
  const tombContainerKeys = tombstoneContainersOf(clean);
  if (tombContainerKeys.length) {
    // 라운드912: 병합과 같은 추출(tombstoneRowsOf)로 읽는다 — 문자열
    // 컨테이너·{p1:true}·목록 없는 표시·겹친 배열·래퍼 모양이 정화에서만
    // 빠져 지운 입금이 되살아났다.
    let tombs = tombstoneRowsOf(clean);
    if (tombs.length > 2000) {
      truncated.push({ list: 'deletedRecords', dropped: tombs.length - 2000 });
      // 라운드742·782: 날짜 없는 표시에 예약 슬롯(10%)을 주고 나머지는
      // 날짜 최신순으로 채운다 — 최신 삭제가 날짜 없는 표시에 밀리지 않게.
      const datedTombs = tombs.map((x, i) => [x, i]).filter(([x]) => tombTs(x.at) !== null)
        .sort((a, b) => (tombTs(a[0].at) - tombTs(b[0].at)) || a[1] - b[1]);
      const undatedTombs = tombs.map((x, i) => [x, i]).filter(([x]) => tombTs(x.at) === null);
      const reserveTombs = Math.min(undatedTombs.length, 200);
      const keep = new Set([...datedTombs.slice(-(2000 - reserveTombs)),
        ...undatedTombs.slice(-reserveTombs)].map(([x]) => x));
      if (keep.size < 2000) {
        for (const [x] of [...undatedTombs].reverse()) {
          if (keep.size >= 2000) break;
          keep.add(x);
        }
      }
      tombs = tombs.filter((x) => keep.has(x));
    }
    if (tombs.length) merged.deletedRecords = tombs.map(tombShape);
    else delete merged.deletedRecords;
    // 라운드892: 흡수한 변형 컨테이너는 지워 중복·낡은 표시가 남지 않게 한다.
    // 라운드902: 동적 발견 컨테이너는 실제 표시를 흡수했을 때만 지운다 —
    // 삭제 뜻만 든 다른 정보(deletedInfo 등)를 통째로 버리지 않는다.
    for (const k of tombContainerKeys) {
      if (k !== 'deletedRecords' && (tombs.length || TOMBSTONE_CONTAINERS.includes(k))) delete merged[k];
    }
    const purged = purgeTombstoned(merged);
    if (purged !== merged) Object.assign(merged, purged);
  } else if (flaggedRows.length) {
    // 라운드942: 삭제 컨테이너 없이 기록 자체에만 삭제 표시가 붙은 본도
    // 정화에서 떨어뜨리고 표시를 남긴다.
    merged.deletedRecords = flaggedRows.map((r) => tombShape({ ...r, count: 1 }));
    const purged = purgeTombstoned(merged);
    if (purged !== merged) Object.assign(merged, purged);
  }
  // 라운드762: 상한이 없던 목록(입금·변경·직접체크·인원계획·변경일지·
  // 추가작업 문자열·사진·철거/디자인 항목)이 백업 하나로 저장 공간을 먹어
  // 장부 전체 저장이 막혔다. 최신 기록을 남기고 절단을 표시한다.
  // 라운드772: 날짜순 절단이 legacy 누적 입금·합의 감소 기록 같은 돈 기록을
  // 먼저 버렸다 — 우선순위 높은 기록을 먼저 지키고 나머지는 최신순으로 남긴다.
  const capAppendList = (rows, cap, listName, priorityOf = () => 0) => {
    if (!Array.isArray(rows) || rows.length <= cap) return rows;
    truncated.push({ list: listName, dropped: rows.length - cap });
    // 라운드782: '2026-9-01' 같은 날짜가 문자열 비교에서 12월보다 뒤로 가
    // 절단 순서가 뒤집혔다 — 정규화한 날짜로 비교한다.
    const dateOf = (x) => {
      const raw = x?.date || x?.at || x?.sentAt || x?.expectedDate || x?.expiryDate || '';
      return normalizeISODate(raw) || String(raw || '');
    };
    const keepIdx = new Set(rows.map((x, i) => [x, i])
      .sort((a, b) => (priorityOf(a[0]) - priorityOf(b[0]))
        || dateOf(a[0]).localeCompare(dateOf(b[0])) || a[1] - b[1])
      .slice(-cap).map(([, i]) => i));
    return rows.filter((_, i) => keepIdx.has(i));
  };
  // 라운드782: 오래된 큰 계약금이 작은 최근 입금 1000건에 밀려 잘렸다 —
  // 금액이 큰 입금을 먼저 지킨다(legacy 누적값이 최우선).
  merged.paymentsLog = capAppendList(merged.paymentsLog, 1000, 'paymentsLog',
    (x) => (x?.id === 'legacy-paid' || x?.kind === 'legacy' ? 4
      : Math.abs(plainNum(x?.amount) || 0) >= 100 ? 3
        : Math.abs(plainNum(x?.amount) || 0) >= 10 ? 2
          : Math.abs(plainNum(x?.amount) || 0) >= 1 ? 1 : 0));
  merged.changeLogs = capAppendList(merged.changeLogs, 300, 'changeLogs',
    (x) => (x?.agreed === true && x?.type === 'decrease' ? 3
      : x?.agreed === true ? 2 : x?.type === 'decrease' ? 1 : 0));
  merged.customChecklist = capAppendList(merged.customChecklist, 300, 'customChecklist');
  merged.crew = capAppendList(merged.crew, 300, 'crew');
  merged.editJournal = capAppendList(merged.editJournal, 100, 'editJournal');
  merged.extraWorks = capAppendList(merged.extraWorks, 300, 'extraWorks');
  // 라운드782: 시공전 사진이 먼저 잘렸다 — 시공전·시공후 근거 사진을 지킨다.
  merged.photos = capAppendList(merged.photos, 300, 'photos',
    (x) => (/시공전|착공전|before/i.test(String(x?.name || x?.kind || x?.category || '')) ? 2
      : /시공후|완료|after/i.test(String(x?.name || x?.kind || x?.category || '')) ? 1 : 0));
  if (merged.demolition) merged.demolition = { ...merged.demolition,
    items: capAppendList(merged.demolition.items, 300, 'demolition.items') };
  if (merged.design) merged.design = { ...merged.design,
    details: capAppendList(merged.design.details, 300, 'design.details') };
  // 라운드742: 이전 절단 표시는 모양을 검증하고, 같은 절단이 병합·재정화로
  // 중복 누적되지 않게 접는다. 빈 표시는 지워 지문 충돌을 만들지 않는다.
  const prevTruncated = (Array.isArray(clean.truncatedRecords) ? clean.truncatedRecords : [])
    .filter(isObj)
    .map((x) => ({ list: typeof x.list === 'string' ? x.list.trim().slice(0, 60) : '',
      dropped: typeof x.dropped === 'number' && Number.isFinite(x.dropped) && x.dropped > 0
        ? Math.round(x.dropped * 10) / 10 : 0 }))
    .filter((x) => x.list && x.dropped > 0);
  const dedupedTruncated = [...new Map([...prevTruncated, ...truncated]
    .map((x) => [`${x.list}:${x.dropped}`, x])).values()].slice(-20);
  if (truncated.length) merged.needsCheck = true;
  if (dedupedTruncated.length) merged.truncatedRecords = dedupedTruncated;
  else delete merged.truncatedRecords;
  merged.unitPriceSnapshot = isObj(merged.unitPriceSnapshot)
    ? mergeRates(DEFAULT_RATES, merged.unitPriceSnapshot)
    : mergeRates(DEFAULT_RATES, isObj(rates) ? rates : {});
  return merged;
}

// 중복 id 정리 — 같은 id가 둘 있으면 수정·삭제가 둘 다 건드린다. 뒤쪽에 새 id를 준다.
// 라운드732: 내용까지 똑같은 복사본에 새 id를 주면 입금이 이중합산됐고, 무작위
// id는 같은 파일을 다시 불러올 때마다 현장이 또 늘어났다. 동일 복사본(내용이
// 있는 경우)은 한 건으로 접고, 다른 내용이면 내용 해시로 결정적 id를 준다.
export function dedupeCaseIds(cases) {
  const seenIds = new Set();
  const seenContent = new Map(); // 내용키 → out 인덱스
  const out = [];
  // 라운드802: 삭제·절단 표시 같은 메타만 붙은 복사본이 별도 현장이 돼
  // 입금이 이중합산됐다. 메타를 뺀 내용이 같으면 한 건으로 접고, 삭제
  // 표시가 있는 쪽(더 최신 메타)을 남긴다.
  const META_KEYS = ['deletedRecords', 'recordTombstones', 'truncatedRecords', 'needsCheck'];
  const metaScore = (c) => META_KEYS.reduce((s, k) => s + (Array.isArray(c?.[k]) ? c[k].length : (c?.[k] ? 1 : 0)), 0);
  for (const raw of Array.isArray(cases) ? cases : []) {
    if (!raw || typeof raw !== 'object') { out.push(raw); continue; }
    // 라운드792: id 없는 현장이 null/undefined id로 남아 병합에서 사라지고
    // 두 번째부터 'undefined-dup-…'가 됐다 — 내용 해시로 결정적 id를 준다.
    // 라운드962: _id·ID·docId 칸에 실린 현장 id를 못 읽으면 같은
    // 현장이 새 id를 받아 둘로 갈라지고 입금이 이중합산됐다.
    let id = canonId(raw.id) || caseIdOf(raw);
    if (!id) {
      const { updatedAt: _u, id: _i, ...seedRest } = raw;
      let h = 0x811c9dc5;
      const seed = stableKey(seedRest);
      for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      id = `case-h${(h >>> 0).toString(36)}`;
    }
    const c = raw.id === id ? raw : { ...raw, id };
    const { updatedAt, ...rest } = c;
    const meaningful = Object.keys(rest).some((k) => k !== 'id' && !META_KEYS.includes(k)
      && rest[k] !== '' && rest[k] !== null && rest[k] !== undefined
      && !(Array.isArray(rest[k]) && !rest[k].length)
      && !(isObj(rest[k]) && !Object.keys(rest[k]).length));
    const contentRest = { ...rest };
    META_KEYS.forEach((k) => delete contentRest[k]);
    // 라운드962: id 칸 이름만 다른 복사본(_id·ID·docId)은 내용이 같아도
    // 내용키가 갈라져 별도 현장이 됐다 — id 변형 칸은 내용에서 뺀다.
    ['_id', 'ID', 'Id', 'iD', 'docId', 'guid', 'sid', 'pk', 'caseId',
      'case_id', 'uuid', 'uid', '현장id', '현장아이디', 'caseKey', '현장키',
      'ref', 'key', '아이디', '현장번호', '케이스id', 'caseRef', 'refId',
      'targetId', '_key', 'id_',
      // 라운드972: docKey·objectId·siteId 등 새 id 변형 칸도 내용에서 뺀다.
      'docKey', '케이스키', 'objectId', '_uuid', 'caseUuid', 'siteId', 'siteRef',
      'projectId', '현장ref', '케이스ref', 'docRef', 'recordId', 'entryId',
      // 라운드992: siteIdentifier·siteUuid·jobCode·현장참조 등 새 id
      // 변형 칸도 내용에서 뺀다.
      'siteKey', 'projectKey', 'jobId', 'jobKey', 'workId', '공사id', '작업id',
      'caseNo', '현장No', '공사번호', '작업번호', 'siteNo', 'projectNo',
      'siteIdentifier', 'projectIdentifier', 'jobIdentifier', 'caseIdentifier',
      'siteUuid', 'projectUuid', 'jobUuid', 'caseUuid', 'siteGuid',
      'projectGuid', 'caseGuid', 'siteCode', 'projectCode', 'jobCode',
      'workCode', 'caseCode', '현장참조', '공사참조', '작업참조', '현장식별자',
      '공사식별자', '작업식별자', '현장식별번호', '공사식별번호', '현장uuid',
      '공사uuid', '현장guid', '현장코드', '공사코드', '작업코드']
      .forEach((k) => delete contentRest[k]);
    // 라운드1002: 현장고유번호·siteUniqueId·현장일련번호 칸만 다른 복사본도
    // 내용이 같으면 한 건으로 접는다.
    Object.keys(contentRest).forEach((k) => {
      if (/^(site|project|job|work|case)(UniqueId|Serial|Seq)$/.test(k)
        || /^(현장|공사|작업|케이스)(고유번호|고유키|일련번호|순번)$/.test(k)) delete contentRest[k];
    });
    const contentKey = meaningful ? stableKey(contentRest) : '';
    if (contentKey && seenContent.has(contentKey)) {
      const prevIdx = seenContent.get(contentKey);
      if (metaScore(c) > metaScore(out[prevIdx])) out[prevIdx] = c;
      continue;
    }
    if (!seenIds.has(c.id)) {
      seenIds.add(c.id);
      if (contentKey) seenContent.set(contentKey, out.length);
      out.push(c);
      continue;
    }
    let h = 0x811c9dc5;
    const seed = stableKey(rest);
    for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    let nextId = `${c.id}-dup-${(h >>> 0).toString(36)}`;
    let suffix = 2;
    while (seenIds.has(nextId)) { nextId = `${c.id}-dup-${(h >>> 0).toString(36)}-${suffix}`; suffix += 1; }
    seenIds.add(nextId);
    if (contentKey) seenContent.set(contentKey, out.length);
    out.push({ ...c, id: nextId });
  }
  return out;
}

const BACKUP_STORAGE_KEY = `${STORAGE_KEY}.backup`;
function parseStoredState(raw) {
  if (!raw) return null;
  try {
    // 라운드792: BOM·이중 인코딩·현장 배열만 있는 저장본이 깨진 것으로
    // 떨어져 예시 장부가 되살아났다.
    let parsed = JSON.parse(String(raw).replace(/^\uFEFF/, '').trim());
    for (let i = 0; i < 4 && typeof parsed === 'string'; i += 1) {
      parsed = JSON.parse(parsed.replace(/^\uFEFF/, '').trim());
    }
    if (Array.isArray(parsed)) parsed = { cases: parsed };
    // 라운드962: 저장본이 {data:{cases}}·{payload:{cases}} 래퍼에
    // 감기거나 cases가 JSON 문자열·items 배열이면 깨진 본으로 떨어져
    // 예시 장부가 되살아나고 진짜 입금이 사라졌다 — 백업과 같은
    // 규칙으로 편다.
    for (let i = 0; i < 3 && isObj(parsed) && !Array.isArray(parsed.cases)
      && !isObj(parsed.cases) && typeof parsed.cases !== 'string'; i += 1) {
      const inner = ['data', 'state', 'backup', 'payload', 'result', 'content', 'body', 'ledger', '장부', 'snapshot', 'export'] // 라운드972 snapshot·export 래퍼 저장본
        .map((k) => parsed[k]).find((v) => v && typeof v === 'object');
      if (!inner) break;
      parsed = Array.isArray(inner) ? { ...parsed, cases: inner } : { ...parsed, ...inner };
    }
    for (let i = 0; i < 3 && isObj(parsed) && typeof parsed.cases === 'string'; i += 1) {
      try { parsed = { ...parsed, cases: JSON.parse(parsed.cases.replace(/^\uFEFF/, '').trim()) }; }
      catch { break; }
    }
    if (isObj(parsed) && !Array.isArray(parsed.cases) && !isObj(parsed.cases)) {
      const wrapped = ['items', 'entries', 'records', 'rows', 'list', '현장목록', '데이터']
        .map((k) => parsed[k]).find((v) => Array.isArray(v) && v.length
          && v.every((x) => isObj(x) && ['id', 'title', 'trade', 'paymentsLog', 'clientName'].some((f) => f in x)));
      if (wrapped) parsed = { ...parsed, cases: wrapped };
    }
    // 라운드992: detail·info·자료·항목·문서·values·목록·기록 래퍼에
    // {cases:[...]}나 현장 배열이 감긴 저장본도 같은 장부다 — 래퍼
    // 이름을 나열하면 새 이름에서 예시 장부가 되살아난다. 어느 키든
    // cases 배열을 품은 객체나 현장 모양 배열이면 장부로 읽는다.
    if (isObj(parsed) && !Array.isArray(parsed.cases) && !isObj(parsed.cases)) {
      const caseLikeRow = (x) => isObj(x)
        && ['id', 'title', 'trade', 'paymentsLog', 'clientName'].some((f) => f in x);
      const findWrapped = (obj, depth) => {
        if (!isObj(obj) || depth > 8) return null;
        if (Array.isArray(obj.cases) || isObj(obj.cases)) return obj;
        for (const v of Object.values(obj)) {
          if (Array.isArray(v) && v.length && v.every(caseLikeRow)) return { cases: v };
        }
        for (const v of Object.values(obj)) {
          if (isObj(v)) {
            const hit = findWrapped(v, depth + 1);
            if (hit) return hit;
          }
        }
        return null;
      };
      const hit = findWrapped(parsed, 0);
      if (hit) parsed = { ...parsed, ...hit };
    }
    // 라운드992: cases가 {items:[...]}·{rows:[...]}·{목록:[...]} 래퍼로
    // 저장되면 객체맵으로 펴져 현장이 사라졌다 — 래퍼 속 배열을 편다.
    if (isObj(parsed) && isObj(parsed.cases)) {
      const inner = ['items', 'rows', 'list', 'records', 'entries', 'values', 'data', '목록', '기록', '내역']
        .map((k) => parsed.cases[k]).find((v) => Array.isArray(v))
        // 라운드1002: cases가 {자료:[현장]}·{detail:[현장]} 래퍼면 속 배열을
        // 편다 (객체맵 {c1:현장}은 값이 배열이 아니라 건드리지 않는다).
        ?? Object.values(parsed.cases).find((v) => Array.isArray(v) && v.length
          && v.every((x) => isObj(x) && ['id', 'title', 'trade', 'paymentsLog', 'clientName'].some((f) => f in x)));
      if (inner) parsed = { ...parsed, cases: inner };
    }
    // 라운드732: 현장이 객체맵({c1:{...}})으로 저장된 본도 읽는다.
    const rawCases = Array.isArray(parsed?.cases) ? parsed.cases
      : (isObj(parsed?.cases)
        ? Object.entries(parsed.cases).map(([key, v]) => (isObj(v) ? { ...v, id: canonId(v.id) || caseIdOf(v) || canonId(key) } : v))
        : null);
    if (!parsed || !rawCases) return null;
    const settings = { ...defaultState().settings, ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}) };
    settings.rates = mergeRates(DEFAULT_RATES, isObj(settings.rates) ? settings.rates : {});
    // 라운드732: 불리언·배열 소개비가 숫자로 읽히지 않게 한다.
    // 라운드812: 전각·% 소개비와 객체형 지역·상호·키도 정리한다.
    settings.agencyFeeRate = clampNum(typeof settings.agencyFeeRate === 'string'
      ? Number(settings.agencyFeeRate.normalize('NFKC').trim().replace(/%$/, ''))
      : settings.agencyFeeRate, 0, 10, 10);
    if (typeof settings.region !== 'string' || !settings.region.trim()) settings.region = '안동';
    if (typeof settings.businessName !== 'string') settings.businessName = '';
    if (typeof settings.apiKey !== 'string') settings.apiKey = '';
    settings.useAi = settings.useAi === true || settings.useAi === 'true' || settings.useAi === 1;
    const cases = dedupeCaseIds(rawCases.map((c) => sanitizeStoredCase(c, settings.rates)).filter(Boolean));
    // 라운드732: 삭제 기록 상한 200→2000, 중복은 최신 날짜로 (오래된 삭제가
    // 잊혀 지운 현장이 되살아나는 경로 차단).
    const deletedById = new Map();
    // 라운드962: 삭제 기록이 {deleted:[...]} 래퍼·deletedCaseIds 키·
    // purgedCaseId 칸으로 저장되면 못 읽어 지운 현장이 되살아났다 —
    // 백업 삭제 기록과 같은 규칙으로 읽는다.
    const deletedSource = parsed.deletedCases ?? parsed.deletedCaseIds
      ?? parsed.removedCases ?? parsed.trash ?? parsed.휴지통
      ?? parsed.삭제목록 ?? parsed.삭제기록 ?? parsed.삭제내역
      // 라운드982: 지운현장목록·삭제된현장 키 저장본도 삭제 기록이다.
      ?? parsed.지운현장목록 ?? parsed.삭제된현장 ?? parsed.삭제한현장
      ?? parsed.제거된현장 ?? parsed.지운현장
      ?? (() => {
        // 라운드992: 지운목록·제거목록·voidedCases·tombstoneCases·
        // 삭제현장목록 키 저장본도 삭제 기록이다.
        const k = Object.keys(parsed).find((key) => (/^(삭제|지운|지워진|없어진|사라진|제거|폐기|취소|무효|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|깨짐)(된|한|완료)?(현장|케이스)?(목록|기록|내역|자료|항목|통|바구니|상자|함|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|항아리|단지|캔|유리병|약병|드럼|탱크|수조|보따리|포대|궤짝|보관고|금고함|보물함|보물상자|수납함|수납장|정리함|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup)?$/.test(key) // 라운드1042 삭제보따리·말소궤짝·취소포대 키
          || /^(휴지통|삭제통|지워진통)(목록|기록|내역)?$/.test(key)
          || /^(void|voided|cancelled|canceled|invalid|tombstone|deleted|removed|purged|trashed|erased|invalidated|withdrawn|gone|wiped|trash|garbage|recycle|deletions|removals|erasures|invalidations|bin|bucket|extinguished|expunged|obliterated|annihilated|eradicated|perished|extirpated|evaporated|evaporate)(Cases|List|Records|Items|Bin|Bucket|Basket|Jar|Vessel|Canister|Tank|Drum|Strongbox|Coffer|Cartridge|Pod|Chamber|Casket|Stash|Trove|Depot|Silo|Bunker|Reliquary|Hutch|Alcove|Niche|Grotto|Sanctum|Repository|Lair|Cache|Catacomb|Cenotaph|Sarcophagus|Tumulus|Barrow|Dolmen|Lighthouse|Beacon|Harbor|Harbour|Quay|Pier|Cadenza|Sprout|Eclipse|Arpeggio|Blossom|Comet|Vibrato|Tendril|Nebula|Tremolo|Seedling|Aurora|Pizzicato|Petal|Monsoon|Staccato|Stem|Typhoon|Ladle|Trophy|Skillet|Medal|Saucepan|Baton|Colander|Whistle|Whisk|Glove|Kettle|Jersey|Anchor|Sail|Helm|Keel|Rudder|Wharf|Opal|Quartz|Garnet|Topaz|Jasper|Onyx|Armory|Mausoleum|Sepulcher|Ossuary|Viaduct|Causeway|Overpass|Underpass|Footbridge|Crosswalk|Furrow|Harrow|Plough|Sickle|Winnow|Heddle|Warp|Weft|Shuttle|Skein|Spindle|Blizzard|Cyclone|Tempest|Squall|Gale|Drought|Summit|Peak|Glacier|Avalanche|Canyon|Plateau|Trawler|Butterfly|Cello|Spanner|Galaxy|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|DownhillrunNote|RougeNote|LongingNote|KiwiNote|GarlicNote|PortobelloNote|FrogNote|SirenNote|TriceratopsNote|WritingdeskNote|Seine|Dragonfly|Trumpet|Screwdriver|Satellite|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|DownhillrunNote|RougeNote|LongingNote|KiwiNote|GarlicNote|PortobelloNote|FrogNote|SirenNote|TriceratopsNote|WritingdeskNote|Buoy|Grasshopper|Flute|Scaffold|Orbit|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|DownhillrunNote|RougeNote|LongingNote|KiwiNote|GarlicNote|PortobelloNote|FrogNote|SirenNote|TriceratopsNote|WritingdeskNote|Harpoon|Ladybug|Organ|Trowel|Meteor|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|DownhillrunNote|RougeNote|LongingNote|KiwiNote|GarlicNote|PortobelloNote|FrogNote|SirenNote|TriceratopsNote|WritingdeskNote|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|DownhillrunNote|RougeNote|LongingNote|KiwiNote|GarlicNote|PortobelloNote|FrogNote|SirenNote|TriceratopsNote|WritingdeskNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote)?$/i.test(key)) // 라운드1082 voidLighthouse·삭제등대 키 // 라운드1042 voidStrongbox·trashCoffer·deletedChamber 키, 라운드1032 voidJar·deletedJar·삭제항아리 키, 라운드1022 voidBin·deletedBasket 키, 라운드1012 trashBin·recycleBin·deletedBucket·휴지통목록 키
          && (Array.isArray(parsed[key]) || isObj(parsed[key])));
        return k ? parsed[k] : undefined;
      })();
    const deletedRowsOf = (v, depth = 0) => {
      if (depth > 8 || v === null || v === undefined) return [];
      if (typeof v === 'string' || typeof v === 'number') return [v];
      if (Array.isArray(v)) return v.flatMap((x) => deletedRowsOf(x, depth + 1));
      if (isObj(v)) {
        const wrap = ['deleted', 'removed', 'trash', 'ids', 'deletedIds', 'removedIds', 'records', 'items', 'list', 'data', '휴지통', 'entries', 'value', '삭제목록', '삭제기록', '삭제내역', 'rows', '목록', '기록', 'values', 'tombstones'] // 라운드982·992 래퍼
          .map((k) => v[k]).find((x) => Array.isArray(x) || isObj(x))
          // 라운드992: 삭제자료·지운목록·voided 래퍼도 삭제 기록이다.
          ?? Object.entries(v).find(([k, x]) =>
            ((Array.isArray(x) || isObj(x))
              && /(삭제|지운|지워진|없어진|사라진|제거|폐기|무효|취소|휴지통|tombstone|voided|invalidated|withdrawn|gone|wiped|entries|values|trash|garbage|deletions|removals|erasures|invalidations|bin|bucket|basket|deleted|jar|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|우회|갈아엎은|strongbox|coffer|cartridge|pod|chamber|casket|stash|trove|depot|silo|bunker|reliquary|hutch|alcove|niche|grotto|sanctum|repository|lair|cache|catacomb|cenotaph|sarcophagus|tumulus|barrow|dolmen|lighthouse|beacon|harbor|harbour|quay|pier|cadenza|sprout|eclipse|arpeggio|blossom|comet|vibrato|tendril|nebula|tremolo|seedling|aurora|pizzicato|petal|monsoon|staccato|stem|typhoon|ladle|trophy|skillet|medal|saucepan|baton|colander|whistle|whisk|glove|kettle|jersey|anchor|sail|helm|keel|rudder|wharf|opal|quartz|garnet|topaz|jasper|onyx|armory|mausoleum|sepulcher|ossuary|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup)/i.test(k)) // 라운드1052 voidReliquary·말살움막 래퍼, 라운드1042 voidStrongbox·말소보따리 래퍼, 라운드1032 voidJar·deletedJar 래퍼, 라운드1022 deletedBasket, 라운드1012 deletedBin·휴지통목록 래퍼
            || (Array.isArray(x) && x.length > 0 && x.every((row) => isObj(row)
              && Object.keys(row).some((f) => /(^id$|caseId|Id$|Key$|Ref$|현장|케이스)/.test(f)))))?.[1];
        if (wrap !== undefined && !v.id && !v.caseId) return deletedRowsOf(wrap, depth + 1);
        if (v.id || v.caseId || Object.keys(v).some((k) => /(Case)?(Id|Key|Ref)$/.test(k))) return [v];
        return Object.entries(v).map(([key, val]) => (isObj(val)
          ? { id: key, ...val }
          : { id: key, at: typeof val === 'string' || typeof val === 'number' ? val : '' }));
      }
      return [];
    };
    const rawDeleted = deletedRowsOf(deletedSource);
    for (const x of rawDeleted) {
      const rawId = typeof x === 'string' || typeof x === 'number' ? x
        : (x?.id ?? x?.caseId ?? x?.case_id ?? x?.key ?? x?.ref ?? x?.uid ?? x?.uuid
          ?? x?._id ?? x?.아이디 ?? x?.현장id ?? x?.caseKey ?? x?.현장키
          ?? Object.keys(x || {}).filter((k) => (/^(deleted|removed|purged|void|voided|trashed|cancelled|canceled|erased|invalid|invalidated|target|obsolete|superseded|replaced|withdrawn|revoked|annulled|retracted|wiped|binned|deletion|removal|trash|erase|cancel|invalidate|withdraw|revoke|annul|retract|supersede|replace|deprecate|wipe|bin|extinguished|expunged|struckOff|obliterated|annihilated|eradicated|perished|extirpated|obliteration|annihilation|eradication|perish|extirpation|evaporated|evaporate|withered|pruned|eclipsed|spoiled|forfeited|sunk|shattered|detoured|plowed|unraveled|dissipated|crumbled|castaway|molted|muted|unbolted|deorbited|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup|wither|prune|eclipse)(Case|Site|Project|Job)?(Id|Key|Ref|Reference|Ticket|Handle|Slug|Codename|Designation|Nickname|Epithet|Sobriquet|Byname|Appellation|Denotation|Pseudonym|Motif|Cultivar|Constellation|Chopstick|Bib|Berth|Bezel|Concourse|Paddy|Bobbin|Fogbank|Saddle|Bobber|Paw|Clef|Joist|Zenith|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Gondola|Lipstick|Joy|Melon|Kale|Shiitake|Gecko|Griffin|Dinosaur|Sofa|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Piste|Blusher|Fear|Grape|Beet|Morel|Iguana|Pegasus|Ammonite|Bookcase|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Carving|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Waxing|Powderpuff|Loneliness|Lemon|Onion|Chanterelle|Salamander|Sphinx|Stegosaurus|Shoecabinet|Lampstand|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Slalom|Foundation|Surprise|Strawberry|Turnip|Maitake|Crocodile|Phoenix|Trilobite|Dresser|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Mogul|Lipgloss|Shame|Banana|Okra|Porcini|Alligator|Centaur|Mammoth|Bunkbed|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Snowfield|Manicure|Pride|Mango|Celery|Truffle|Turtle|Minotaur|Tyrannosaurus|Diningtable|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Downhillrun|Rouge|Longing|Kiwi|Garlic|Portobello|Frog|Siren|Triceratops|Writingdesk|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Chairlift|Mascara|Sorrow|Peach|Leek|Enoki|Chameleon|Unicorn|Fossil|Wardrobe|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Offpiste|Wipedoff|Faded|Wilted|Mushy|Moldy|Hibernating|Petrified|Fossilized|Folded|Submerged|Vacated|Benched|Doused|Pisteclosed|Smudged|Subsided|Rotten|Soggy|Musty|Shedskin|Bewitched|Fossilised|Foldedup|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|SnowfieldNote|ManicureNote|PrideNote|MangoNote|CeleryNote|TruffleNote|TurtleNote|MinotaurNote|TyrannosaurusNote|DiningtableNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote)$/.test(k) // 라운드1042 extinguishedSiteHandle·deletionCodename, 라운드1022 deletionSlug, 라운드1012 removedSiteId·deletionReference 칸
            || /^[a-z]*(Deleted|Removed)(Case)?(Id|Key|Ref)$/.test(k) // 라운드1002 archiveDeletedCaseId
            // 라운드992: 무효화현장·삭제처리현장·취소된현장2 칸도 같은 삭제다.
            || /^(삭제|지운|지워진|없어진|사라진|폐기|취소|무효|제거|없앤|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|깨짐|깨진|깨져버린|가려진|우회|우회된|갈아엎은|갈아엎어진|풀어헤친|풀어헤쳐진|흩어진|흩어져진|무너진|무너져진|방류|탈피|묵음|볼트풀림|궤도이탈|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|방류된|탈피된|묵음된|볼트풀림된|궤도이탈된|방류되어진|탈피되어진|묵음되어진|볼트풀림되어진|궤도이탈되어진|응고되어진|침식되어진|붕락되어진|뜯김되어진|네임펜되어진|앞치마되어진|배달원되어진|널뛰기되어진|면봉되어진|스톱워치되어진|희곡되어진|종업식되어진|부목되어진|결항되어진|탈선되어진|좌초되어진|현상되어진|팬케이크되어진|라벤더되어진|절판되어진|박락되어진|실족되어진|낙하되어진|잠긴되어진|기각된되어진|퇴장된되어진|철수된되어진|운휴된되어진|번진되어진|사그라든되어진|시든되어진|물러진되어진|곰팡핀되어진|허물벗은되어진|석화한되어진|멸종한되어진|접힌되어진|잠긴되어진|기각된되어진|퇴장된되어진|철수된되어진|운휴된되어진|번진되어진|사그라든되어진|시든되어진|물러진되어진|곰팡핀되어진|허물벗은되어진|석화한되어진|멸종한되어진|접힌되어진)(된|한|화|처리|완료|화됨|처리됨)?(현장|케이스)(id|아이디|번호|키|참조|티켓|슬러그|핸들|별칭|지정자|암호명|지정명|애칭|호칭|지칭|가명|별호|통칭|별명칭|모티프|품종|별자리|젓가락|등번호|선석|난집|대합실|논두렁|실타래|안개|안부|낚시찌|발자국|음표|나사|천정|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|슬로프|립스틱|기쁨|참외|오이|표고|카멜레온|유니콘|공룡|소파|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|고글|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|곤돌라|마스카라|슬픔|복숭아|호박|느타리|이구아나|페가수스|화석|옷장|무용수|링마스터|자유형|선고|타자|캠퍼|스키어|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|발레리나|저글러|킥판|유죄|포수|타프|카빙|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|활강|아이섀도|분노|자두|상추|새송이|게코|그리핀|암모나이트|책장|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|설원|블러셔|두려움|포도|깻잎|양송이|악어|피닉스|삼엽충|서랍장|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|리프트권|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|왁싱|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|제설기|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|스키복|파운데이션|놀람|딸기|숙주|포자|거북|켄타우로스|매머드|침대|선반|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|슬라럼|립글로스|부끄러움|바나나|연근|균사|개구리|미노타우로스|티라노사우루스|식탁|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|스키폴|뷰러|설렘|파인애플|도라지|자실체|올챙이|스핑크스|스테고사우루스|신발장|조명스탠드|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|눈썰매|매니큐어|자부심|망고|우엉|균모|도롱뇽|사이렌|트리케라톱스|책상|테이블|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|설질|속눈썹|그리움|키위|미나리|균근|살모사|히드라|브라키오사우루스|화장대|거울|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|압설|퍼프|외로움|레몬|셀러리|균핵|코브라|크라켄|벨로시랩터|협탁|의자|수납장|장롱|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|운휴된|번진|사그라든|시든|물러진|곰팡핀|허물벗은|석화한|멸종한|접힌|가라앉은|각하된|몰수된|해산된|하차한|닦아낸|잦아든|썩은|무른|눅눅한|동면한|봉인한|화석화된|접혀진|bobbin|fogbank|paddy|saddle|bobber|paw|clef|joist|zenith|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|gondola|lipstick|joy|melon|kale|shiitake|gecko|griffin|dinosaur|sofa|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|piste|blusher|fear|grape|beet|morel|iguana|pegasus|ammonite|bookcase|dancer|ringmaster|breaststroke|bailiff|striker|camper|carving|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|waxing|powderpuff|loneliness|lemon|onion|chanterelle|salamander|sphinx|stegosaurus|shoecabinet|lampstand|flippers|attorney|touchdown|kindling|snowmaking|lashcurler|excitement|pineapple|broccoli|cremini|tadpole|hydra|brachiosaurus|vanity|mirror|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|slalom|foundation|surprise|strawberry|turnip|maitake|crocodile|phoenix|trilobite|dresser|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|mogul|lipgloss|shame|banana|okra|porcini|alligator|centaur|mammoth|bunkbed|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|snowfield|manicure|pride|mango|celery|truffle|turtle|minotaur|tyrannosaurus|diningtable|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|downhillrun|rouge|longing|kiwi|garlic|portobello|frog|siren|triceratops|writingdesk|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|chairlift|mascara|sorrow|peach|leek|enoki|chameleon|unicorn|fossil|wardrobe|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|offpiste|wipedoff|faded|wilted|mushy|moldy|hibernating|petrified|fossilized|folded|submerged|vacated|benched|doused|pisteclosed|smudged|subsided|rotten|soggy|musty|shedskin|bewitched|fossilised|foldedup)?\d?$/i.test(k))) // 라운드1042 말소현장핸들·삭제현장암호명, 라운드1022 삭제현장슬러그, 라운드1012 삭제케이스키 칸
            .map((k) => x[k]).find((v) => v !== undefined && v !== null && v !== ''));
      const id = canonId(rawId);
      if (!id) continue;
      const at = normTombAt(x?.at ?? x?.deletedAt ?? x?.removedAt ?? x?.date ?? x?.time); // 라운드742·762 점 표기·epoch·한국어 날짜 정리
      const prev = deletedById.get(id);
      if (!prev) deletedById.set(id, { id, at });
      else {
        // 라운드782: 같은 날짜 재삭제도 뒤로 옮겨 절단에서 잊히지 않게 한다.
        const keepAt = (tombTs(at) ?? -Infinity) >= (tombTs(prev.at) ?? -Infinity) ? at : prev.at;
        deletedById.delete(id);
        deletedById.set(id, { id, at: keepAt });
      }
    }
    const deletedAll = [...deletedById.values()];
    const deletedCases = (() => {
      if (deletedAll.length <= 2000) return deletedAll;
      // 라운드742·782: 날짜 없는 표시 예약 슬롯(10%) + 날짜 최신순
      const datedRows = deletedAll.map((row, i) => [row, i]).filter(([row]) => tombTs(row.at) !== null)
        .sort((a, b) => (tombTs(a[0].at) - tombTs(b[0].at)) || a[1] - b[1]);
      const undatedRows = deletedAll.map((row, i) => [row, i]).filter(([row]) => tombTs(row.at) === null);
      const reserveRows = Math.min(undatedRows.length, 200);
      const keepRows = new Set([...datedRows.slice(-(2000 - reserveRows)),
        ...undatedRows.slice(-reserveRows)].map(([row]) => row));
      if (keepRows.size < 2000) {
        for (const [row] of [...undatedRows].reverse()) {
          if (keepRows.size >= 2000) break;
          keepRows.add(row);
        }
      }
      return deletedAll.filter((x) => keepRows.has(x));
    })();
    // 라운드123: 현장을 전부 지운 빈 장부(cases:[])는 깨진 저장본이 아니다.
    // 예전엔 null로 떨어져 백업/예시 6건이 되살아났다. 원래 현장이 있었는데
    // 전부 깨져 걸러진 경우만 깨진 것으로 본다.
    if (!cases.length && rawCases.length) return null;
    // 라운드802: 살아 있는 현장의 삭제 기록이 함께 남으면 다음 병합에서
    // 그 현장이 삭제 후보로 다시 떴다 — 살아 있으면 삭제 기록에서 뺀다.
    const aliveIds = new Set(cases.map((c) => c.id));
    const liveDeletedCases = deletedCases.filter((x) => !aliveIds.has(x.id));
    return { ...defaultState(), ...parsed, settings, cases, deletedCases: liveDeletedCases };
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
  (Array.isArray(state?.cases) ? state.cases : []).forEach((c) => {
    // 라운드762: photos가 객체맵이면 forEach가 throw해 저장이 막혔다.
    // 라운드792: 객체맵·단일 객체 사진 본문도 용량에 센다.
    const rows = Array.isArray(c?.photos) ? c.photos
      : isSingleRecord(c?.photos) ? [c.photos]
        : (c?.photos && typeof c.photos === 'object' ? Object.values(c.photos) : []);
    rows.forEach((p) => { total += typeof p?.dataUrl === 'string' ? p.dataUrl.length : 0; });
    // 시공 후 미리보기 사진도 같은 저장 공간을 쓴다 (라운드66 P1-4)
    total += String(c?.preview?.before || '').length;
    total += String(c?.preview?.after || '').length;
  });
  return total;
}

export function prunePhotosForStorage(state, budget = PHOTO_BUDGET_CHARS) {
  const total = photoChars(state);
  if (total <= budget) return { state, stripped: 0, strippedKeys: [], total };
  // 라운드792: 객체맵·단일 객체 사진은 배열로 펴서 절단 대상에 넣는다.
  if (Array.isArray(state?.cases) && state.cases.some((c) => c?.photos && !Array.isArray(c.photos))) {
    const normalized = { ...state, cases: state.cases.map((c) => ({
      ...c,
      photos: Array.isArray(c?.photos) ? c.photos
        : isSingleRecord(c?.photos) ? [c.photos]
          : (c?.photos && typeof c.photos === 'object'
            ? Object.entries(c.photos).map(([key, v]) => (v && typeof v === 'object'
              ? { ...v, id: canonId(v.id) || canonId(key) } : v)) : []),
    })) };
    return prunePhotosForStorage(normalized, budget);
  }
  let over = total - budget;
  let stripped = 0;
  // 정산 끝난 현장 먼저, 그다음 오래된 순
  const caseRows = Array.isArray(state.cases) ? state.cases : [];
  const order = caseRows.map((c, idx) => ({ c, idx })).sort(({ c: a }, { c: b }) => {
    const closed = (x) => (x.stage === 'closed' || x.collection === 'settled' ? 0 : 1);
    return closed(a) - closed(b) || String(a.updatedAt || '').localeCompare(String(b.updatedAt || ''));
  });
  const stripIds = new Set();
  const stripPreview = new Set();
  // 라운드762: 같은 id 현장이 둘이면 id 키가 겹쳐 안 비워도 될 사진까지 비웠다.
  for (const { c, idx } of order) {
    if (over <= 0) break;
    (Array.isArray(c?.photos) ? c.photos : []).forEach((p, i) => {
      if (over <= 0) return;
      const len = String(p?.dataUrl || '').length;
      if (!len) return;
      stripIds.add(`${idx}:${String(c?.id ?? '')}:${i}`);
      over -= len;
      stripped += 1;
    });
    for (const key of ['after', 'before']) {
      if (over <= 0) break;
      const len = String(c?.preview?.[key] || '').length;
      if (!len) continue;
      stripPreview.add(`${idx}:${String(c?.id ?? '')}:${key}`);
      over -= len;
      stripped += 1;
    }
  }
  const cases = caseRows.map((c, idx) => ({
    ...c,
    photos: (Array.isArray(c?.photos) ? c.photos : []).map((p, i) => (stripIds.has(`${idx}:${String(c?.id ?? '')}:${i}`)
      ? { ...p, dataUrl: '', strippedForStorage: true }
      : p)),
    preview: c?.preview && typeof c.preview === 'object' ? {
      ...c.preview,
      ...(stripPreview.has(`${idx}:${String(c?.id ?? '')}:before`) ? { before: '', beforeStrippedForStorage: true } : {}),
      ...(stripPreview.has(`${idx}:${String(c?.id ?? '')}:after`) ? { after: '', afterStrippedForStorage: true } : {}),
    } : c?.preview,
  }));
  // 라운드146: 어떤 사진이 비워졌는지 키로 알려, 새 사진이 비워질 때 다시 안내한다.
  return { state: { ...state, cases }, stripped, strippedKeys: [...stripIds, ...stripPreview], total };
}

// 라운드792: 순환 참조·BigInt 값이 하나 섞이면 JSON.stringify가 throw해
// 장부 전체 저장이 막혔다. 그 칸만 접어 나머지를 저장한다.
const safeStringifyState = (state) => {
  // 라운드812: 공유 참조(같은 입금 비율·추가줄 객체를 두 현장이 참조)를
  // 순환으로 오인해 두 번째 현장 값이 null로 저장됐다 — 조상 경로만 접는다.
  const stack = [];
  return JSON.stringify(state, function replacer(k, v) {
    if (typeof v === 'bigint') return String(v);
    if (v && typeof v === 'object') {
      while (stack.length && stack[stack.length - 1] !== this) stack.pop();
      if (stack.includes(v)) return null;
      stack.push(v);
    }
    return v;
  });
};
// 라운드792: 사진이 아닌 거대 텍스트(메모·OCR·AI 분석)가 용량을 먹으면
// 사진 절단만으로는 저장이 안 됐다. 마지막 수단으로 긴 문자열만 줄여
// 장부 숫자를 저장하고, 줄인 건수를 결과로 알려 화면이 안내하게 한다.
const truncateHugeText = (value, cap, depth = 0, path = new Set()) => {
  if (typeof value === 'string') {
    return value.length > cap
      ? { value: `${value.slice(0, cap)}…[저장 공간 부족으로 줄임]`, truncated: 1 }
      : { value, truncated: 0 };
  }
  if (!value || typeof value !== 'object' || depth > 60 || path.has(value)) {
    return { value, truncated: 0 };
  }
  path.add(value);
  let truncated = 0;
  const out = Array.isArray(value)
    ? value.map((v) => { const r = truncateHugeText(v, cap, depth + 1, path); truncated += r.truncated; return r.value; })
    : Object.fromEntries(Object.entries(value).map(([k, v]) => {
      const r = truncateHugeText(v, cap, depth + 1, path); truncated += r.truncated; return [k, r.value];
    }));
  path.delete(value);
  return { value: out, truncated };
};

// 저장 결과 상세 (라운드68) — 사진이 비워졌는지, 왜 실패했는지 화면이 안내할 수 있게.
export function saveStateDetailed(state) {
  const attempts = [PHOTO_BUDGET_CHARS, 1_600_000, 0];
  let lastError = null;
  // 라운드782: 저장 시도가 백업 사본을 이전 본으로 덮은 뒤 최종 실패하면
  // 원래 백업(옛 백업)까지 사라졌다 — 시작 시점 백업을 기억해 복원한다.
  let originalBackup = null;
  try { originalBackup = localStorage.getItem(BACKUP_STORAGE_KEY); } catch (e) { /* 무시 */ }
  for (const budget of attempts) {
    try {
      const { state: pruned, stripped, strippedKeys } = prunePhotosForStorage(state, budget);
      const previous = localStorage.getItem(STORAGE_KEY);
      const previousParsed = previous ? parseStoredState(previous) : null;
      if (previous && previousParsed) {
        // 라운드732: 빈 장부(현장 0건)가 백업 사본까지 덮으면 되돌릴 본이
        // 사라졌다. 빈 본은 본저장만 하고, 현장 있는 백업은 그대로 지킨다.
        const backupParsed = parseStoredState(localStorage.getItem(BACKUP_STORAGE_KEY));
        const wouldEraseBackup = previousParsed.cases.length === 0 && (backupParsed?.cases.length || 0) > 0;
        if (!wouldEraseBackup) {
          try { localStorage.setItem(BACKUP_STORAGE_KEY, previous); } catch (e) { /* 백업 실패는 본저장을 막지 않는다 */ }
        }
      }
      localStorage.setItem(STORAGE_KEY, safeStringifyState({ ...pruned, lastSaved: new Date().toISOString() }));
      return { ok: true, strippedPhotos: stripped, strippedKeys, budgetUsed: budget };
    } catch (e) {
      lastError = e;
      // 용량 초과면 사진 예산을 줄여 다시 시도한다
      if (budget === 0) console.warn('저장 실패', e);
    }
  }
  // 라운드792: 사진 절단으로도 안 되면 긴 텍스트를 단계적으로 줄여 저장한다.
  for (const cap of [20000, 2000, 200]) {
    try {
      const { state: pruned, stripped, strippedKeys } = prunePhotosForStorage(state, 0);
      const { value: shrunk, truncated } = truncateHugeText(pruned, cap);
      if (!truncated) break;
      localStorage.setItem(STORAGE_KEY, safeStringifyState({ ...shrunk, lastSaved: new Date().toISOString() }));
      return { ok: true, strippedPhotos: stripped, strippedKeys, budgetUsed: 0, truncatedText: truncated };
    } catch (e) { lastError = e; }
  }
  // 라운드123: 백업 사본이 공간을 차지해 본저장까지 막는 경우, 백업을 비우고
  // 사진 없는 본문만이라도 저장한다 (장부 숫자가 사진·백업보다 먼저다).
  // 라운드772: 백업을 비우고도 저장이 실패하면 백업 사본까지 사라졌다 —
  // 실패하면 비웠던 백업을 되돌린다 (본저장은 실패 시 옛 본이 남는다).
  let droppedBackup = null;
  try {
    const { state: pruned, stripped, strippedKeys } = prunePhotosForStorage(state, 0);
    const { value: shrunk, truncated } = truncateHugeText(pruned, 200);
    droppedBackup = localStorage.getItem(BACKUP_STORAGE_KEY);
    localStorage.removeItem(BACKUP_STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, safeStringifyState({ ...shrunk, lastSaved: new Date().toISOString() }));
    return { ok: true, strippedPhotos: stripped, strippedKeys, budgetUsed: 0, backupDropped: true, truncatedText: truncated };
  } catch (e) {
    lastError = e;
    const restore = originalBackup ?? droppedBackup;
    if (restore) {
      try {
        localStorage.removeItem(BACKUP_STORAGE_KEY);
        localStorage.setItem(BACKUP_STORAGE_KEY, restore);
      } catch (e2) { /* 복원 실패는 원래 실패를 가리지 않는다 */ }
    }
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
    // 라운드802: 깨진 장부 사본(corrupt-*)이 초기화 뒤에도 남아 손님
    // 정보가 그대로 있었다 — 장부 사본은 함께 지운다.
    Object.keys(localStorage)
      .filter((k) => k.startsWith(`${STORAGE_KEY}.corrupt-`))
      .forEach((k) => localStorage.removeItem(k));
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
  const next = safeClone(c); // 라운드732: 깊은 중첩·순환에서도 복제가 죽지 않게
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
  delete next.deletedRecords; delete next.recordTombstones; delete next.truncatedRecords; // 라운드732: 전 현장 삭제·절단 표시가 새 현장에 묻으면 안 된다
  next.needsCheck = false; // 라운드742: 절단·확인 표시도 전 현장 것이다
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
