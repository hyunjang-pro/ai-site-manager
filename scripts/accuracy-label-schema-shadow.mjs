// 라벨 스키마 v2 자격화 섀도 (2026-12-24, 정확도 착수 10탄)
//
// 배경: 7~9탄 확정(폐기물 재보정 비권고·일괄 재라벨 철회·범위 얇음
// 축 섀도) 이후, 기존 풀 행을 스키마 v2 자격으로 재정의할 수 있는지
// 검증한다. 측정 전용이다 — 대표 정의·라벨·가격 계수·가격정책을
// 바꾸지 않고, 자격 등급의 대표 편입·신규 수집 체크리스트 채택은
// Don 결정이다. 사전 정의는 src/lib/replayMeasure.js의
// LABEL_SCHEMA_V2_CRITERIA 참조. 하네스 병기: 같은 계산이
// shadowSlices의 라벨 자격 행으로도 병기된다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { replayPool, labelSchemaShadow } from '../src/lib/replayMeasure.js';

export function runLabelSchemaShadow() {
  const { results } = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() });
  return { pool: POOL_META, ...labelSchemaShadow(POOL_ROWS, results) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runLabelSchemaShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% 과대30+ ${s.over30}% 과소30+ ${s.under30}% 대표오차기여 ${s.errSharePct}%`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 임베딩 행 ${r.poolN} / 대표 n=${r.reprN} / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log('\n[① 현행 라벨 실태 — 임베딩 풀 / 대표]');
  for (const [name, inv] of [['풀', r.inventory.pool], ['대표', r.inventory.repr]]) {
    console.log(`${name} n=${inv.n} waste ${JSON.stringify(inv.waste)} subsidy ${JSON.stringify(inv.subsidy)} place ${JSON.stringify(inv.place)} detail ${JSON.stringify(inv.detail)}`);
    console.log(`  scope빈값 ${inv.scopeEmpty} · 범위확인인데 미명시 문구 ${inv.detailUnknownPhrase} · 마진0(문구 파생) ${inv.margin0Derived} · 태그빈값 ${inv.tagsEmpty} · 지역빈값 ${inv.regionEmpty}·복수 ${inv.regionMulti} · 클러스터빈값 ${inv.clusterEmpty} · 평수0 ${inv.sizeZero} · 등급 ${JSON.stringify(inv.grade)}`);
  }
  console.log('\n[라벨-원문 어긋남 — 풀]');
  console.log(`waste 라벨:원문 ${JSON.stringify(r.conflicts.pool.wasteLabelVsNote)}`);
  console.log(`subsidy 라벨:원문 ${JSON.stringify(r.conflicts.pool.subsidyLabelVsNote)}`);
  console.log(`원문으로 승격 가능: waste 미기록인데 원문 명시 ${r.conflicts.pool.wasteUpgradeable}건 · subsidy 미기록인데 원문 명시 ${r.conflicts.pool.subsidyUpgradeable}건 · 한도맞춤 명시인데 subsidy 미기록 ${r.conflicts.pool.capExplicitLabelUnknown}건`);
  console.log('\n[② v2 후보 필드 커버리지 — 적용 행 분모, 기계적 채움]');
  for (const [name, cov] of [['풀', r.coverage.pool], ['대표', r.coverage.repr]]) {
    for (const [k, v] of Object.entries(cov)) {
      console.log(`${name} ${k} ${v.filledN}/${v.applicableN} (${v.coveragePct}%) 값분포 ${JSON.stringify(v.values)}`);
    }
  }
  console.log('\n[자격 체크 항목별 채움 — 대표]');
  for (const [k, v] of Object.entries(r.checkCoverageRepr)) console.log(`  ${k} ${v.filledN}/${v.applicableN} (${v.coveragePct}%)`);
  console.log('\n[③ 자격 등급별 replay 병기 — 대표 정의 무변경]');
  line('기준 대표', r.scenarios.baseRepr);
  for (const q of ['Q2', 'Q1', 'Q0']) {
    line(`${q}`, r.byGrade[q]);
    console.log(`  그룹 ${JSON.stringify(r.byGrade[q].byGroup)}`);
  }
  console.log(`  Q2 ids: ${(r.byGrade.Q2.ids || []).join(', ')}`);
  line('완전 자격(capFit 제외 병기)만', r.scenarios.completeNoCapOnly);
  console.log(`  그룹 ${JSON.stringify(r.scenarios.completeNoCapOnly.byGroup)}`);
  line('대표에서 Q0 제외(병기)', r.scenarios.excludeQ0);
  console.log(`누출 라벨(-2) 대표 내 ${r.leakageInRepr}건 (전부 Q0)`);
}
