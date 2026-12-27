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
