// 기본 단가표 (만원 단위) — 실제 견적 60건 분석(work/real-interior-quotes-2026.md 5-1·5-2) 반영.
// 설정에서 바꾸면 "앞으로 만드는 현장"에만 적용된다. 이미 만든 현장은 unitPriceSnapshot 을 그대로 쓴다.
export const DEFAULT_RATES = {
  labor: {
    // ── 철거·기본 인부 ──
    demolition: 22, // 419건 DB 실지급 중앙값 20만 + 지방 수급 여유 (보정 v2, 2026-12-15)
    helper: 17, // 보통인부 공표 17.3만 수준 (보정 v2)
    // ── 도배·타일·주방 ──
    wallpaper: 30, // 도배 기공 일당 (2026 하반기 시세)
    bathroom: 35, // 타일공 DB 실지급 35만 (보정 v2)
    kitchen: 32, // 주방 철거·설치 기공
    // ── 직종별 기능공 (2026 실견적 DB 14직종 + 장판·코킹·창호·청소) ──
    carpenter: 30, // 목수(목공) — 문·문틀·몰딩·가구·데크
    electrician: 32, // 전기·조명공 DB 32만 (보정 v2)
    plumber: 32, // 설비·배관공 DB 32만 (보정 v2)
    plasterer: 27, // 미장·방수공 — 바닥 몰탈·방수
    film: 28, // 인테리어 필름공 — 필름·시트지
    floor: 28, // 장판·마루공
    window: 32, // 창호·샷시공
    painter: 26, // 페인트·탄성공 (도장)
    caulking: 25, // 코킹·실리콘공
    cleaner: 19, // 마무리 청소 인원
    repair: 28, // 부분 수선 기공 (도장·코킹이 아닌 보수)
    tilewaterproof: 35,
    daylabor: 19, // 인력 지원 원가(일당)
  },
  // 원거리 교통비 — 기준 거리 이상이면 (거리 ÷ 기준거리, 내림) × 연인원 × 1인당 추가금
  travel: {
    baseKm: 15, // 이 거리까지는 교통비 없음
    perWorker: 1, // 기준 거리 1구간마다 인부 1명·1일당 만원
  },
  meal: {
    perWorker: 1, // 인부 1명 하루 식비 (만원)
  },
  waste: {
    truckMixed: 35, // 지방 혼합 반출 내부단가 — 실비 75만과 간극은 톤수·대수 모델과 함께 재검증(단독 인상 금지: MAPE 99%)
    truckHeavy: 52, // 5톤 중량 폐기물
    truck1: 42.5, // 1톤차 실비 (40~45만 중간값) — 생활폐기물 '한차' 기본
    truckHalf: 26, // 반차(0.5톤) — 1톤차의 60% 수준 (보조금 없을 때 실제 지급액)
    truck25: 75, // 2.5톤차 실비 (70~80만)
    grapple: 31, // 집게차 상차만 (차량·처리 별도)
    grappleTruck: 95, // 집게차량+운반+처리 (DB 3.5톤 80~140만) — 파쇄 확인 시 혼합차량 1대 대체
    perTon: 32, // 중간처리 72,721원/톤 + 수집운반·상차 인건비
    loading: 19, // 상차 인부 1일
    ticket: 3, // 폐기물 처리확인서·행정
    woodTruck: 0, // 폐목재 반출 1회 (라운드40 — 가족이 직접 넣는 값, 0이면 안 넣음)
  },
  // 부위별 부분철거 평당 단가 (라운드40) — 0이면 사람·일 모델로 계산, 값을 넣으면 그 단가로 계산
  partial: {
    ceiling: 0, // 천장 철거 만원/평
    wall: 0, // 벽체·벽지 철거 만원/평
    floor: 0, // 바닥(장판·마루) 철거 만원/평
    kitchen: 0, // 주방(싱크대) 철거 만원/곳
  },
  plaster: {
    mortar: 2.8, // 바닥 미장(몰탈) 시공 ㎡당
    material: 0.8, // 몰탈·메쉬·굳히기 자재 (엔진 rate-book 0.8과 정합, 라운드51)
    heating: 2.5, // 난방배관·단열 보강 ㎡당
    minimum: 30,
  },
  tile: {
    material: 3.2, // 타일 자재 ㎡당
    install: 4.5, // 타일 시공 ㎡당
    waterproof: 3.4, // 방수(2회+담수) ㎡당
    demolition: 2.2, // 기존 마감 철거 ㎡당
    minimum: 45,
  },
  window: {
    perSqm: 24, // 폴딩도어·샤시 자재 ㎡당 (엔진 24와 정합, 라운드51 — 시공 노무 별도)
    removal: 8, // 기존 창호 철거
    waste: 15,
    minimum: 35,
  },
  repair: {
    perSpot: 12, // 부분 수선 1개소
    material: 5,
    minimum: 15,
  },
  laborSupply: {
    charge: 26, // 인력 지원 청구 단가(일당)
    cost: 19, // 지급 일당
    insurance: 2, // 4대보험·안전관리
  },
  buffer: 6, // 넉넉히 잡은 예비비 % (0·5·6·8)
  ladder: {
    hour: 12,
    half: 35,
    day: 55,
    small: 12, // 소형 사다리차 1회 (4층 규모, 실견적 A)
    skyHalf: 45, // 고소작업차(스카이) 반나절 — 간판·외부 작업
  },
  elevator: 5.5, // 엘리베이터 사용료(기본)
  site: {
    protect: 8, // 보양 1곳 원가 — 시장 청구 20~35만(손님가) 역산 13~28만보다 낮아 가족 확인 경고 표시 (라운드42, 기본값 자동 인상 안 함)
    adminReport: 8, // 관리사무소 신고·동의서 대행
    materialLift: 15, // 자재 양중
    cleanup: 45, // 마무리 청소(34평 기준)
    overhead: 0, // 공과잡비 현장 1곳 (라운드40 — 가족이 직접 넣는 값, 0이면 안 넣음)
  },
  // 재료 매입 단가 (라운드51) — 가족이 실제 매입가로 바꿀 수 있다. 기본값은 기존 엔진 상수와 동일.
  material: {
    silkRoll: 4.5, paperRoll: 2.0,
    floor18: 1.1, floor22: 1.5, floor45: 2.6, floor50: 3.2, decoTile: 2.4, hardWood: 3.4,
    bathTile: 35, fixture: 50, sinkPerM: 60, topPerM: 16, filmMat: 0.9,
  },
  minimumJob: 40, // 단품 공사 최소 공사비 하한
  minimumDemolitionSmall: 150, // 12평 이하 전체철거·원복 손님 가격 하한 (부분·마감 단품 제외)
};

export const RATE_FIELDS = [
  {
    group: '우리 단가 — 자주 바꾸는 것',
    icon: '⭐',
    hint: '기공·조공·폐기물·보양·공과잡비입니다. 여기는 우리 원가입니다. 타 업체 공개 단가는 손님에게 부르는 값(마진 포함)이라 그대로 넣으면 마진이 두 번 붙습니다. 우리 집 실제 값으로 바꾸세요. 0으로 두면 공과잡비·폐목재는 견적에 넣지 않습니다. 혼합폐기물 값은 톤수·대수 모델과 맞춘 내부값이라 실제 차량 지급액(70~85만)을 넣으면 견적이 크게 흔들립니다 — 실제 차량값은 아래 폐기물 차량 그룹의 2.5톤차 실비에 넣으세요.',
    core: true,
    fields: [
      { path: ['labor', 'demolition'], label: '기공 일당', unit: '만원/일' },
      { path: ['labor', 'helper'], label: '조공 일당', unit: '만원/일' },
      { path: ['waste', 'truckMixed'], label: '혼합폐기물 모델 내부값 (실제 차량값 아님)', unit: '만원/대' },
      { path: ['waste', 'woodTruck'], label: '폐목재 반출', unit: '만원/회' },
      { path: ['site', 'protect'], label: '보양 (1곳)', unit: '만원' },
      { path: ['site', 'overhead'], label: '공과잡비 (현장 1곳)', unit: '만원' },
    ],
  },
  {
    group: '부위별 부분철거 평당 단가',
    icon: '🧱',
    hint: '타 업체 공개 단가는 손님에게 부르는 값(마진 포함)입니다. 우리 원가칸에 그대로 넣지 마세요. 0으로 두면 인원·일수로 계산하고, 평당 값을 넣으면 노무만 그 값으로 바꾸며 폐기물·소모품은 별도 줄로 유지합니다. 공개 단가(2026-12-16 조사)는 천장 0.9만·벽체 1.98만·바닥 1.62만/평 수준이나 폐기물·최소 출동이 빠져 있습니다.',
    fields: [
      { path: ['partial', 'ceiling'], label: '천장 철거', unit: '만원/평' },
      { path: ['partial', 'wall'], label: '벽체·벽지 철거', unit: '만원/평' },
      { path: ['partial', 'floor'], label: '바닥 철거', unit: '만원/평' },
      { path: ['partial', 'kitchen'], label: '주방 철거 추가', unit: '만원/곳' },
    ],
  },
  {
    group: '인건비 — 도배·타일·주방',
    icon: '🏠',
    fields: [
      { path: ['labor', 'wallpaper'], label: '도배 기공', unit: '만원/일' },
      { path: ['labor', 'bathroom'], label: '타일·욕실 기공', unit: '만원/일' },
      { path: ['labor', 'kitchen'], label: '주방 설치 기공', unit: '만원/일' },
    ],
  },
  {
    group: '인건비 — 직종별 기능공',
    icon: '🔧',
    hint: '철거·폐기물·인테리어에 부르는 인부 종류입니다. 그 직종 노무비가 이 일당으로 계산됩니다.',
    fields: [
      { path: ['labor', 'carpenter'], label: '목수 (목공)', unit: '만원/일' },
      { path: ['labor', 'electrician'], label: '전기·조명공', unit: '만원/일' },
      { path: ['labor', 'plumber'], label: '설비·배관공', unit: '만원/일' },
      { path: ['labor', 'plasterer'], label: '미장·방수공', unit: '만원/일' },
      { path: ['labor', 'film'], label: '인테리어 필름공', unit: '만원/일' },
      { path: ['labor', 'floor'], label: '장판·마루공', unit: '만원/일' },
      { path: ['labor', 'window'], label: '창호·샷시공', unit: '만원/일' },
      { path: ['labor', 'painter'], label: '페인트·탄성공', unit: '만원/일' },
      { path: ['labor', 'caulking'], label: '코킹·실리콘공', unit: '만원/일' },
      { path: ['labor', 'repair'], label: '수선·보수 기공', unit: '만원/일' },
      { path: ['labor', 'cleaner'], label: '마무리 청소 인원', unit: '만원/일' },
    ],
  },
  {
    group: '교통비·식비',
    icon: '🚚',
    hint: '현장 거리(km)가 기준을 넘으면 교통비가, 모든 현장에 식비가 연인원(명·일)만큼 자동으로 붙습니다.',
    fields: [
      { path: ['travel', 'baseKm'], label: '기준 거리 (이내는 무료)', unit: 'km' },
      { path: ['travel', 'perWorker'], label: '기준 거리 넘을 때 1인당', unit: '만원/일' },
      { path: ['meal', 'perWorker'], label: '인부 1인당 하루 식비', unit: '만원/일' },
    ],
  },
  {
    group: '폐기물 차량·장비',
    icon: '🚛',
    fields: [
      { path: ['waste', 'truckHeavy'], label: '5톤 중량 (견적)', unit: '만원/대' },
      { path: ['waste', 'truck1'], label: '1톤차 실비', unit: '만원/대' },
      { path: ['waste', 'truck25'], label: '2.5톤차 실비', unit: '만원/대' },
      { path: ['waste', 'perTon'], label: '톤당 운반·처리', unit: '만원/톤' },
      { path: ['waste', 'grapple'], label: '집게차 상차만', unit: '만원/회' },
      { path: ['waste', 'grappleTruck'], label: '집게차량(상차·운반·처리)', unit: '만원/대' },
    ],
  },
  {
    group: '사다리차·부대비용',
    icon: '🪜',
    fields: [
      { path: ['ladder', 'hour'], label: '사다리차 1시간', unit: '만원' },
      { path: ['ladder', 'half'], label: '사다리차 반나절', unit: '만원' },
      { path: ['ladder', 'day'], label: '사다리차 하루', unit: '만원' },
      { path: ['ladder', 'small'], label: '사다리차 소형', unit: '만원/회' },
      { path: ['ladder', 'skyHalf'], label: '고소작업차(스카이) 반나절', unit: '만원' },
      { path: ['elevator'], label: '엘리베이터 사용료', unit: '만원' },
      { path: ['site', 'adminReport'], label: '관리사무소 신고', unit: '만원' },
      { path: ['site', 'materialLift'], label: '자재 올리기', unit: '만원' },
      { path: ['site', 'cleanup'], label: '마무리 청소', unit: '만원' },
    ],
  },
  {
    group: '최소 공사비',
    icon: '📍',
    fields: [
      { path: ['minimumJob'], label: '단품 최소 공사비', unit: '만원' },
      { path: ['minimumDemolitionSmall'], label: '소형 전체·원복 최소(12평 이하)', unit: '만원' },
    ],
  },
  {
    group: '타일·방수·창호·수선 (2026)',
    icon: '🧱',
    fields: [
      { path: ['plaster', 'mortar'], label: '바닥 미장', unit: '만원/㎡' },
      { path: ['tile', 'install'], label: '타일 시공', unit: '만원/㎡' },
      { path: ['tile', 'waterproof'], label: '방수(2회+담수)', unit: '만원/㎡' },
      { path: ['tile', 'demolition'], label: '마감 철거', unit: '만원/㎡' },
      { path: ['window', 'perSqm'], label: '창호(자재+시공)', unit: '만원/㎡' },
      { path: ['repair', 'perSpot'], label: '부분 수선', unit: '만원/개소' },
    ],
  },
  {
    group: '폐기물·인력 지원',
    icon: '🚛',
    fields: [
      { path: ['waste', 'loading'], label: '상차 인부', unit: '만원/일' },
      { path: ['laborSupply', 'charge'], label: '인력 지원 청구', unit: '만원/일' },
      { path: ['laborSupply', 'cost'], label: '인력 지원 원가', unit: '만원/일' },
    ],
  },
  {
    group: '재료 단가 — 우리 매입가',
    icon: '🧾',
    hint: '자재상에 실제로 내는 값입니다. 바꾸면 도배·바닥·욕실·주방·필름 원가에 바로 반영됩니다.',
    fields: [
      { path: ['material', 'silkRoll'], label: '실크 벽지', unit: '만원/롤' },
      { path: ['material', 'paperRoll'], label: '합지 벽지', unit: '만원/롤' },
      { path: ['material', 'floor18'], label: '1.8T 장판', unit: '만원/㎡' },
      { path: ['material', 'floor22'], label: '2.2T 장판', unit: '만원/㎡' },
      { path: ['material', 'floor45'], label: '4.5T 장판', unit: '만원/㎡' },
      { path: ['material', 'floor50'], label: '5.0T 장판', unit: '만원/㎡' },
      { path: ['material', 'decoTile'], label: '데코타일', unit: '만원/㎡' },
      { path: ['material', 'hardWood'], label: '강마루', unit: '만원/㎡' },
      { path: ['material', 'bathTile'], label: '욕실 타일 자재', unit: '만원/칸' },
      { path: ['material', 'fixture'], label: '도기·수전 세트', unit: '만원/칸' },
      { path: ['material', 'sinkPerM'], label: '싱크대(상·하부장)', unit: '만원/m' },
      { path: ['material', 'topPerM'], label: '인조대리석 상판', unit: '만원/m' },
      { path: ['material', 'filmMat'], label: '필름 자재', unit: '만원/㎡' },
      { path: ['plaster', 'material'], label: '몰탈 자재', unit: '만원/㎡' },
      { path: ['tile', 'material'], label: '타일 자재(면적)', unit: '만원/㎡' },
      { path: ['repair', 'material'], label: '수선 자재', unit: '만원/개소' },
    ],
  },
  {
    group: '손해 안 나게 잡기',
    icon: '🛡️',
    fields: [{ path: ['buffer'], label: '예비비(안전 버퍼)', unit: '%' }],
  },
];

// 직종 목록 — 설정 일당과 '인부 종류' 고르기에 같이 쓴다.
export const LABOR_ROLES = [
  { key: 'demolition', label: '철거 기공' },
  { key: 'helper', label: '조공 (보조 인부)' },
  { key: 'wallpaper', label: '도배 기공' },
  { key: 'bathroom', label: '타일·욕실 기공' },
  { key: 'kitchen', label: '주방 설치 기공' },
  { key: 'carpenter', label: '목수 (목공)' },
  { key: 'electrician', label: '전기·조명공' },
  { key: 'plumber', label: '설비·배관공' },
  { key: 'plasterer', label: '미장·방수공' },
  { key: 'film', label: '인테리어 필름공' },
  { key: 'floor', label: '장판·마루공' },
  { key: 'window', label: '창호·샷시공' },
  { key: 'painter', label: '페인트·탄성공' },
  { key: 'caulking', label: '코킹·실리콘공' },
  { key: 'repair', label: '수선·보수 기공' },
  { key: 'cleaner', label: '마무리 청소 인원' },
];

// 1평 = 3.305785㎡ — ㎡ 단가를 평당으로 바꿔 암산 없이 보여준다.
const SQM_PER_PYEONG = 3.305785;
export function perPyeong(perSqm) {
  const v = Number(perSqm) * SQM_PER_PYEONG;
  if (!Number.isFinite(v) || v <= 0) return '0';
  const rounded = Math.round(v * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

// 라운드1351 전수83차 성능 — 단가표 복제는 JSON 직렬화 왕복 대신
// 평범한 객체·배열만 재귀 복제한다(단가표 값은 숫자·문자열뿐이라
// 판정 동일, 매 견적 호출마다 전체 표를 문자열로 만들지 않는다).
export function cloneRates(rates) {
  if (!rates || typeof rates !== 'object') return rates;
  if (Array.isArray(rates)) return rates.map((v) => cloneRates(v));
  const out = {};
  for (const k of Object.keys(rates)) out[k] = cloneRates(rates[k]);
  return out;
}

// 0이면 원가가 붕괴하는 칸 (라운드66 P1-2) — 0 입력은 기본값으로 되돌린다.
// 공과잡비·폐목재·부위 평당처럼 0이 '안 넣음'인 칸은 여기 없다.
export const ZERO_INVALID_RATE_PATHS = new Set([
  'labor.demolition', 'labor.helper', 'labor.wallpaper', 'labor.bathroom', 'labor.kitchen',
  'site.protect', 'waste.truckMixed', 'waste.truck25', 'waste.truck1',
  'material.silkRoll', 'material.paperRoll', 'material.sinkPerM', 'material.fixture', 'material.bathTile',
]);

// 라운드122 단가 상한 — 만원 단위 칸에 원 단위(기공 일당 220000)를 넣으면
// 견적이 폭발한다. 칸마다 현실 상한을 두고, 넘는 값은 받지 않고 기본/기존 값을 지킨다.
const RATE_CAP_OVERRIDES = {
  buffer: 15, // 예비비 % (계산 쪽 상한과 동일)
  'travel.baseKm': 200, 'travel.perWorker': 10, 'meal.perWorker': 10,
  'site.overhead': 500, 'waste.woodTruck': 500,
  'partial.ceiling': 50, 'partial.wall': 50, 'partial.floor': 50, 'partial.kitchen': 200,
  minimumJob: 1000, minimumDemolitionSmall: 2000, elevator: 100,
};
// 라운드1351: 칸별 상한은 기본 단가표에서 정해지는 상수라 경로별로
// 한 번만 계산해 둔다(병합 때마다 기본표를 다시 걷지 않는다).
const rateCapCache1351 = new Map();
export function rateCap(path) {
  const key = (Array.isArray(path) ? path : String(path).split('.')).join('.');
  const hit = rateCapCache1351.get(key);
  if (hit !== undefined) return hit;
  let cap;
  if (RATE_CAP_OVERRIDES[key] !== undefined) cap = RATE_CAP_OVERRIDES[key];
  else if (key.startsWith('labor.') || key.startsWith('laborSupply.')) cap = 100; // 일당 만원
  else cap = Math.max(100, getRate(DEFAULT_RATES, key.split('.'), 0) * 10);
  rateCapCache1351.set(key, cap);
  return cap;
}

// 라운드1351 전수83차 성능 — mergeRates 캐시. computeEstimate 한 번에
// ratesOf가 여러 경로(가격·파싱·현장·양중)에서 불려 단가표 전체를
// 매번 복제·검사하던 것이 프로파일 약 37%였다. 입력(기본표+사용자
// 단가 오버라이드)의 지문이 같으면 병합 결과를 재사용한다. 지문은
// 내용 기반이라 같은 객체를 제자리에서 고쳐도 옛 결과가 새지 않고,
// 반환값은 캐시 원본의 복제본이라 호출 쪽 변형이 다음 호출로
// 오염되지 않는다. 금액·판정은 캐시 도입 전과 동일하다.
const mergeCache1351 = new WeakMap(); // base 객체 -> Map(지문 -> 병합 원본)
const MERGE_CACHE_MAX1351 = 64; // 설정 편집 지문이 쌓이지 않게 상한
const mergeFingerprint1351 = (base, patch) => {
  try {
    const b = base === DEFAULT_RATES ? '' : JSON.stringify(base ?? null);
    const p = patch && typeof patch === 'object' ? JSON.stringify(patch) : 'null';
    return `${b}\n${p}`;
  } catch {
    return null; // 순환 참조 등 지문을 못 만들면 캐시 없이 병합한다
  }
};

export function mergeRates(base, patch) {
  const baseKey = base && typeof base === 'object' ? base : DEFAULT_RATES;
  const fingerprint = mergeFingerprint1351(base, patch);
  let byFingerprint = fingerprint === null ? null : mergeCache1351.get(baseKey);
  if (byFingerprint && byFingerprint.has(fingerprint)) {
    return cloneRates(byFingerprint.get(fingerprint));
  }
  const merged = cloneRates(DEFAULT_RATES);
  const apply = (target, source, prefix = '') => {
    Object.entries(source || {}).forEach(([k, v]) => {
      if (!(k in target)) return; // 단가표에 없는 키(apiKey 등 오염)는 받지 않는다
      const path = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!target[k] || typeof target[k] !== 'object') return;
        apply(target[k], v, path);
      } else if ((typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(Number(v))) {
        // 음수·과대 단가는 기본값을 유지한다 (백업 오염으로 원가가 음수가 되는 경로 차단)
        const n = Number(v);
        if (n === 0 && ZERO_INVALID_RATE_PATHS.has(path)) return;
        if (n >= 0 && n <= rateCap(path)) target[k] = n;
      }
    });
  };
  if (base && typeof base === 'object') apply(merged, base);
  if (patch && typeof patch === 'object') apply(merged, patch);
  if (fingerprint !== null) {
    if (!byFingerprint) { byFingerprint = new Map(); mergeCache1351.set(baseKey, byFingerprint); }
    if (byFingerprint.size >= MERGE_CACHE_MAX1351) byFingerprint.clear();
    byFingerprint.set(fingerprint, merged);
    // 원본은 캐시에만 두고 복제본을 돌려준다 — 반환 객체 변형이
    // 다음 호출로 새는 캐시 오염 차단.
    return cloneRates(merged);
  }
  return merged;
}

export function ratesOf(c) {
  return mergeRates(DEFAULT_RATES, c?.unitPriceSnapshot || {});
}

export function getRate(rates, path, fallback = 0) {
  let cur = rates;
  for (const key of path) {
    if (cur === null || cur === undefined) return fallback;
    cur = cur[key];
  }
  // 편집 중 빈칸('')은 0이 아니라 기본값을 쓴다 (0원 인건비로 견적이 나가지 않게)
  if (cur === '' || cur === null) return fallback;
  const n = Number(cur);
  return Number.isFinite(n) ? n : fallback;
}

// 입력칸에서 쓰는 '가공하지 않은' 값 — 사용자가 다 지운 순간('')을 그대로 돌려준다.
// (예전에는 모든 입력이 즉시 Number(...)||0 으로 바뀌어 0을 지울 수 없었다)
export function rateRaw(rates, path) {
  let cur = rates;
  for (const key of path) {
    if (cur === null || cur === undefined) return '';
    cur = cur[key];
  }
  return cur === undefined || cur === null ? '' : cur;
}

export function setRate(rates, path, value) {
  const next = cloneRates(rates || DEFAULT_RATES);
  let cur = next;
  // 빈칸은 빈칸으로 둔다 — 저장할 때 normalizeRates가 기본값으로 정리한다
  const empty = value === '' || value === null || value === undefined;
  path.forEach((key, i) => {
    if (i === path.length - 1) cur[key] = empty ? '' : Number(value) || 0;
    else {
      if (!cur[key] || typeof cur[key] !== 'object') cur[key] = {};
      cur = cur[key];
    }
  });
  return next;
}

// 기본값과 다른 칸 목록 — 설정 화면 표시와 '이미 만든 현장에도 적용' 판단에 쓴다.
export function diffRateFields(rates) {
  const out = [];
  RATE_FIELDS.forEach((g) => g.fields.forEach((f) => {
    const cur = Number(rateRaw(rates, f.path));
    const def = getRate(DEFAULT_RATES, f.path, 0);
    if (Number.isFinite(cur) && cur !== def) out.push({ ...f, value: cur, defaultValue: def });
  }));
  return out;
}

// 저장 직전 정리 — 비어 있거나 숫자가 아니거나 상한을 넘는 칸은 기본 단가로 되돌린다.
// mergeRates와 같은 규칙을 써서 미리보기 금액과 저장 후 금액이 어긋나지 않게 한다 (라운드122).
export function normalizeRates(rates) {
  return mergeRates(DEFAULT_RATES, rates && typeof rates === 'object' && !Array.isArray(rates) ? rates : {});
}
