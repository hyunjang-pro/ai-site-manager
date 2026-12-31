// 범위 식별 축 섀도 (2026-12-24, 정확도 착수 9탄)
//
// 배경: 8탄 원문 재확인 — 저가 행의 실체는 폐기물 라벨이 아니라 범위
// 얇음(천장만·샷시만·가구/집기만·복구 없음) + 지원금 총액 패턴이다.
// 일괄 재라벨 철회·폐기물 재보정 비권고는 확정이라 재시도하지 않는다.
// 이 스크립트는 측정 전용이다 — 가격 계수·대표 지표 정의(structured·
// 부분철거 제외)를 바꾸지 않고, 축 신설·가격 반영은 Don 결정이다.
//
// 【사전 정의 — 8탄 원문 패턴에서 고정, 오차에 맞춘 조정 금지】
// 얇음 대리변수·지원금 인코딩·반사실 프로필은
// src/lib/replayMeasure.js의 SCOPE_AXIS_CRITERIA 참조. 요약에 안 적힌
// 얇음은 못 잡아 효과는 하한이다. 지원금 -2(차감추정)와 행별 최선
// 프로필(oracle)은 금액 역추론 누출이라 상한 참고로만 읽는다.
// 하네스 병기: 같은 계산이 shadowSlices의 범위 식별 축 행으로도 병기된다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { replayPool, scopeAxisShadow, wasteLabelShadow } from '../src/lib/replayMeasure.js';

export function runScopeAxisShadow() {
  const { results } = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() });
  const critAIds = wasteLabelShadow(POOL_ROWS, results).suspect.critA.ids;
  return { pool: POOL_META, ...scopeAxisShadow(POOL_ROWS, results, { critAIds }) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runScopeAxisShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% 과대30+ ${s.over30}% 과소30+ ${s.under30}% 대표오차기여 ${s.errSharePct}%`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 대표 n=${r.reprN} / 대상(전체철거+원복) n=${r.targetN} / 얇음 n=${r.thinN} (그룹별 ${JSON.stringify(r.thinByGroup)} · 범위확인 ${r.thinDetailN}건) / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log(`사전 정의: ${r.criteria.preregistered}`);
  line('기준 대표', r.scenarios.baseRepr);
  line('기준 대상(전체·원복)', r.scenarios.baseTarget);
  console.log('\n[범위 얇음 대리변수별 — 전체철거+원복, 중복 허용]');
  for (const [k, label] of Object.entries(r.criteria.thinPatterns)) line(`  ${k}(${label})`, r.byPattern[k]);
  line('  얇음 합집합', r.scenarios.thin);
  console.log(`  얇음 ids: ${r.thinIds.join(', ')}`);
  console.log('\n[지원금 라벨별 — 전체철거+원복]');
  const subsidyName = { 1: '해당 명시(1)', 0: '해당없음(0)', '-1': '미기록(-1)', '-2': '차감추정(-2, 누출 주의)' };
  for (const s of [1, 0, -1, -2]) line(`  ${subsidyName[s]}`, r.bySubsidy[s]);
  console.log('\n[얇음×지원금 교차]');
  line('  얇음∩지원금 해당', r.cross.thinSubsidy1);
  line('  얇음∩지원금 아님', r.cross.thinNotSubsidy1);
  line('  지원금 해당∩얇음 아님', r.cross.subsidy1NotThin);
  line('  둘 다 아님', r.cross.neither);
  if (r.critAOverlap) {
    const o = r.critAOverlap;
    console.log(`\n[8탄 기준A ${o.critAN}건과 겹침] 얇음 ${o.thinInCritA}건 · 지원금 해당 ${o.subsidy1InCritA}건 · 얇음∪지원금 ${o.thinOrSubsidy1InCritA}건 (요약 대리변수라 하한)`);
  }
  console.log('\n[섀도 시나리오 — 대표 전체 기준, 대표 정의 무변경]');
  line('대표에서 얇음 제외(병기)', r.scenarios.excludeThin);
  line('대표에서 지원금 차감추정(-2) 제외(병기)', r.scenarios.excludeSubsidyMinus2);
  line('대표에서 얇음∪차감추정 제외(병기)', r.scenarios.excludeThinOrMinus2);
  console.log('\n[반사실 재가격 — 얇음 행을 기존 프로필로, 계수 무변경]');
  const kindName = { strip: '뜯기만(strip)', fixture: '집기만(fixture)', finish: '마감만(finish)' };
  for (const kind of ['strip', 'fixture', 'finish']) {
    line(`얇음→${kindName[kind]} 대표`, r.counterfactuals[kind].repr);
    line(`얇음→${kindName[kind]} 얇음 행만`, r.counterfactuals[kind].thin);
  }
  line('얇음→행별 최선(oracle, 누출 상한) 대표', r.counterfactuals.oracleBest.repr);
  line('얇음→행별 최선(oracle, 누출 상한) 얇음 행만', r.counterfactuals.oracleBest.thin);
  const b = r.benchmark;
  console.log(`\n[기계적 개선 벤치마크] 얇음 n=${b.k}건 제외 시 대표 MAPE ${r.scenarios.excludeThin.mape}% vs 무작위 ${b.k}건 제외(${b.draws}회, 고정 시드) p10 ${b.randomExcludeMape?.p10}% · 중앙 ${b.randomExcludeMape?.median}% · p90 ${b.randomExcludeMape?.p90}%`);
  console.log(`[기계적 개선 벤치마크] 얇음 집기만 재가격 시 대표 MAPE ${r.counterfactuals.fixture.repr.mape}% vs 무작위 ${b.k}건 집기만 재가격 p10 ${b.randomFixtureMape?.p10}% · 중앙 ${b.randomFixtureMape?.median}% · p90 ${b.randomFixtureMape?.p90}%`);
}
