// 폐기물 동시 재보정 섀도/CV 검증 (2026-12-23, 정확도 착수 6탄)
//
// 배경: 폐기물 모델은 톤수 과다 × 차량 단가 과소(truckMixed 35만 vs 2.5톤
// 실비 75만)의 상쇄 플러그다. 단독 단가 인상은 기각됐고, 동시 재보정
// (톤수 계수·차량 단가·고정 오프셋)은 섀도/CV로 먼저 검증한다.
// 이 스크립트는 측정 전용이다 — 가격 파일·계수를 바꾸지 않고, 대표 지표
// 정의(structured·부분철거 제외)도 바꾸지 않는다. 적용 여부는 Don 결정.
//
// 섀도 방식(동등 변환): 폐기물 파라미터는 폐기물 총액 W(만원)를 통해서만
// 원가·손님가에 닿는다. 그래서 대수를 직접 입력(c.waste.trucks)하지 않고
// unitPriceSnapshot의 차량 단가를 W/기준대수로 바꿔 W만 바꾼다.
// - 대수를 명시 입력하면 식별 완료로 읽혀 마진이 움직인다(실측: 같은 W에서
//   손님가 300→308만). 실제 적용 시 대수 표시·식별 경로와 분리해야 한다.
// - 탐색은 케이스별 W→(원가,손님가) 응답을 25만 간격으로 샘플링해 선형
//   보간한 근사로 하고, 보고 수치는 최적 파라미터를 엔진으로 정확히
//   재계산한 값이다. 근사/정확 차이를 함께 낸다.
// - 폐기물 제외(waste=0) 행은 W=0 고정이라 파라미터가 닿지 않는다.
//   폐기물 미기록(-1)·추정별도(-2) 행은 현행 엔진처럼 포함으로 계산된다.
//
// CV: clusterFoldOf 4-fold. fold마다 학습 행에서만 그리드 탐색해 테스트
// fold에 적용한다. 엔진 계수가 이 풀에서 보정됐으므로 진짜 holdout이
// 아니며, 같은 현장 누출만 막는다(업체 중복은 못 막음).
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import { replayPool, clusterFoldOf } from '../src/lib/replayMeasure.js';
import { poolRowToCase } from '../src/lib/replayMeasure.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { compositionWaste } from '../src/lib/waste.js';

const med = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (x) => (x == null ? null : +(x * 100).toFixed(1));
const predOf = (r) => (r.margin0 ? r.predCost : r.predClient);

export function summ(rows, predFn = predOf) {
  if (!rows.length) return { n: 0 };
  const e = rows.map((r) => (predFn(r) - r.amount) / r.amount);
  return {
    n: rows.length,
    mape: pct(e.reduce((s, x) => s + Math.abs(x), 0) / e.length),
    biasMed: pct(med(e)),
    under30: pct(e.filter((x) => x < -0.3).length / e.length),
    wmape2: pct(e.reduce((s, x) => s + Math.abs(x) * (x < 0 ? 2 : 1), 0) / e.length),
  };
}

// 현행 엔진의 폐기물 범위 선택 복제 (notes 없는 structured replay 기준):
// finish→finish, strip+범위확인→strip, 그 외(full/restore/strip미확인)→restore.
function wasteScopeOf(r) {
  if (r.scope === 'finish') return 'finish';
  if (r.scope === 'strip' && r.detail) return 'strip';
  return 'restore';
}
const trucksOf = (tons) => (tons <= 0.8 ? 1 : Math.max(1, Math.ceil(tons / 2.5)));

// 파라미터 {tf: 톤수 계수, unit: 혼합차량 단가(만), offset: 고정 오프셋(만)}
// 반차 단가는 현행 비율(26/35)로 unit에 연동한다.
export function wasteTotalOf(row, { tf, unit, offset }) {
  if (row.waste === 0) return 0;
  const tons = +(row.tons0 * tf).toFixed(1);
  const unitEff = tons <= 0.8 ? Math.round((unit * 26) / 35) : unit;
  return trucksOf(tons) * unitEff + offset;
}

export const GRID = {
  tf: Array.from({ length: 23 }, (_, i) => +(0.1 + i * 0.05).toFixed(2)),
  unit: Array.from({ length: 15 }, (_, i) => 15 + i * 5),
  offset: [0, 10, 20, 30, 40],
};

export function runWasteShadow() {
  const { results } = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() });
  const repr = results.filter((r) => r.group !== '부분철거');
  const demo = repr.filter((r) => r.trade === 'demolition');
  const constr = repr.filter((r) => r.trade !== 'demolition');
  const poolById = new Map(POOL_ROWS.map(decodePoolRow).map((r) => [r.id, r]));
  for (const r of demo) {
    r.tons0 = compositionWaste(wasteScopeOf(r), r.size).tons;
    r.trucks0 = trucksOf(r.tons0);
    r.w0 = r.waste === 0 ? 0 : r.trucks0 * (r.tons0 <= 0.8 ? 26 : 35);
  }

  // 케이스별 W 응답 샘플링 (고유 입력 단위)
  const sigOf = (r) => [r.scope, r.detail ? 1 : 0, r.size, r.place || '', r.waste].join('|');
  const bySig = new Map();
  for (const r of demo) { if (!bySig.has(sigOf(r))) bySig.set(sigOf(r), []); bySig.get(sigOf(r)).push(r); }
  const wMaxOf = (rows) => Math.max(...rows.map((r) => wasteTotalOf(r, { tf: 1.2, unit: 85, offset: 40 })));
  const response = new Map(); // sig -> [{w,cost,client}]
  let engineCalls = 0;
  const exactCache = new Map();
  const exactPred = (r, W) => {
    const ck = `${sigOf(r)}|${W}`;
    if (exactCache.has(ck)) return exactCache.get(ck);
    const { caseObj } = poolRowToCase(poolById.get(r.id), 'structured');
    if (r.waste !== 0 && r.trucks0 > 0) {
      const unit = W / r.trucks0;
      caseObj.unitPriceSnapshot = { waste: { truckMixed: unit, truckHalf: unit, woodTruck: 0 } };
    }
    const e = computeEstimate(caseObj); engineCalls += 1;
    const out = { cost: Math.round(e.totalDirectCost), client: e.clientPrice };
    exactCache.set(ck, out);
    return out;
  };
  for (const [sig, rows] of bySig) {
    const wMax = wMaxOf(rows);
    const step = wMax > 400 ? 50 : 25;
    const ws = new Set([0, rows[0].w0]);
    for (let w = 0; w <= wMax; w += step) ws.add(w);
    ws.add(wMax);
    response.set(sig, [...ws].sort((a, b) => a - b).map((w) => ({ w, ...exactPred(rows[0], w) })));
  }
  const interp = (pts, W, key) => {
    if (W <= pts[0].w) return pts[0][key];
    for (let i = 1; i < pts.length; i += 1) {
      if (W <= pts[i].w) {
        const a = pts[i - 1]; const b = pts[i];
        return a[key] + ((b[key] - a[key]) * (W - a.w)) / (b.w - a.w);
      }
    }
    return pts[pts.length - 1][key];
  };
  const approxPred = (r, params) => {
    const W = wasteTotalOf(r, params);
    const pts = response.get(sigOf(r));
    return r.margin0 ? interp(pts, W, 'cost') : interp(pts, W, 'client');
  };

  // 기준 복제 확인: 현행 파라미터의 W 응답이 replay 예측과 같은가
  let baseMismatch = 0;
  for (const r of demo) if (Math.abs(approxPred(r, { tf: 1, unit: 35, offset: 0 }) - predOf(r)) > 0.51) baseMismatch += 1;

  const objective = (rows, params, kind) => {
    const s = summ(rows, (r) => approxPred(r, params));
    return kind === 'wmape2' ? s.wmape2 : s.mape;
  };
  function search(rows, { kind = 'mape', fix = {} } = {}) {
    let best = null;
    for (const tf of GRID.tf) {
      if (fix.tf != null && tf !== fix.tf) continue;
      for (const unit of GRID.unit) {
        if (fix.unit != null && unit !== fix.unit) continue;
        for (const offset of GRID.offset) {
          if (fix.offset != null && offset !== fix.offset) continue;
          const params = { tf, unit, offset };
          const v = objective(rows, params, kind);
          if (!best || v < best.value) best = { params, value: v };
        }
      }
    }
    return best;
  }

  // 정확 재계산: 파라미터를 행마다 엔진에 넣어 matched 예측을 얻는다
  const exactPredFn = (paramsByRow) => {
    const cache = new Map();
    return (r) => {
      if (!cache.has(r.id)) {
        const p = exactPred(r, wasteTotalOf(r, paramsByRow(r)));
        cache.set(r.id, r.margin0 ? p.cost : p.client);
      }
      return cache.get(r.id);
    };
  };
  const reprWith = (demoPredFn) => (r) => (r.trade === 'demolition' ? demoPredFn(r) : predOf(r));

  const variants = [
    ['자유 그리드(MAPE 최적)', {}],
    ['실비 단가 고정 unit=75', { fix: { unit: 75 } }],
    ['단독 단가 인상(tf=1,offset=0)', { fix: { tf: 1, offset: 0 } }],
    ['톤수만(tf, unit=35,offset=0)', { fix: { unit: 35, offset: 0 } }],
    ['자유 그리드(wMAPE2 최적)', { kind: 'wmape2' }],
  ];
  const out = {
    pool: POOL_META, baseMismatch, uniqueDemoInputs: bySig.size,
    base: { repr: summ(repr), demo: summ(demo), constr: summ(constr) },
    variants: {},
  };
  for (const [name, opts] of variants) {
    const ins = search(demo, opts);
    const insExact = exactPredFn(() => ins.params);
    // 클러스터 CV: fold별 학습 탐색 → 테스트 fold 정확 적용
    const foldParams = [];
    const cvParamsById = new Map();
    for (let f = 0; f < 4; f += 1) {
      const train = demo.filter((r) => clusterFoldOf(r) !== f);
      const test = demo.filter((r) => clusterFoldOf(r) === f);
      const best = search(train, opts);
      foldParams.push({ fold: f, trainN: train.length, testN: test.length, params: best.params });
      test.forEach((r) => cvParamsById.set(r.id, best.params));
    }
    const cvExact = exactPredFn((r) => cvParamsById.get(r.id));
    out.variants[name] = {
      insampleParams: ins.params,
      insampleApproxDemo: summ(demo, (r) => approxPred(r, ins.params)),
      insampleExact: { demo: summ(demo, insExact), repr: summ(repr, reprWith(insExact)) },
      foldParams,
      cvExact: { demo: summ(demo, cvExact), repr: summ(repr, reprWith(cvExact)) },
    };
  }
  // 슬라이스: 자유 그리드 CV 기준, 폐기물 라벨별
  const freeCv = out.variants['자유 그리드(MAPE 최적)'];
  const cvParamsById = new Map();
  freeCv.foldParams.forEach(({ fold, params }) => demo.filter((r) => clusterFoldOf(r) === fold).forEach((r) => cvParamsById.set(r.id, params)));
  const cvExact = exactPredFn((r) => cvParamsById.get(r.id));
  out.slices = {};
  for (const [name, rows] of [
    ['폐기물 포함 명시(waste=1)', demo.filter((r) => r.waste === 1)],
    ['폐기물 미기록·추정별도', demo.filter((r) => r.waste === -1 || r.waste === -2)],
    ['전체철거', demo.filter((r) => r.group === '전체철거')],
    ['원복', demo.filter((r) => r.group === '원복')],
  ]) out.slices[name] = { base: summ(rows), cv: summ(rows, cvExact) };
  out.scenarios = {};
  for (const [name, params] of [
    ['현행(tf1,unit35,off0)', { tf: 1, unit: 35, offset: 0 }],
    ['단독 실비 인상(tf1,unit75,off0)', { tf: 1, unit: 75, offset: 0 }],
    ['동시 재보정(tf0.5,unit75,off0)', { tf: 0.5, unit: 75, offset: 0 }],
    ['동시 재보정(tf0.35,unit75,off0)', { tf: 0.35, unit: 75, offset: 0 }],
    ['폐기물 정액만(tf0,off35)', { tf: 0, unit: 35, offset: 35 }],
    ['폐기물 제거(tf0,off0)', { tf: 0, unit: 35, offset: 0 }],
  ]) {
    const fn = exactPredFn(() => params);
    out.scenarios[name] = { params, demo: summ(demo, fn), repr: summ(repr, reprWith(fn)) };
  }
  out.engineCalls = engineCalls;
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runWasteShadow();
  const line = (label, s) => console.log(`${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMed}% 과소30+ ${s.under30}% wMAPE2 ${s.wmape2}%`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 철거 고유입력 ${r.uniqueDemoInputs} / 기준 복제 불일치 ${r.baseMismatch}건 / 엔진 호출 ${r.engineCalls}회 / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  line('기준 대표', r.base.repr); line('기준 철거(부분 제외)', r.base.demo); line('기준 시공(무변경)', r.base.constr);
  for (const [name, v] of Object.entries(r.variants)) {
    console.log(`\n[${name}] in-sample 최적 tf=${v.insampleParams.tf} unit=${v.insampleParams.unit} offset=${v.insampleParams.offset}`);
    line('  in-sample 근사 철거', v.insampleApproxDemo);
    line('  in-sample 정확 철거', v.insampleExact.demo);
    line('  in-sample 정확 대표', v.insampleExact.repr);
    console.log('  fold 파라미터', v.foldParams.map((f) => `f${f.fold}(학습${f.trainN}/테스트${f.testN}) tf=${f.params.tf} unit=${f.params.unit} offset=${f.params.offset}`).join(' · '));
    line('  CV 정확 철거', v.cvExact.demo);
    line('  CV 정확 대표', v.cvExact.repr);
  }
  console.log('\n[고정 시나리오 정확 재계산]');
  for (const [name, s] of Object.entries(r.scenarios)) { line(`${name} 철거`, s.demo); line(`${name} 대표`, s.repr); }
  console.log('\n[슬라이스: 자유 그리드 CV]');
  for (const [name, s] of Object.entries(r.slices)) { line(`${name} 기준`, s.base); line(`${name} CV  `, s.cv); }
}
