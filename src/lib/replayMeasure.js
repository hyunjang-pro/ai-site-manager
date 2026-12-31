// 엔진 replay 측정 하네스 v1 (2026-12-20, 정확도 작업 1단계: 측정 통일)
//
// 목적: 동결 셀 중앙값 기준선(frozenMeasure.js, 51.1%)과 흩어진 백테스트
// (전체철거 holdout 30.8%·시공 원가 33.4%)를 하나의 엔진 재생(replay)
// 측정으로 통일한다. 풀 케이스를 엔진(computeEstimate)에 그대로 넣어
// 점추정 vs 실제 총액 오차를 낸다.
//
// 원칙:
// - 측정 전용이다. 앱 런타임은 이 모듈을 import하지 않는다. 가격·계수·
//   손님 문서 경로를 바꾸지 않는다. 동결셋으로 튜닝하지 않는다(비교 전용).
// - 엔진 계수는 이 풀에서 보정됐으므로 어떤 분할도 진짜 holdout이 아니다.
//   클러스터·지역 분할은 누출 방지와 안정성 확인용이며, in-sample임을
//   결과에 항상 병기한다.
// - 금액 기준을 섞지 않는다. 마진0 공종 소계 행은 엔진 원가
//   (totalDirectCost)와, 그 외 행은 손님가(clientPrice)와 비교한다
//   (matched 기준). 손님가/원가 단일 기준 집계도 함께 낸다.
// - 풀에 없는 정보는 가정으로 채우되 행마다 assumptions에 남긴다.
//   금액에서 역추론한 라벨(폐기물 -2 추정별도)은 입력에 넣지 않는다 —
//   넣으면 오차가 인위적으로 줄어든다.
// - 풀 튜플에 날짜 필드가 없어 시간 분할은 현재 데이터로 불가하다.
//   클러스터 키의 연-월(jj/dm 행만)은 편향된 부분집합이라 분할에 쓰지 않는다.
import { decodePoolRow } from './frozenMeasure.js';
import { composeCase } from './storage.js';
import { computeEstimate } from './pricing.js';

export const REPLAY_HARNESS_VERSION = 'replay-v1';

// 규모 변수가 풀에 없어 구조화 입력이 성립하지 않는 공종.
// 타일·방수는 ㎡, 목공은 m, 전기·설비는 개소, 필름은 ㎡, 창호는 ㎡가
// 엔진 입력인데 풀 size는 아파트 평수다. 복합은 포함 공종 구성이 없다.
export const REPLAY_EXCLUDED_TRADES = {
  tilewaterproof: '규모변수부재(㎡ 미기록)',
  carpentry: '규모변수부재(m 미기록)',
  electric: '규모변수부재(개소 미기록)',
  plumbing: '규모변수부재(개소 미기록)',
  film: '규모변수부재(㎡ 미기록)',
  window: '규모변수부재(㎡ 미기록)',
  combined: '구성미기록(포함 공종 없음)',
};

export function replayGroupOf(row) {
  if (row.trade === 'demolition') {
    return { full: '전체철거', restore: '원복', partial: '부분철거', strip: '뜯기·마감', finish: '뜯기·마감' }[row.scope] || '철거기타';
  }
  return { wallpaper: '도배·장판', bathroom: '욕실', kitchen: '주방' }[row.trade] || row.trade;
}

export const CONSTRUCTION_TRADES = ['wallpaper', 'bathroom', 'kitchen'];

// 풀 행 → 엔진 케이스. mode:
// - structured(기본): 공종·평수·장소·범위·폐기물 기록만 구조화 입력.
//   범위확인(detail=1) 행만 scopeConfirmed=true. 기간·운반·석면 등
//   풀에 없는 식별 축은 미답으로 둔다(실사용 정보량에 가장 가깝다).
// - oracle: 범위확인 여부와 무관하게 scopeConfirmed=true (범위 오라클 상한).
//   폐기물 -2 추정 라벨은 오라클에서도 넣지 않는다(금액 역추론이라 누출).
// - note: 범위확인 행의 범위요약(note)을 notes 텍스트로 투입. 요약은
//   64자로 잘린 품목 나열이라 엔진이 "이 품목만"으로 읽을 수 있다 —
//   텍스트 입력 경로 민감도 확인용이지 대표값이 아니다.
export function poolRowToCase(row, mode = 'structured') {
  const assumptions = [];
  const patch = { notes: '', region: '안동' };
  if (row.trade === 'bathroom') {
    // 풀 size는 아파트 평수, 칸수 미기록 — 1칸 가정
    patch.sizeValue = '1'; patch.sizeUnit = '칸';
    assumptions.push('욕실 1칸 가정(칸수 미기록)');
  } else if (row.trade === 'kitchen') {
    // 풀 size는 아파트 평수, 길이 미기록 — 엔진 기본 3.2m 가정으로 표시
    patch.sizeValue = '3.2'; patch.sizeUnit = 'm'; patch.sizeEstimated = true;
    assumptions.push('주방 3.2m 가정(길이 미기록)');
  } else {
    patch.sizeValue = String(row.size); patch.sizeUnit = '평';
  }
  if (row.trade === 'wallpaper') assumptions.push('도배+장판 동시 가정(범위요약 미투입 시)');
  if (mode === 'note') patch.notes = row.note || '';
  const c = composeCase({ trade: row.trade, patch });
  if (row.place === 'c') c.placeAnswer = 'commercial';
  else if (row.place === 'r') c.placeAnswer = 'residential';
  else assumptions.push('장소 미기록');
  if (row.trade === 'demolition') {
    const scopeKind = { restore: 'restore', partial: 'partial', strip: 'strip', finish: 'finish' }[row.scope] || '';
    c.demolition = {
      ...c.demolition,
      scopeKind,
      scopeConfirmed: mode === 'oracle' ? true : row.detail === true,
      scope: row.scope === 'partial' ? 'partial' : 'restore',
    };
    assumptions.push('기간 미답(풀에 기간 필드 없음)');
    if (row.scope === 'partial') assumptions.push('부분철거 품목 미투입 — 구조화 입력은 평수 전체 뜯기 프로파일로 계산됨');
  }
  c.survey = { ...(c.survey || {}) };
  if (row.waste === 1) c.survey.wasteIncluded = true;
  else if (row.waste === 0) c.survey.wasteExcluded = true;
  else if (row.waste === -2) assumptions.push('폐기물 추정별도(-2) 미투입(금액 역추론 라벨)');
  return { caseObj: c, assumptions };
}

// 같은 입력 서명은 한 번만 계산한다(욕실·주방 가정 행 등 중복이 많다).
// 서명은 케이스에서 가격에 닿는 필드만으로 만든다.
function caseSignature(c) {
  return JSON.stringify([
    c.trade, c.sizeValue, c.sizeUnit, c.sizeEstimated === true,
    c.placeAnswer || '', c.notes || '',
    c.demolition?.scopeKind || '', c.demolition?.scopeConfirmed === true, c.demolition?.scope || '',
    c.survey?.wasteIncluded === true, c.survey?.wasteExcluded === true,
  ]);
}

export function replayPool(poolRows, { mode = 'structured', frozenIds = [], cache = new Map() } = {}) {
  const frozen = new Set(frozenIds);
  const cacheStart = cache.size;
  const results = [];
  const excluded = [];
  for (const raw of poolRows || []) {
    const row = decodePoolRow(raw);
    if (REPLAY_EXCLUDED_TRADES[row.trade]) {
      excluded.push({ id: row.id, trade: row.trade, reason: REPLAY_EXCLUDED_TRADES[row.trade] });
      continue;
    }
    if (!(row.size > 0) && row.trade !== 'bathroom' && row.trade !== 'kitchen') {
      excluded.push({ id: row.id, trade: row.trade, reason: '평수 없음' });
      continue;
    }
    if (!(row.amount > 0)) {
      excluded.push({ id: row.id, trade: row.trade, reason: '금액 없음' });
      continue;
    }
    if (mode === 'note' && !row.detail) {
      excluded.push({ id: row.id, trade: row.trade, reason: '범위요약 없음(범위미기록 행)' });
      continue;
    }
    const { caseObj, assumptions } = poolRowToCase(row, mode);
    const sig = caseSignature(caseObj);
    if (!cache.has(sig)) {
      const e = computeEstimate(caseObj);
      cache.set(sig, {
        predClient: e.clientPrice,
        predCost: Math.round(e.totalDirectCost),
        interval: {
          typicalLow: e.interval.typicalLow, typicalHigh: e.interval.typicalHigh,
          wideLow: e.interval.wideLow, wideHigh: e.interval.wideHigh,
        },
        identifyComplete: e.identifyComplete,
        identifyMissing: [...(e.identifyMissing || [])],
        demolitionKind: e.demolitionKind || '',
      });
    }
    const pred = cache.get(sig);
    results.push({
      id: row.id, trade: row.trade, scope: row.scope, group: replayGroupOf(row),
      size: row.size, amount: row.amount, grade: row.grade, region: row.region,
      place: row.place, waste: row.waste, subsidy: row.subsidy, detail: row.detail,
      cluster: row.cluster, margin0: row.margin0, frozen: frozen.has(row.id),
      actualBasis: row.margin0 ? 'cost' : 'client',
      ...pred, assumptions,
    });
  }
  return { mode, results, excluded, uniqueInputs: cache.size - cacheStart };
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct1 = (x) => (x === null || x === undefined ? null : +(x * 100).toFixed(1));

// 3층 지표: ① 점추정 오차(MAPE·bias·±30% 적중) ② 구간 커버리지
// (보통 P25~P75 / 넓은 P10~P90, 손님가 기준 행만 — 구간이 손님가
// 중심이라 마진0 원가 행에 대면 기준이 어긋난다) ③ 과소율(적자 프록시:
// 과소 비율·30% 초과 과소·과소 2배 가중 wMAPE).
// basis: matched(행별 금액 기준 일치) | client(전부 손님가) | cost(전부 원가)
export function summarizeReplay(results, basis = 'matched') {
  const list = (results || []).filter((r) => r.amount > 0);
  if (!list.length) {
    return { n: 0, mape: null, biasMean: null, biasMedian: null, hit30: null, underShare: null, under30: null, over30: null, wmape2: null, coverageTypical: null, coverageWide: null, coverageN: 0, identifyCompleteN: 0 };
  }
  const errs = list.map((r) => {
    const pred = basis === 'client' ? r.predClient : basis === 'cost' ? r.predCost : (r.margin0 ? r.predCost : r.predClient);
    return (pred - r.amount) / r.amount;
  });
  const covRows = list.filter((r) => !r.margin0 && r.interval);
  return {
    n: list.length,
    mape: pct1(errs.reduce((s, e) => s + Math.abs(e), 0) / errs.length),
    biasMean: pct1(errs.reduce((s, e) => s + e, 0) / errs.length),
    biasMedian: pct1(median(errs)),
    hit30: pct1(errs.filter((e) => Math.abs(e) <= 0.3).length / errs.length),
    underShare: pct1(errs.filter((e) => e < 0).length / errs.length),
    under30: pct1(errs.filter((e) => e < -0.3).length / errs.length),
    over30: pct1(errs.filter((e) => e > 0.3).length / errs.length),
    wmape2: pct1(errs.reduce((s, e) => s + Math.abs(e) * (e < 0 ? 2 : 1), 0) / errs.length),
    coverageTypical: covRows.length ? pct1(covRows.filter((r) => r.amount >= r.interval.typicalLow && r.amount <= r.interval.typicalHigh).length / covRows.length) : null,
    coverageWide: covRows.length ? pct1(covRows.filter((r) => r.amount >= r.interval.wideLow && r.amount <= r.interval.wideHigh).length / covRows.length) : null,
    coverageN: covRows.length,
    identifyCompleteN: list.filter((r) => r.identifyComplete).length,
  };
}

export function groupReplay(results, keyFn) {
  const map = new Map();
  for (const r of results || []) {
    const k = keyFn(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return map;
}

// 클러스터 단위 분할: 같은 현장(cluster) 행은 같은 fold에 둔다.
// 클러스터 없는 행은 자기 id가 클러스터다(업체·단지 중복은 풀에
// 업체 식별자가 없어 이 이상 막을 수 없다 — 한계로 명시).
export function clusterKeyOf(row) {
  return row.cluster || row.id;
}
export function clusterFoldOf(row, folds = 4) {
  const s = String(clusterKeyOf(row));
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % folds;
}

export function regionGroupOf(row) {
  const head = String(row.region || '').split(/\s+/)[0];
  if (['서울', '경기', '인천'].includes(head)) return '수도권';
  if (['경북', '대구'].includes(head)) return '경북·대구';
  if (!head || head === '여러') return '지역미기록·복수';
  return '기타지역';
}

// 동결 메타(동결 시점 스냅샷)와 현재 풀의 어긋남을 수치로 낸다.
// 메타를 현재 값으로 덮어쓰지 않는다 — 동결셋 정의가 고정돼 있어야
// 라운드 간 비교가 성립하고, 풀 성장은 drift로 드러나야 한다.
export function frozenMetaDrift(poolRows, poolMeta, frozenMeta, frozenIds) {
  const rows = (poolRows || []).map(decodePoolRow);
  const frozen = new Set(frozenIds);
  const eligible = rows.filter((r) => r.detail && r.size > 0 && (r.place === 'c' || r.place === 'r'));
  const atFreeze = frozenMeta.poolAtFreeze || frozenMeta.pool || {};
  return {
    poolAtFreeze: atFreeze,
    poolNow: poolMeta,
    collectedDelta: (poolMeta?.collected ?? null) !== null && atFreeze.collected !== undefined ? poolMeta.collected - atFreeze.collected : null,
    embeddedDelta: (poolMeta?.embedded ?? null) !== null && atFreeze.embedded !== undefined ? poolMeta.embedded - atFreeze.embedded : null,
    detailDelta: (poolMeta?.detail ?? null) !== null && atFreeze.detail !== undefined ? poolMeta.detail - atFreeze.detail : null,
    eligibleAtFreeze: frozenMeta.eligibleRows ?? null,
    eligibleNow: eligible.length,
    eligibleMargin0Now: eligible.filter((r) => r.margin0).length,
    eligibleCustomerNow: eligible.filter((r) => !r.margin0).length,
    frozenIdsInPool: rows.filter((r) => frozen.has(r.id)).length,
    frozenIdsEligibleNow: eligible.filter((r) => frozen.has(r.id)).length,
    frozenRows: frozenIds.length,
  };
}

// ── 병기(섀도/참고) 지표 (2026-12-23, 정확도 회의 결론 착수 축) ──
// 대표 지표(structured·부분철거 제외) 정의는 바꾸지 않는다. 아래는 전부
// 대표 옆에 나란히 읽는 참고값이며, 대표 편입·가격 반영은 Don 결정이다.
// 정의 출처: accuracy-plan-data-2026-12-23.md §1~5 섀도 스크립트와 동일 규칙.
export const SHADOW_NOTE = '섀도/참고 — 대표 아님';

// combined 구성 복원: 품목태그→subScopes 매핑 + 범위요약의 공정 언급.
// 가구·시스템에어컨 등 엔진 미지원 항목은 복원되지 않아 과소가 남는다.
const COMBINED_TAG_SCOPES = {
  bathroom: 'bathroom', kitchen: 'kitchen', sink: 'kitchen', wallpaper: 'wallpaper',
  floor: 'floor', window: 'window', tile: 'tilewaterproof', lighting: 'electric',
  partition: 'carpentry', molding: 'carpentry', door: 'carpentry', shoecabinet: 'entrance',
  builtin: 'carpentry', furniture: 'carpentry', ceiling: 'carpentry',
  bathtub: 'bathroom', showerbooth: 'bathroom',
};
function combinedScopesOf(row) {
  const s = new Set();
  (row.tags || []).forEach((t) => { if (COMBINED_TAG_SCOPES[t]) s.add(COMBINED_TAG_SCOPES[t]); });
  const note = row.note || '';
  if (/철거/.test(note) && !/철거[^.]*?(미기록|미명시|명시 없음)/.test(note) && !/철거·폐기물 명시 없음/.test(note)) s.add('demolition');
  if (/설비/.test(note)) s.add('plumbing');
  if (/전기/.test(note)) s.add('electric');
  if (/목공/.test(note)) s.add('carpentry');
  if (/필름/.test(note) && !/필름만/.test(note)) s.add('film');
  if (/도장/.test(note)) s.add('paint');
  return [...s];
}
export function combinedShadowRows(poolRows) {
  return (poolRows || []).map(decodePoolRow)
    .filter((r) => r.trade === 'combined' && r.size > 0 && r.amount > 0)
    .map((r) => {
      const c = composeCase({ trade: 'combined', patch: { notes: '', region: '안동', sizeValue: String(r.size), sizeUnit: '평' } });
      c.subScopes = combinedScopesOf(r);
      c.fullInterior = true;
      if (r.place === 'c') c.placeAnswer = 'commercial';
      else if (r.place === 'r') c.placeAnswer = 'residential';
      if (r.waste === 1) c.survey = { ...(c.survey || {}), wasteIncluded: true };
      const e = computeEstimate(c);
      return {
        id: r.id, trade: r.trade, scope: r.scope, group: '복합(combined)', size: r.size,
        amount: r.amount, detail: r.detail, cluster: r.cluster, margin0: false,
        predClient: e.clientPrice, predCost: Math.round(e.totalDirectCost),
        interval: null, identifyComplete: e.identifyComplete,
        assumptions: ['태그·범위요약으로 subScopes 복원', 'fullInterior 적용'],
      };
    });
}

// 부분 범위 라벨: 전체 공종으로 계산되지만 실제는 부분 교체/범위인 행.
// 사후 제외는 체리피킹이 될 수 있어 사전등록 전에는 참고 병기만 한다.
export const PARTIAL_SCOPE_LABEL_RE = /부분\s*(교체|범위|시공)|도기만|상판만|전체가 아니|전체[^.]*금액이 아니/;

// 시공 셀 중앙비율 계수의 ^0.25 부분교정(클러스터 fold CV).
// 계수는 학습 fold에서만 구한다. 가격 반영이 아니라 과소 방어 거래의 참고값.
function alpha025Rows(repr) {
  const predOf = (r) => (r.margin0 ? r.predCost : r.predClient);
  const constr = repr.filter((r) => CONSTRUCTION_TRADES.includes(r.trade));
  const factorOf = new Map();
  for (let f = 0; f < 4; f += 1) {
    const train = constr.filter((r) => clusterFoldOf(r) !== f);
    const byGroup = groupReplay(train, (r) => r.group);
    for (const r of constr.filter((x) => clusterFoldOf(x) === f)) {
      const cell = byGroup.get(r.group) || [];
      const ratio = cell.length ? median(cell.map((x) => x.amount / predOf(x))) : 1;
      factorOf.set(r.id, Math.pow(ratio, 0.25));
    }
  }
  return repr.map((r) => {
    const k = factorOf.get(r.id) || 1;
    return k === 1 ? r : { ...r, predClient: r.predClient * k, predCost: r.predCost * k };
  });
}

// ── 6. 폐기물 라벨 자격화 섀도 (2026-12-23, 정확도 착수 7탄) ──
// 배경: 6탄에서 폐기물 완전 제거조차 대표 MAPE가 개선됐다(44.0→42.0%) —
// 실제 금액에 폐기물이 온전히 안 들어간 라벨 혼합 신호. 재보정보다 라벨
// 자격화가 먼저다. 가격 계수·대표 정의는 바꾸지 않고 섀도/병기만 한다.
// 라벨 인코딩(referencePool.js 머리말): 1 포함 명시 / 0 별도 명시 /
// -1 미기록 / -2 추정별도(저가 산술로 금액에서 역추론한 재라벨).
// 현행 엔진은 -1·-2를 포함으로 계산한다(wasteExcluded일 때만 제외).
//
// 【사전 정의 — 결과 보기 전 고정, 사후 선택 금지】
// 대상: 대표 철거 행 중 전체철거+원복(뜯기·마감 제외).
// 반사실 예측: 같은 행을 폐기물 포함 입력(predIncl)/별도 입력(predExcl)
// 으로 각각 엔진 재계산한 matched 예측. Delta=predIncl-predExcl.
// 의심 기준(전부 반올림 임계값, 이 작업에서 라벨별 수치를 보기 전에 고정):
// - 기준A(금액수준): waste∈{1,-1}이고 amount<=predExcl
//   (금액이 폐기물 없는 수준 이하 — 포함 라벨이면 폐기물 몫이 안 보임)
// - 기준B(잔액): waste∈{1,-1}이고 amount-Delta<=0.5*predExcl
//   (폐기물 몫을 빼면 남는 비폐기물 금액이 제외 예측의 절반 이하).
//   Delta가 큰 행에서는 기준A 없이 기준B만 성립할 수 있어 두 기준은
//   포함 관계가 아니다 — 사후에 중첩으로 고치지 않고 교집합을 병기한다.
// - 산술기준: waste=1이고 모델 폐기물 원가(predCostIncl-predCostExcl)
//   >=0.5*amount (예측 오차와 무관하게 총액 절반이 폐기물인 산술)
// - 별도(0) 대칭 진단: amount>=predIncl (제외/재라벨 대상 아님, 규모만)
// 기준을 결과에 맞춰 바꾸지 않는다. 기준A/B는 예측 오차를 쓰므로
// 제외 시 MAPE 개선은 기계적 성분이 있다 — 무작위 제외·최악오차 제외
// 벤치마크와 나란히 읽어야 하며, 제외/재라벨을 대표에 반영하는 것은
// Don 결정이다. -2 재라벨은 금액 역추론 라벨이라 누출이며 상한 참고다.
export const WASTE_LABEL_CRITERIA = {
  targetGroups: ['전체철거', '원복'],
  critA: 'waste∈{1,-1} & amount<=predExcl',
  critB: 'waste∈{1,-1} & amount-Delta<=0.5*predExcl',
  arithmetic: 'waste=1 & (predCostIncl-predCostExcl)>=0.5*amount',
  separateDiagnostic: 'waste=0 & amount>=predIncl',
  preregistered: '2026-12-23 라벨별 수치 산출 전 고정 — 사후 선택 금지',
};
export const WASTE_LABEL_NAMES = { 1: '포함 명시(1)', 0: '별도 명시(0)', '-1': '미기록(-1)', '-2': '추정별도(-2)' };

export function wasteLabelShadow(poolRows, structuredResults) {
  const repr = (structuredResults || []).filter((r) => r.group !== '부분철거');
  const target = repr.filter((r) => WASTE_LABEL_CRITERIA.targetGroups.includes(r.group));
  const poolById = new Map((poolRows || []).map(decodePoolRow).map((r) => [r.id, r]));
  // 반사실 예측(포함/별도 입력) — 고유 입력 서명 단위 캐시
  const cfCache = new Map();
  const counterfactual = (r, excluded) => {
    const { caseObj } = poolRowToCase(poolById.get(r.id), 'structured');
    caseObj.survey = { ...(caseObj.survey || {}), wasteIncluded: !excluded, wasteExcluded: excluded };
    const sig = `${caseSignature(caseObj)}|${excluded ? 'excl' : 'incl'}`;
    if (!cfCache.has(sig)) {
      const e = computeEstimate(caseObj);
      cfCache.set(sig, { predClient: e.clientPrice, predCost: Math.round(e.totalDirectCost) });
    }
    return cfCache.get(sig);
  };
  const matched = (r, p) => (r.margin0 ? p.predCost : p.predClient);
  const rows = target.map((r) => {
    const incl = counterfactual(r, false);
    const excl = counterfactual(r, true);
    const predIncl = matched(r, incl);
    const predExcl = matched(r, excl);
    const delta = predIncl - predExcl;
    const wasteCost = incl.predCost - excl.predCost;
    return {
      ...r, incl, excl, predIncl, predExcl, delta, wasteCost,
      critA: (r.waste === 1 || r.waste === -1) && r.amount <= predExcl,
      critB: (r.waste === 1 || r.waste === -1) && r.amount - delta <= 0.5 * predExcl,
      arithmetic: r.waste === 1 && wasteCost >= 0.5 * r.amount,
      separateDiag: r.waste === 0 && r.amount >= predIncl,
    };
  });
  // 현행 예측 복제 확인: waste=0이면 별도 입력, 그 외 포함 입력과 같아야 한다
  const baseMismatch = rows.filter((r) => Math.abs(matched(r, r) - (r.waste === 0 ? r.predExcl : r.predIncl)) > 0.51).length;
  const byLabel = {};
  for (const w of [1, 0, -1, -2]) byLabel[w] = summarizeReplay(rows.filter((r) => r.waste === w));
  const byGroupLabel = {};
  for (const g of WASTE_LABEL_CRITERIA.targetGroups) {
    byGroupLabel[g] = {};
    for (const w of [1, 0, -1, -2]) byGroupLabel[g][w] = summarizeReplay(rows.filter((r) => r.group === g && r.waste === w));
  }
  const suspect = {};
  for (const k of ['critA', 'critB', 'arithmetic', 'separateDiag']) {
    const hit = rows.filter((r) => r[k]);
    suspect[k] = {
      n: hit.length, ids: hit.map((r) => r.id),
      byLabel: Object.fromEntries([1, 0, -1, -2].map((w) => [w, hit.filter((r) => r.waste === w).length])),
      byGroup: Object.fromEntries(WASTE_LABEL_CRITERIA.targetGroups.map((g) => [g, hit.filter((r) => r.group === g).length])),
      summary: summarizeReplay(hit),
      // 재라벨(별도 입력) 후에도 남는 오차 — 폐기물 몫으로 설명되는 몫과
      // 범위 등 다른 원인으로 남는 몫을 가른다.
      relabeledSummary: summarizeReplay(hit.map((r) => ({ ...r, predClient: r.excl.predClient, predCost: r.excl.predCost }))),
    };
  }
  // 섀도 시나리오: 대표 전체에 제외/재라벨(별도 입력으로 교체) 적용
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const relabeled = (ids, toExcluded = true) => {
    const set = new Set(ids);
    return repr.map((r) => {
      if (!set.has(r.id)) return r;
      const src = rowById.get(r.id);
      const p = toExcluded ? src.excl : src.incl;
      return { ...r, predClient: p.predClient, predCost: p.predCost };
    });
  };
  const excludedFrom = (ids) => { const set = new Set(ids); return repr.filter((r) => !set.has(r.id)); };
  const idsOf = (fn) => rows.filter(fn).map((r) => r.id);
  const scenarioDefs = {
    baseRepr: repr,
    baseTarget: target,
    excludeCritA: excludedFrom(suspect.critA.ids),
    relabelCritA: relabeled(suspect.critA.ids),
    excludeCritB: excludedFrom(suspect.critB.ids),
    relabelCritB: relabeled(suspect.critB.ids),
    excludeArithmetic: excludedFrom(suspect.arithmetic.ids),
    relabelArithmetic: relabeled(suspect.arithmetic.ids),
    excludeMinus2: excludedFrom(idsOf((r) => r.waste === -2)),
    relabelMinus2: relabeled(idsOf((r) => r.waste === -2)),
    excludeUnknown: excludedFrom(idsOf((r) => r.waste === -1 || r.waste === -2)),
    relabelUnknown: relabeled(idsOf((r) => r.waste === -1 || r.waste === -2)),
  };
  const scenarios = Object.fromEntries(Object.entries(scenarioDefs).map(([k, v]) => [k, summarizeReplay(v)]));
  // 기계적 개선 벤치마크: 기준A n건을 대상 행에서 무작위 제외(고정 시드
  // LCG 2000회)했을 때와 최악오차 n건 제외했을 때의 대표 MAPE 분포.
  const errOf = (r) => Math.abs(matched(r, r) - r.amount) / r.amount;
  const reprErrSum = repr.reduce((s, r) => s + errOf(r), 0);
  const mapeAfterExclude = (ids) => {
    const set = new Set(ids);
    const rest = repr.filter((r) => !set.has(r.id));
    return +(100 * rest.reduce((s, r) => s + errOf(r), 0) / rest.length).toFixed(1);
  };
  let seed = 20261223;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const k = suspect.critA.n;
  const randomMapes = [];
  for (let i = 0; i < 2000 && k > 0; i += 1) {
    const idx = rows.map((_, j) => j);
    for (let j = 0; j < k; j += 1) { const m = j + Math.floor(rand() * (idx.length - j)); [idx[j], idx[m]] = [idx[m], idx[j]]; }
    randomMapes.push(mapeAfterExclude(idx.slice(0, k).map((j) => rows[j].id)));
  }
  randomMapes.sort((a, b) => a - b);
  const worstIds = [...rows].sort((a, b) => errOf(b) - errOf(a)).slice(0, k).map((r) => r.id);
  // 재라벨 벤치마크: 기준A 행 재라벨 개선도 오차 선택의 기계적 성분이
  // 있어, 무작위 k건 재라벨(별도 입력) 시 대표 MAPE 분포와 나란히 읽는다.
  const errExclOf = (r) => Math.abs(r.predExcl - r.amount) / r.amount;
  const randomRelabelMapes = [];
  for (let i = 0; i < 2000 && k > 0; i += 1) {
    const idx = rows.map((_, j) => j);
    for (let j = 0; j < k; j += 1) { const m = j + Math.floor(rand() * (idx.length - j)); [idx[j], idx[m]] = [idx[m], idx[j]]; }
    const picked = idx.slice(0, k).map((j) => rows[j]);
    const sum = reprErrSum - picked.reduce((t, r) => t + errOf(r), 0) + picked.reduce((t, r) => t + errExclOf(r), 0);
    randomRelabelMapes.push(+(100 * sum / repr.length).toFixed(1));
  }
  randomRelabelMapes.sort((a, b) => a - b);
  const benchmark = {
    k, draws: randomMapes.length,
    randomExcludeMape: randomMapes.length ? {
      p10: randomMapes[Math.floor(0.1 * randomMapes.length)],
      median: randomMapes[Math.floor(0.5 * randomMapes.length)],
      p90: randomMapes[Math.floor(0.9 * randomMapes.length)],
    } : null,
    worstExcludeMape: k ? mapeAfterExclude(worstIds) : null,
    randomRelabelMape: randomRelabelMapes.length ? {
      p10: randomRelabelMapes[Math.floor(0.1 * randomRelabelMapes.length)],
      median: randomRelabelMapes[Math.floor(0.5 * randomRelabelMapes.length)],
      p90: randomRelabelMapes[Math.floor(0.9 * randomRelabelMapes.length)],
    } : null,
    reprErrSum: +reprErrSum.toFixed(3),
  };
  const overlap = {
    critAandB: rows.filter((r) => r.critA && r.critB).length,
    critAandArithmetic: rows.filter((r) => r.critA && r.arithmetic).length,
    critBandArithmetic: rows.filter((r) => r.critB && r.arithmetic).length,
    anySuspect: rows.filter((r) => r.critA || r.critB || r.arithmetic).length,
  };
  return {
    criteria: WASTE_LABEL_CRITERIA, targetN: target.length, reprN: repr.length,
    baseMismatch, byLabel, byGroupLabel, suspect, overlap, scenarios, benchmark,
    rows: rows.map((r) => ({
      id: r.id, group: r.group, waste: r.waste, size: r.size, amount: r.amount,
      predIncl: r.predIncl, predExcl: r.predExcl, delta: r.delta, wasteCost: r.wasteCost,
      critA: r.critA, critB: r.critB, arithmetic: r.arithmetic, separateDiag: r.separateDiag,
    })),
  };
}

export function shadowSlices(poolRows, structuredResults, noteResults) {
  const repr = (structuredResults || []).filter((r) => r.group !== '부분철거');
  const noteById = new Map((poolRows || []).map(decodePoolRow).map((r) => [r.id, r.note || '']));
  const combined = combinedShadowRows(poolRows);
  const combinedFullScope = combined.filter((r) => r.scope !== 'partial');
  const partialNote = (noteResults || []).filter((r) => r.group === '부분철거');
  const flagged = repr.filter((r) => PARTIAL_SCOPE_LABEL_RE.test(noteById.get(r.id) || ''));
  const flaggedIds = new Set(flagged.map((r) => r.id));
  const slices = {};
  const add = (name, rows, basis) => { slices[name] = { ...summarizeReplay(rows, basis), shadow: true, note: SHADOW_NOTE }; };
  // 1. combined 자격화 섀도 (fullInterior 적용, 대표와 나란히)
  add('대표(structured·부분 제외) 기준선', repr);
  add('combined 구성미기록 fullInterior', combined);
  add('combined 중 전체범위 행만 fullInterior', combinedFullScope);
  add('대표+combined 편입 시', [...repr, ...combined]);
  // 2. 부분철거 섀도 (note 투입·범위확인 행만)
  add('부분철거 note투입(범위확인)', partialNote);
  // 3. 부분 범위 라벨 플래그 (사전등록 전 참고)
  add('부분범위 라벨 행(사전등록 전 참고)', flagged);
  add('대표에서 부분범위 라벨 제외(사전등록 전 참고)', repr.filter((r) => !flaggedIds.has(r.id)));
  // 4. 마진0/손님가 분리 (대표 전체 + 시공 셀×기준)
  add('대표 마진0 행(원가기준)', repr.filter((r) => r.margin0));
  add('대표 손님가 행', repr.filter((r) => !r.margin0));
  for (const g of ['도배·장판', '욕실', '주방']) {
    add(`시공 ${g} 마진0 행(원가기준)`, repr.filter((r) => r.group === g && r.margin0));
    add(`시공 ${g} 손님가 행`, repr.filter((r) => r.group === g && !r.margin0));
  }
  // 5. 계수^0.25 부분교정 섀도 (시공 셀·클러스터 CV)
  add('대표+시공 계수^0.25 부분교정(CV)', alpha025Rows(repr));
  // 6. 폐기물 라벨 자격화 (사전 정의 기준, 위 WASTE_LABEL_CRITERIA 참조)
  const wasteLabel = wasteLabelShadow(poolRows, structuredResults);
  const addSummary = (name, summary) => { slices[name] = { ...summary, shadow: true, note: SHADOW_NOTE }; };
  for (const w of [1, 0, -1, -2]) addSummary(`폐기물 라벨 ${WASTE_LABEL_NAMES[w]}(전체·원복)`, wasteLabel.byLabel[w]);
  addSummary('폐기물 라벨 의심 기준A 행(전체·원복)', wasteLabel.suspect.critA.summary);
  addSummary('대표에서 라벨 의심 기준A 제외', wasteLabel.scenarios.excludeCritA);
  addSummary('대표 라벨 의심 기준A 재라벨(별도 입력)', wasteLabel.scenarios.relabelCritA);
  addSummary('대표에서 라벨 의심 기준B 제외', wasteLabel.scenarios.excludeCritB);
  addSummary('대표 라벨 의심 기준B 재라벨(별도 입력)', wasteLabel.scenarios.relabelCritB);
  addSummary('대표 추정별도(-2) 재라벨(누출 주의)', wasteLabel.scenarios.relabelMinus2);
  addSummary('대표 미기록·추정별도 별도 입력', wasteLabel.scenarios.relabelUnknown);
  return {
    note: SHADOW_NOTE,
    partialScopeLabel: { flaggedN: flagged.length, flaggedIds: flagged.map((r) => r.id) },
    wasteLabel,
    slices,
  };
}
