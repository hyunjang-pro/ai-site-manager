// 폐기물 포함/별도 라벨 자격화 섀도 (2026-12-23, 정확도 착수 7탄)
//
// 배경: 6탄 폐기물 재보정 CV 판정 비권고 — 폐기물 완전 제거조차 대표
// MAPE가 개선됐다(44.0→42.0%). 실제 금액에 폐기물이 온전히 안 들어간
// 라벨 혼합이 신호이며, 재보정보다 라벨 자격화가 먼저다.
// 이 스크립트는 측정 전용이다 — 가격 계수·대표 지표 정의(structured·
// 부분철거 제외)를 바꾸지 않고, 제외/재라벨의 대표 반영은 Don 결정이다.
//
// 라벨 인코딩(referencePool.js 머리말): 1 포함 명시 / 0 별도 명시 /
// -1 미기록 / -2 추정별도(저가 산술로 금액에서 역추론한 재라벨, 엔진은
// 포함으로 계산). 대상은 대표 철거 행 중 전체철거+원복이다.
//
// 【사전 정의 — 결과 보기 전 고정, 사후 선택 금지】
// 의심 기준은 src/lib/replayMeasure.js의 WASTE_LABEL_CRITERIA에 이 작업에서
// 라벨별 수치를 산출하기 전에 고정했다(전부 반올림 임계값):
// - 기준A(금액수준): waste∈{1,-1} & amount<=predExcl (금액이 폐기물 없는 수준 이하)
// - 기준B(잔액): waste∈{1,-1} & amount-Delta<=0.5*predExcl (기준A와 포함 관계 아님)
// - 산술기준: waste=1 & 모델 폐기물 원가>=0.5*amount
// - 별도(0) 대칭 진단은 규모만 낸다(제외/재라벨 대상 아님).
// 기준A/B는 예측 오차를 쓰므로 제외 시 개선에는 기계적 성분이 있다.
// 무작위 제외(고정 시드 2000회)·최악오차 제외 벤치마크와 나란히 읽는다.
// -2 재라벨은 금액 역추론 라벨이라 누출이며 상한 참고로만 읽는다.
// 하네스 병기: 같은 계산이 shadowSlices의 폐기물 라벨 행으로도 병기된다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { replayPool, wasteLabelShadow, WASTE_LABEL_NAMES } from '../src/lib/replayMeasure.js';

export function runWasteLabelShadow() {
  const { results } = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() });
  return { pool: POOL_META, ...wasteLabelShadow(POOL_ROWS, results) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runWasteLabelShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% 과소30+ ${s.under30}% wMAPE2 ${s.wmape2}%`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 대표 n=${r.reprN} / 대상(전체철거+원복) n=${r.targetN} / 반사실 복제 불일치 ${r.baseMismatch}건 / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log(`사전 정의: ${r.criteria.preregistered}`);
  line('기준 대표', r.scenarios.baseRepr);
  line('기준 대상(전체·원복)', r.scenarios.baseTarget);
  console.log('\n[라벨별 — 전체철거+원복]');
  for (const w of [1, 0, -1, -2]) line(`  ${WASTE_LABEL_NAMES[w]}`, r.byLabel[w]);
  for (const [g, byW] of Object.entries(r.byGroupLabel)) {
    console.log(`[${g} 라벨별]`);
    for (const w of [1, 0, -1, -2]) line(`  ${WASTE_LABEL_NAMES[w]}`, byW[w]);
  }
  console.log('\n[라벨 의심 규모 — 사전 정의 기준]');
  const suspectLabel = {
    critA: `기준A 금액수준(${r.criteria.critA})`, critB: `기준B 잔액(${r.criteria.critB})`,
    arithmetic: `산술기준(${r.criteria.arithmetic})`, separateDiag: `별도 대칭 진단(${r.criteria.separateDiagnostic})`,
  };
  for (const [k, label] of Object.entries(suspectLabel)) {
    const s = r.suspect[k];
    console.log(`${label}: n=${s.n} (라벨별 ${JSON.stringify(s.byLabel)} · 그룹별 ${JSON.stringify(s.byGroup)})`);
    line('  해당 행', s.summary);
    if (k !== 'separateDiag') line('  재라벨(별도 입력) 후 해당 행', s.relabeledSummary);
    if (s.n && s.n <= 40) console.log(`  ids: ${s.ids.join(', ')}`);
  }
  console.log(`교집합: A∩B ${r.overlap.critAandB}건 · A∩산술 ${r.overlap.critAandArithmetic}건 · B∩산술 ${r.overlap.critBandArithmetic}건 · 어느 기준이든 해당 ${r.overlap.anySuspect}건`);
  console.log('\n[섀도 시나리오 — 대표 전체 기준, 대표 정의 무변경]');
  const scenarioLabel = {
    excludeCritA: '기준A 제외', relabelCritA: '기준A 재라벨(별도 입력)',
    excludeCritB: '기준B 제외', relabelCritB: '기준B 재라벨(별도 입력)',
    excludeArithmetic: '산술기준 제외', relabelArithmetic: '산술기준 재라벨(별도 입력)',
    excludeMinus2: '추정별도(-2) 제외', relabelMinus2: '추정별도(-2) 재라벨(누출 주의)',
    excludeUnknown: '미기록·추정별도 제외', relabelUnknown: '미기록·추정별도 별도 입력',
  };
  for (const [k, label] of Object.entries(scenarioLabel)) line(label, r.scenarios[k]);
  const b = r.benchmark;
  console.log(`\n[기계적 개선 벤치마크] 기준A n=${b.k}건 제외 시 대표 MAPE ${r.scenarios.excludeCritA.mape}% vs 무작위 ${b.k}건 제외(${b.draws}회, 고정 시드) p10 ${b.randomExcludeMape?.p10}% · 중앙 ${b.randomExcludeMape?.median}% · p90 ${b.randomExcludeMape?.p90}% vs 최악오차 ${b.k}건 제외 ${b.worstExcludeMape}%`);
  console.log(`[기계적 개선 벤치마크] 기준A 재라벨 시 대표 MAPE ${r.scenarios.relabelCritA.mape}% vs 무작위 ${b.k}건 재라벨 p10 ${b.randomRelabelMape?.p10}% · 중앙 ${b.randomRelabelMape?.median}% · p90 ${b.randomRelabelMape?.p90}%`);
}
