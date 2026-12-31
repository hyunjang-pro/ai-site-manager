// 범위깊이 식별 축 신설 설계 섀도 (2026-12-24, 정확도 착수 13탄)
//
// 설계+섀도 전용이다. 축을 앱에 구현하지 않았고(identifyAxes·
// construction·SurveyTab·storage·merge 무변경), 가격 계수·가격정책·
// 대표 정의(structured·부분철거 제외)도 바꾸지 않았다. 아래 매핑을
// 가격에 적용할지는 Don 결정이다. 상세 설계안은
// ~/workspace/ai-site-manager/accuracy-scope-depth-design-2026-12-24.md.
//
// 【사전 정의 — 오차에 맞춘 조정 금지】
// A 복구 마감(restoreFinish): all 전부 / partial 일부 / none 철거만.
// B 철거 깊이(scopeDepth): fixtureOnly 집기·가구만 / singleTrade
// 한 가지만(천장·샷시 등) / finishAll 마감 전부 / fullDepth 설비·
// 구조까지. 무답·모름(unknown)은 어느 축도 완료가 아니다.
// 답 조합→기존 프로필 매핑은 도메인 논리로 고정한다(아래 PROFILE_MAP):
// 복구가 많을수록·깊을수록 무거운 프로필, 집기만·단일+복구없음은
// 집기만, 단일+복구(일부/전부)는 마감만, 마감전부+복구없음은 뜯기만,
// 깊이까지+복구없음은 전체, 마감전부/깊이+복구전부는 원복.
// 풀 대리변수: 9탄 얇음 패턴(thinScopePatternsOf)과 10탄 라벨
// 스키마 v2(labelSchemaV2Of)의 명시 표기만 쓴다. 요약에 안 적힌
// 얇음은 못 잡아 효과는 하한이고, A/B가 둘 다 명시된 행은 거의 없어
// 매트릭스 대부분은 풀에서 미검증이다 — 그 사실을 수치와 같이 낸다.
// 패턴→프로필 조합안(도메인): 복구없음=뜯기만(깊이 미상이라 보수적),
// 면철거없음·천장일부·단일공정제목=마감만(한 단계만 내림). 대안
// (복구없음=마감만)과 일괄 정책(뜯기/마감/집기만)을 민감도로 병기하고,
// 행별 최선(oracle)은 금액을 보고 고르는 누출이라 상한으로만 읽는다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import {
  replayPool, poolRowToCase, summarizeReplay,
  thinScopePatternsOf, labelSchemaV2Of,
} from '../src/lib/replayMeasure.js';
import { computeEstimate } from '../src/lib/pricing.js';

export const SCOPE_DEPTH_DESIGN = {
  axisA: {
    id: 'restoreFinish', label: '복구 마감',
    field: 'demolition.restoreFinish',
    answeredField: 'demolition.restoreFinishAnswered',
    unknownField: 'demolition.restoreFinishUnknown',
    question: '뜯고 나서 바닥·천장·벽을 다시 만들어요?',
    values: { all: '전부 다시 만들어요', partial: '일부만 다시 만들어요', none: '철거만 해요 (복구 없음)' },
  },
  axisB: {
    id: 'scopeDepth', label: '철거 깊이',
    field: 'demolition.scopeDepth',
    answeredField: 'demolition.scopeDepthAnswered',
    unknownField: 'demolition.scopeDepthUnknown',
    question: '어디까지 뜯어요? 한 가지만이에요, 마감 전부예요?',
    values: {
      fixtureOnly: '집기·가구만 빼요', singleTrade: '한 가지만 뜯어요 (천장·샷시 등)',
      finishAll: '마감 전부 뜯어요', fullDepth: '설비·구조까지 뜯어요',
    },
  },
  gate: '답사 전용·가견적 비차단·무답/모름 미완료로 최종만 차단(사유 우회)·추측 완료 인정+퍼널 guessed',
  preregistered: '2026-12-24 9탄 얇음 패턴·10탄 v2 명시 표기에서 고정 — 오차에 맞춘 조정 금지',
};

// 답 조합(A×B) → 기존 프로필. fixtureOnly는 A를 묻지 않으므로
// (집기만 빼는데 복구 마감 질문은 모순) A 무관 fixture로 고정한다.
export const PROFILE_MAP = {
  all: { fixtureOnly: 'fixture', singleTrade: 'finish', finishAll: 'restore', fullDepth: 'restore' },
  partial: { fixtureOnly: 'fixture', singleTrade: 'finish', finishAll: 'finish', fullDepth: 'strip' },
  none: { fixtureOnly: 'fixture', singleTrade: 'fixture', finishAll: 'strip', fullDepth: 'full' },
};
export const PROFILE_LABEL = {
  full: '전체', restore: '원복', fixture: '집기만', finish: '마감만', strip: '뜯기만',
};
export function profileForCombo(a, b) {
  if (b === 'fixtureOnly') return 'fixture';
  return PROFILE_MAP[a]?.[b] || null; // 무답·모름이면 매핑 없음(현행 유지)
}

// 패턴→프로필 정책 (얇음 행에만 적용, 패턴은 겹치지 않는 것이 현 풀 상태)
export const PATTERN_POLICIES = {
  combo: { label: '조합안(복구없음=뜯기만, 나머지 얇음=마감만)', map: { noRestore: 'strip', noSurfaceDemo: 'finish', partialCeiling: 'finish', singleTradeTitle: 'finish' } },
  comboAlt: { label: '조합 대안(복구없음도 마감만)', map: { noRestore: 'finish', noSurfaceDemo: 'finish', partialCeiling: 'finish', singleTradeTitle: 'finish' } },
  stripAll: { label: '보수 일괄(얇음→뜯기만)', map: { noRestore: 'strip', noSurfaceDemo: 'strip', partialCeiling: 'strip', singleTradeTitle: 'strip' } },
  finishAll: { label: '중심 일괄(얇음→마감만)', map: { noRestore: 'finish', noSurfaceDemo: 'finish', partialCeiling: 'finish', singleTradeTitle: 'finish' } },
  fixtureAll: { label: '적극 일괄(얇음→집기만)', map: { noRestore: 'fixture', noSurfaceDemo: 'fixture', partialCeiling: 'fixture', singleTradeTitle: 'fixture' } },
};

export function runScopeDepthShadow() {
  const { results } = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() });
  const poolById = new Map(POOL_ROWS.map(decodePoolRow).map((r) => [r.id, r]));
  const repr = results.filter((r) => r.group !== '부분철거');
  const target = repr.filter((r) => ['전체철거', '원복'].includes(r.group));
  const rows = target.map((r) => {
    const pool = poolById.get(r.id);
    const patterns = thinScopePatternsOf(pool?.note);
    const v2 = labelSchemaV2Of(pool);
    return { ...r, patterns, thin: patterns.length > 0, aProxy: v2.restoreFinish.value, bProxy: v2.scopeDepth.value };
  });
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const thin = rows.filter((r) => r.thin);
  const slice = (list) => summarizeReplay(list);

  // 기존 프로필 재가격 (계수 무변경). full은 scopeKind ''(전체 프로필),
  // 나머지는 scopeKind 확인으로 기존 엔진 경로를 그대로 탄다.
  const cache = new Map();
  const repricedRow = (r, profile) => {
    const { caseObj } = poolRowToCase(poolById.get(r.id), 'structured');
    caseObj.demolition = {
      ...caseObj.demolition,
      scopeKind: profile === 'full' ? '' : profile,
      scopeConfirmed: true,
      scope: 'restore',
    };
    const sig = [r.size, r.place, r.waste, profile].join('|');
    if (!cache.has(sig)) {
      const e = computeEstimate(caseObj);
      cache.set(sig, { predClient: e.clientPrice, predCost: Math.round(e.totalDirectCost) });
    }
    return { ...r, ...cache.get(sig) };
  };
  const applyPolicy = (map) => repr.map((r) => {
    const row = rowById.get(r.id);
    if (!row?.thin) return r;
    const profile = map[row.patterns[0]];
    return profile ? repricedRow(row, profile) : r;
  });
  const errOf = (r) => Math.abs((r.margin0 ? r.predCost : r.predClient) - r.amount) / r.amount;

  const policies = {};
  for (const [key, pol] of Object.entries(PATTERN_POLICIES)) {
    const all = applyPolicy(pol.map);
    policies[key] = {
      label: pol.label,
      repr: slice(all),
      thin: slice(all.filter((r) => rowById.get(r.id)?.thin)),
    };
  }
  // oracle 상한 (누출)
  const oracleAll = repr.map((r) => {
    const row = rowById.get(r.id);
    if (!row?.thin) return r;
    let best = r; let bestErr = errOf(r);
    for (const p of ['fixture', 'finish', 'strip', 'restore', 'full']) {
      const cand = repricedRow(row, p);
      if (errOf(cand) < bestErr) { best = cand; bestErr = errOf(cand); }
    }
    return best;
  });

  // 패턴 × 프로필 민감도 (그 패턴 행만 재가격)
  const patternProfile = {};
  for (const pat of ['noRestore', 'noSurfaceDemo', 'partialCeiling', 'singleTradeTitle']) {
    const sub = thin.filter((r) => r.patterns.includes(pat));
    patternProfile[pat] = { base: slice(sub), byProfile: {} };
    for (const p of ['fixture', 'finish', 'strip']) {
      const ids = new Set(sub.map((r) => r.id));
      const all = repr.map((r) => (ids.has(r.id) ? repricedRow(rowById.get(r.id), p) : r));
      patternProfile[pat].byProfile[p] = {
        repr: slice(all),
        sub: slice(all.filter((r) => ids.has(r.id))),
      };
    }
  }

  // A/B 대리변수 명시 행 (매트릭스 셀 검증 가능 범위)
  const proxyCells = {
    aIncl: slice(rows.filter((r) => r.aProxy === 'incl')),
    aNone: slice(rows.filter((r) => r.aProxy === 'none')),
    aMixed: slice(rows.filter((r) => r.aProxy === 'mixed')),
    bFullExplicit: slice(rows.filter((r) => r.bProxy === 'fullExplicit')),
    bThinExplicit: slice(rows.filter((r) => r.bProxy === 'thinExplicit')),
    bothKnown: slice(rows.filter((r) => ['incl', 'none', 'mixed'].includes(r.aProxy)
      && ['fullExplicit', 'thinExplicit'].includes(r.bProxy))),
  };

  return {
    pool: POOL_META, design: SCOPE_DEPTH_DESIGN, profileMap: PROFILE_MAP,
    reprN: repr.length, targetN: rows.length, thinN: thin.length,
    base: { repr: slice(repr), target: slice(rows), thin: slice(thin) },
    policies,
    oracle: { repr: slice(oracleAll), thin: slice(oracleAll.filter((r) => rowById.get(r.id)?.thin)), leakage: true },
    patternProfile, proxyCells,
    thinRows: thin.map((r) => ({ id: r.id, group: r.group, patterns: r.patterns, aProxy: r.aProxy, bProxy: r.bProxy })),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runScopeDepthShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% 과대30+ ${s.over30}% 과소30+ ${s.under30}%`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 대표 n=${r.reprN} / 대상(전체·원복) n=${r.targetN} / 얇음 n=${r.thinN} / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log(`사전 정의: ${r.design.preregistered}`);
  console.log('\n[답 조합→프로필 매핑]');
  for (const [a, bs] of Object.entries(r.profileMap)) {
    console.log(`  A=${a}: ${Object.entries(bs).map(([b, p]) => `${b}→${PROFILE_LABEL[p]}(${p})`).join(' · ')}`);
  }
  console.log('\n[기준]');
  line('대표', r.base.repr); line('대상(전체·원복)', r.base.target); line('얇음 행', r.base.thin);
  console.log('\n[A/B 대리변수 명시 행 — 매트릭스 검증 가능 범위]');
  line('A 복구 포함 명시(incl)', r.proxyCells.aIncl);
  line('A 복구 없음 명시(none)', r.proxyCells.aNone);
  line('A 혼합 명시(mixed)', r.proxyCells.aMixed);
  line('B 전면 명시(fullExplicit)', r.proxyCells.bFullExplicit);
  line('B 얇음 명시(thinExplicit)', r.proxyCells.bThinExplicit);
  line('A·B 둘 다 명시', r.proxyCells.bothKnown);
  console.log('\n[패턴×프로필 — 그 패턴 행만 재가격, 대표/패턴행]');
  for (const [pat, v] of Object.entries(r.patternProfile)) {
    line(`  ${pat} 현행 패턴행`, v.base);
    for (const [p, s] of Object.entries(v.byProfile)) {
      console.log(`    →${PROFILE_LABEL[p]}(${p}) 대표 MAPE ${s.repr.mape}% 과소30+ ${s.repr.under30}% / 패턴행 MAPE ${s.sub.mape}% bias중앙 ${s.sub.biasMedian}% 과소30+ ${s.sub.under30}%`);
    }
  }
  console.log('\n[정책별 반사실 — 얇음 행 재가격, 계수 무변경]');
  for (const pol of Object.values(r.policies)) {
    console.log(`${pol.label}\n  대표 MAPE ${pol.repr.mape}% bias중앙 ${pol.repr.biasMedian}% 과소30+ ${pol.repr.under30}% / 얇음행 MAPE ${pol.thin.mape}% bias중앙 ${pol.thin.biasMedian}% 과소30+ ${pol.thin.under30}%`);
  }
  console.log(`행별 최선(oracle, 누출 상한)\n  대표 MAPE ${r.oracle.repr.mape}% 과소30+ ${r.oracle.repr.under30}% / 얇음행 MAPE ${r.oracle.thin.mape}% bias중앙 ${r.oracle.thin.biasMedian}% 과소30+ ${r.oracle.thin.under30}%`);
}
