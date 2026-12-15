// 저장·예시 데이터 — LocalStorage 자동 저장
import { STORAGE_KEY, TRADES } from './constants.js';
import { autoCaseTitle } from './classify.js';
import { emptyWasteScopes } from './waste.js';
import { DEFAULT_RATES, cloneRates, mergeRates } from './rates.js';
import { kstToday } from './date.js';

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
    demolition: { mode: '', items: [], access: '', exterior: false, scopeKind: '', scopeConfirmed: false, breaking: '', bathIncluded: false }, // scopeKind: strip/finish/restore/structural, ''=미확인
    calibrationVersion: 2, // 보정 v2 (2026-12-15) — 기존 저장 현장은 sanitize에서 1로 고정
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
    quoteVersions: [], // 발행한 견적 버전 스냅샷 (보낸 버전은 수정·삭제 불가)
    editJournal: [], // 바꾼 내역·되돌리기 [{at,label,before,after}]
    actuals: { days: '', waitDays: '', crewDays: '', costMan: '', contractMan: '', note: '' },
    scheduleEdit: { days: '', mode: '' }, // mode: people|wait|faster
    crew: [],
    dispatch: { date: '', time: '08:00', vehicle: '1톤 포터', safetyEdu: true },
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
export function sanitizeStoredCase(c, rates) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const base = baseCase({ trade: TRADES[c.trade] ? c.trade : 'demolition' });
  const merged = { ...base, ...c };
  ['waste', 'asbestos', 'lifting', 'design', 'customPlan', 'tileWork', 'plaster', 'dispatch', 'gates', 'subsidyApplicant', 'negotiation', 'paymentPlan', 'demolition'].forEach((k) => {
    if (!merged[k] || typeof merged[k] !== 'object' || Array.isArray(merged[k])) merged[k] = base[k];
  });
  ['survey', 'surveyAmounts', 'orderChecks', 'subsidyCheck', 'evidence', 'preview'].forEach((k) => {
    if (!merged[k] || typeof merged[k] !== 'object' || Array.isArray(merged[k])) merged[k] = base[k];
  });
  ['paymentsLog', 'photos', 'subScopes', 'customChecklist', 'excludedScopes', 'changeLogs', 'extraWorks', 'excludedWorks', 'excludedItems', 'crew', 'extraLines', 'quoteVersions', 'editJournal'].forEach((k) => {
    if (merged[k] !== undefined && !Array.isArray(merged[k])) merged[k] = base[k] || [];
  });
  // 보정 버전: 저장된 적 없는 현장은 옛 계산(v1) 고정 — 금액이 몰래 바뀌지 않는다
  merged.calibrationVersion = c.calibrationVersion >= 2 ? 2 : 1;
  merged.demolition = { ...base.demolition, ...(merged.demolition || {}) };
  if (!merged.id) merged.id = base.id;
  if (!TRADES[merged.trade]) merged.trade = 'unclassified';
  if (typeof merged.sizeValue === 'number') merged.sizeValue = String(merged.sizeValue);
  if (!merged.title) merged.title = '이름 없는 현장';
  merged.unitPriceSnapshot = merged.unitPriceSnapshot && typeof merged.unitPriceSnapshot === 'object'
    ? mergeRates(DEFAULT_RATES, merged.unitPriceSnapshot)
    : mergeRates(DEFAULT_RATES, rates || {});
  return merged;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.cases)) {
        const settings = { ...defaultState().settings, ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}) };
        // 예전에 저장된 현장은 지금 설정 단가를 한 번 복사해 고정한다 (이후 설정 변경에 영향 없음)
        const cases = parsed.cases.map((c) => sanitizeStoredCase(c, settings.rates)).filter(Boolean);
        if (cases.length > 0) return { ...defaultState(), ...parsed, settings, cases };
        // 저장은 있는데 현장이 전부 깨졌다면 — 빈 장부가 아니라 예시로 되살린다
      }
    }
  } catch (e) {
    console.warn('저장된 장부를 읽지 못했습니다.', e);
  }
  return defaultState();
}

export function defaultState() {
  return {
    version: 1,
    cases: SEED_CASES,
    settings: { apiKey: '', region: '안동', businessName: '경북 철거·인테리어', useAi: false, agencyFeeRate: 10, rates: cloneRates(DEFAULT_RATES) },
    lastSaved: '',
  };
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, lastSaved: new Date().toISOString() }));
    return true;
  } catch (e) {
    console.warn('저장 실패', e);
    return false;
  }
}

export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    // ignore
  }
  return defaultState();
}

// 새 현장 만들기 — 화면 미리보기와 실제 장부 등록이 '같은 계산'을 쓰도록 한 곳에서 만든다.
// (만들 때 본 금액과 2단계 가견적 금액이 다르게 보이던 문제의 원인 제거)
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
