import { funnelAggregate } from './metrics.js';
import { demolitionWallApplicable, demolitionFinishApplicable, wallpaperExtrasApplicable, bathroomExtrasApplicable, kitchenExtrasApplicable, materialGradeApplicable } from './construction.js';

// 식별 단계 분리 (라운드51, Don 확정 흐름)
// 가견적(정보 적음·구간+확인 전 표시) → 답사(현장 식별) → 최종 견적(식별 완료, 오차 15% 목표 구간)
// 손님에게 물어볼 것(숨고 답장용)과 현장에서 확인할 것(답사 체크리스트)을 분리한다.

export function customerQuestions(trade, subScopes = []) {
  const scopes = Array.isArray(subScopes) ? subScopes : [];
  const q = [];
  if (trade === 'demolition' || scopes.includes('demolition')) {
    q.push('어디까지 뜯어요? (마감만 / 뜯기만 / 원래대로 복구까지)');
    q.push('뜯은 쓰레기는 누가 치워요? (저희가 / 직접 / 아직 모름)');
    q.push('가게예요, 집이에요? 지원금 받는 현장인가요?');
  }
  if (trade === 'bathroom' || scopes.includes('bathroom')) q.push('욕실은 올수리예요, 덧방이에요, 타일만이에요?');
  if (trade === 'kitchen' || scopes.includes('kitchen')) q.push('싱크대 길이가 대략 몇 m예요? 사진 있으면 보내 주세요.');
  if (trade === 'wallpaper' || scopes.includes('wallpaper')) q.push('몇 평이고, 도배만이에요 장판도 같이예요?');
  if (!q.length) q.push('공사 규모(평·칸·길이)와 현장 사진 보내 주세요.');
  q.push('몇 층이고 엘리베이터 있어요?');
  return q;
}

export function siteChecklist(trade, subScopes = []) {
  const scopes = Array.isArray(subScopes) ? subScopes : [];
  const list = ['현장 사진 (전체·문제 부위)', '층수·엘리베이터·반출 동선'];
  if (trade === 'wallpaper' || scopes.includes('wallpaper') || scopes.includes('floor')) {
    list.push('도배 바탕 상태 (기본 / 띄움·부직포 / 풀공정 초배)', '곰팡이·누수 흔적', '바닥 바탕·수평', '몰딩·걸레받이·보양 포함 여부');
  }
  if (trade === 'bathroom' || scopes.includes('bathroom')) {
    list.push('욕실 방식 확정 (올수리/덧방/타일만/도기만)', '배관·방수 상태', '도기·수전 교체 범위', '젠다이·샤워부스·욕조 포함 여부');
  }
  if (trade === 'demolition' || scopes.includes('demolition')) {
    list.push('철거 범위 경계 (어디까지 뜯는지)', '폐기물 종류·양 (차량 대수)', '칸막이 벽 종류·마감재', '석면 의심 자재', '원복 기준선 (설비까지/마감까지)');
  }
  if (trade === 'kitchen' || scopes.includes('kitchen')) list.push('싱크대 길이 실측', '가스·급배수 위치', '벽타일 상태', '후드·싱크볼·벽타일·상판 포함 여부');
  list.push('설비·전기 손댈 곳');
  return list;
}

export function estimateStage(identifyComplete) {
  return identifyComplete
    ? { key: 'final', label: '최종 견적 가능', note: '현장 식별이 끝나 확정 금액으로 보낼 수 있어요.' }
    : { key: 'tentative', label: '확인 전 가견적', note: '아직 현장 확인 전이에요. 구간으로 안내하고, 답사 후 최종 견적을 확정하세요.' };
}

// 응답 퍼널 기록 (로컬 전용, 서버 전송 없음) — 질문별 답·게이트 우회를 남겨
// 응답률을 실측하기 위한 최소 기록. 부모님 화면에는 노출하지 않는다.
// 정확도 2단계: 응답 상태 4종(answered/guessed/unknown/skipped) + 발송
// 스냅샷(축별 상태+금액). 같은 기록을 현장(c.identifyFunnel)에도 미러링해
// 백업 파일·두 폰 병합을 거쳐도 살아남게 한다 — 로컬 키만 있으면 폰을
// 바꾸거나 백업을 복원할 때 퍼널이 통째로 사라진다. 손님 문서에는 넣지 않는다.
const FUNNEL_KEY = 'hyunjang-funnel-v1';
const FUNNEL_VALUES = ['answered', 'guessed', 'unknown', 'skipped'];
// 축 이름 통일 — 답사 탭 옛 이름(baseline 등)과 가견적 탭 이름을 하나로 맞춘다.
// 이미 쌓인 옛 이벤트는 집계에서 이름 그대로 읽힌다(하위호환).
const AXIS_ALIASES = {
  baseline: 'restoreBaseline',
  sharedKitchen: 'sharedKitchenDemolition',
  bathMethod: 'bathroomMethod',
  wpTier: 'wallpaperBase',
};
export const canonFunnelAxis = (axis) => AXIS_ALIASES[axis] || axis;
// 모른다고 답한 것은 추측 토글이 켜져 있어도 unknown이다.
export function funnelValue(rawValue, guessed = false) {
  if (rawValue === 'unknown' || rawValue === 'skipped') return rawValue;
  return guessed ? 'guessed' : 'answered';
}
const cleanMan = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n) : undefined;
};
const cleanToken = (v) => (typeof v === 'string' && /^[A-Za-z][\w:.-]{0,40}$/.test(v) ? v : undefined);
// 기록 전 정규화 — 허용 칸만 남긴다(손님 이름·전화·메모가 퍼널에 섞이지 않게).
export function normalizeFunnelEvent(event) {
  if (!event || typeof event !== 'object') return null;
  const type = ['identify', 'sent', 'gate-bypass', 'snapshot'].includes(event.type) ? event.type : null;
  if (!type) return null;
  const out = { type };
  if (typeof event.caseId === 'string' && event.caseId) out.caseId = event.caseId.slice(0, 80);
  if (cleanToken(event.trade)) out.trade = event.trade;
  if (type === 'identify') {
    const axis = canonFunnelAxis(String(event.axis || ''));
    if (!/^[A-Za-z][\w-]*$/.test(axis) || !FUNNEL_VALUES.includes(event.value)) return null;
    out.axis = axis;
    out.value = event.value;
    if (cleanToken(event.answer)) out.answer = event.answer;
    const days = Number(event.expectedDays);
    if (Number.isFinite(days) && days > 0 && days <= 30) out.expectedDays = days;
    // 욕실 면적 값 분포 (정확도 4단계) — 한 칸 ㎡ 숫자만 남긴다.
    const areaSqm = Number(event.areaSqm);
    if (Number.isFinite(areaSqm) && areaSqm > 0 && areaSqm <= 30) out.areaSqm = areaSqm;
    // 규모 축 값 분포 (정확도 착수 2탄) — 칸수·방 개수 숫자만 남긴다.
    const kans = Number(event.kans);
    if (Number.isInteger(kans) && kans >= 1 && kans <= 20) out.kans = kans;
    const rooms = Number(event.rooms);
    if (Number.isInteger(rooms) && rooms >= 1 && rooms <= 20) out.rooms = rooms;
    // 품수·차량 값 분포 (정확도 착수 3탄) — 인원·일수·연인원·대수 숫자만.
    const laborPeople = Number(event.laborPeople);
    if (Number.isInteger(laborPeople) && laborPeople >= 1 && laborPeople <= 30) out.laborPeople = laborPeople;
    const laborDays = Number(event.laborDays);
    if (Number.isFinite(laborDays) && laborDays >= 0.5 && laborDays <= 30) out.laborDays = laborDays;
    const manDays = Number(event.manDays);
    if (Number.isFinite(manDays) && manDays >= 0.5 && manDays <= 900) out.manDays = manDays;
    const vehicles = Number(event.vehicles);
    if (Number.isInteger(vehicles) && vehicles >= 1 && vehicles <= 100) out.vehicles = vehicles;
    if (['prelim', 'survey'].includes(event.stage)) out.stage = event.stage;
  } else if (type === 'snapshot') {
    if (!out.caseId) return null;
    out.value = event.value === 'final' ? 'final' : 'tentative';
    out.identifyComplete = event.identifyComplete === true;
    out.bypass = event.bypass === true;
    const axes = {};
    if (event.axes && typeof event.axes === 'object' && !Array.isArray(event.axes)) {
      for (const [axis, status] of Object.entries(event.axes)) {
        const key = canonFunnelAxis(axis);
        if (/^[A-Za-z][\w-]*$/.test(key) && FUNNEL_VALUES.includes(status)) axes[key] = status;
      }
    }
    out.axes = axes;
    if (Array.isArray(event.missing)) {
      out.missing = event.missing.filter((x) => typeof x === 'string').slice(0, 12).map((x) => x.slice(0, 30));
    }
  } else {
    out.value = event.value === 'final' ? 'final' : 'tentative';
  }
  for (const k of ['amountMan', 'finalMan', 'rangeLowMan', 'rangeHighMan', 'wideLowMan', 'wideHighMan']) {
    const v = cleanMan(event[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
export function recordFunnel(event) {
  try {
    const clean = normalizeFunnelEvent(event);
    if (!clean || typeof localStorage === 'undefined') return null;
    const raw = JSON.parse(localStorage.getItem(FUNNEL_KEY) || '[]');
    const rows = Array.isArray(raw) ? raw : [];
    const row = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString(), ...clean };
    rows.push(row);
    localStorage.setItem(FUNNEL_KEY, JSON.stringify(rows.slice(-500)));
    return row;
  } catch (e) { return null; /* 기록 실패가 견적을 막으면 안 된다 */ }
}
export function funnelSummary() {
  try {
    if (typeof localStorage === 'undefined') return funnelAggregate([]);
    const rows = JSON.parse(localStorage.getItem(FUNNEL_KEY) || '[]');
    return funnelAggregate(Array.isArray(rows) ? rows : []);
  } catch (e) { return funnelAggregate([]); }
}

// 현장 미러 — 축별 최신 상태 + 발송 스냅샷 최근 5건. update 패치에 실어
// 보내면 저장·백업(state.cases)·병합(현장 단위 선택)을 그대로 탄다.
// 병합 충돌 시 고른 쪽 현장의 미러가 남고 다른 쪽 축 기록은 접힐 수 있다
// (이중합산은 없음 — 집계는 현장·축당 최신 1건만 센다).
export function funnelCasePatch(c, event, at = new Date().toISOString()) {
  const clean = normalizeFunnelEvent(event);
  if (!clean) return {};
  const prev = (c?.identifyFunnel && typeof c.identifyFunnel === 'object') ? c.identifyFunnel : {};
  const axes = { ...(prev.axes && typeof prev.axes === 'object' ? prev.axes : {}) };
  let snapshots = Array.isArray(prev.snapshots) ? prev.snapshots : [];
  if (clean.type === 'identify') {
    axes[clean.axis] = {
      status: clean.value,
      ...(clean.answer ? { answer: clean.answer } : {}),
      ...(clean.expectedDays ? { expectedDays: clean.expectedDays } : {}),
      ...(clean.areaSqm ? { areaSqm: clean.areaSqm } : {}),
      ...(clean.kans ? { kans: clean.kans } : {}),
      ...(clean.rooms ? { rooms: clean.rooms } : {}),
      ...(clean.laborPeople ? { laborPeople: clean.laborPeople } : {}),
      ...(clean.laborDays ? { laborDays: clean.laborDays } : {}),
      ...(clean.manDays ? { manDays: clean.manDays } : {}),
      ...(clean.vehicles ? { vehicles: clean.vehicles } : {}),
      ...(clean.stage ? { stage: clean.stage } : {}),
      at,
    };
  } else if (clean.type === 'snapshot') {
    const { type, caseId, ...snap } = clean;
    snapshots = [...snapshots, { ...snap, at }].slice(-5);
    for (const [axis, status] of Object.entries(clean.axes || {})) {
      if (!axes[axis]) axes[axis] = { status, at };
    }
  } else {
    return {};
  }
  return { identifyFunnel: { v: 2, axes, snapshots, updatedAt: at } };
}

// 식별 누락 라벨(identifyMissing) → 퍼널 축 id. 완료 판정 자체는 건드리지
// 않고, 발송 시점에 무답(skipped) 축을 가려내기 위한 대응표다.
const MISSING_AXIS = {
  '철거 범위': 'scope', '폐기물 책임': 'waste', '장소': 'place', '지원금': 'subsidy', '기간': 'duration',
  '철거 품수': 'demolitionLabor', '폐기물 차량': 'wasteVehicles', '폐기물 성상': 'wasteCharacter',
  '벽 종류': 'demolitionWall', '마감재': 'demolitionFinish',
  '도배 부가공정': 'wallpaperExtras', '욕실 부가공정': 'bathroomExtras',
  '주방 부가공정': 'kitchenExtras', '자재 등급': 'materialGrade',
  '원복 기준선': 'restoreBaseline', '운반 조건': 'lifting', '석면 조사': 'asbestos',
  '도배 바탕': 'wallpaperBase', '장판 바탕·수평': 'floorBase',
  '도배 방 개수': 'wallpaperRooms', '도배 천장': 'wallpaperCeiling',
  '욕실 방식': 'bathroomMethod', '욕실 포함 범위': 'bathroomInclude',
  '욕실 칸수': 'bathroomKans',
  '주방 길이': 'kitchenLength', '주방 형태': 'kitchenShape',
  '욕실 철거 겹침': 'sharedDemolition',
  '싱크대 철거 겹침': 'sharedKitchenDemolition', '규모': 'size',
  '현장 조건': 'siteCondition', '공종 확인': 'trade', '공종 범위': 'trade',
};
// 발송 스냅샷 조립 — 축별 상태(미러) + 누락 축 무답 처리 + 금액(구간·최종).
// 기간 축은 완료 판정에 아직 없지만(3단계 승격 전) 철거 현장이면 기대 축으로
// 넣어 무답률을 잰다. 금액은 만원 단위 숫자만, 손님 정보는 넣지 않는다.
export function funnelSnapshotEvent({ c, trade, finalQuote = false, bypass = false, identifyComplete = false, identifyMissing = [], amountMan, finalMan, interval = null } = {}) {
  const axes = {};
  const mirror = c?.identifyFunnel?.axes;
  if (mirror && typeof mirror === 'object') {
    for (const [axis, v] of Object.entries(mirror)) {
      if (v && FUNNEL_VALUES.includes(v.status)) axes[canonFunnelAxis(axis)] = v.status;
    }
  }
  for (const label of Array.isArray(identifyMissing) ? identifyMissing : []) {
    const axis = MISSING_AXIS[label];
    if (axis && !axes[axis]) axes[axis] = 'skipped';
  }
  const isDemolition = trade === 'demolition' || (Array.isArray(c?.subScopes) && c.subScopes.includes('demolition'));
  if (isDemolition && !axes.duration) axes.duration = 'skipped';
  // 품수·차량·성상도 기대 축으로 넣어 무답률을 잰다 (착수 3탄). 폐기물을
  // 손님이 치우면 차량·성상은 기대 축이 아니다(게이트와 같은 조건).
  if (isDemolition && !axes.demolitionLabor) axes.demolitionLabor = 'skipped';
  if (isDemolition && c?.survey?.wasteExcluded !== true) {
    if (!axes.wasteVehicles) axes.wasteVehicles = 'skipped';
    if (!axes.wasteCharacter) axes.wasteCharacter = 'skipped';
  }
  // 벽·마감도 기대 축으로 넣어 무답률을 잰다 (착수 4탄). 게이트와 같은
  // 범위 조건부라 집기만·범위 미확정 현장은 기대 축이 아니다.
  if (isDemolition && demolitionWallApplicable(c) && !axes.demolitionWall) axes.demolitionWall = 'skipped';
  if (isDemolition && demolitionFinishApplicable(c) && !axes.demolitionFinish) axes.demolitionFinish = 'skipped';
  // 욕실 면적은 선택 입력(게이트 아님)이지만, 입력률·무답률을 재려고 욕실
  // 현장이면 기대 축으로 넣어 무답 처리한다 (기간 축과 같은 패턴, 4단계).
  const isBathroom = trade === 'bathroom' || (Array.isArray(c?.subScopes) && c.subScopes.includes('bathroom'));
  if (isBathroom && !axes.bathroomArea) axes.bathroomArea = 'skipped';
  // 부가공정·등급도 기대 축으로 넣어 무답률을 잰다 (착수 5탄). 게이트와
  // 같은 공종 조건부라 해당 공종이 아닌 현장은 기대 축이 아니다.
  if (wallpaperExtrasApplicable(c, trade) && !axes.wallpaperExtras) axes.wallpaperExtras = 'skipped';
  if (bathroomExtrasApplicable(c, trade) && !axes.bathroomExtras) axes.bathroomExtras = 'skipped';
  if (kitchenExtrasApplicable(c, trade) && !axes.kitchenExtras) axes.kitchenExtras = 'skipped';
  if (materialGradeApplicable(c, trade) && !axes.materialGrade) axes.materialGrade = 'skipped';
  return normalizeFunnelEvent({
    type: 'snapshot',
    caseId: c?.id,
    trade,
    value: finalQuote ? 'final' : 'tentative',
    bypass,
    identifyComplete,
    identifyMissing: undefined,
    missing: Array.isArray(identifyMissing) ? identifyMissing : [],
    axes,
    amountMan,
    finalMan,
    rangeLowMan: interval?.typicalLow,
    rangeHighMan: interval?.typicalHigh,
    wideLowMan: interval?.wideLow,
    wideHighMan: interval?.wideHigh,
  });
}
