// 식별 완료 조건부 오차 추정 섀도 (2026-12-24, 정확도 착수 11탄)
// 측정 전용 — 가격 계수·정책·대표 정의 무변경. 사전 정의와 한계는
// src/lib/conditionalShadow.js 머리말 참조. 축 가격 반영은 Don 결정.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { replayPool } from '../src/lib/replayMeasure.js';
import { conditionalShadow } from '../src/lib/conditionalShadow.js';

export function runConditionalShadow() {
  const { results } = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() });
  return { pool: POOL_META, ...conditionalShadow(POOL_ROWS, results) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runConditionalShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% ±30% ${s.hit30}% 과소30+ ${s.under30}% 과대30+ ${s.over30}%`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 대표 n=${r.reprN} / 정보 있는 행 ${r.infoN} · 정보 없는 행 ${r.noInfoN} / 정보 축 수 분포 ${JSON.stringify(r.presentCountDist)} / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log(`사전 정의: ${r.criteria.preregistered}`);
  console.log('\n[기준 vs 전부 켠 반사실 — 정보 있는 축만 반영, 계수 무변경]');
  line('기준 대표', r.scenarios.baseRepr);
  line('전부 켬 대표', r.scenarios.allOnRepr);
  line('기준 정보 행', r.scenarios.baseInfo);
  line('전부 켬 정보 행', r.scenarios.allOnInfo);
  line('기준 정보 없는 행', r.scenarios.baseNoInfo);
  console.log(`식별 정보 완전 행 n=${r.scenarios.complete.n} ${r.scenarios.complete.ids.join(', ')}`);
  line('완전 행 기준', r.scenarios.complete.base);
  line('완전 행 전부 켬', r.scenarios.complete.allOn);
  line('행별 최선(oracle, 누출 상한) 대표', r.scenarios.oracleBestRepr);
  console.log('\n[축별 기여 — 하나씩 켰을 때]');
  for (const [axis, a] of Object.entries(r.byAxis)) {
    console.log(`${axis} 적용 ${a.applicableN} · 정보 ${a.infoN} (${a.coveragePct}%) · 금액변화 ${a.changedN} · 미정량 ${a.unquantifiedN}`);
    line(`  정보 행 기준`, a.baseInfo);
    line(`  정보 행 축 켬`, a.cfInfo);
    line(`  대표 전체 축 켬`, a.reprCf);
  }
  console.log('\n[공종군별 외삽 — 정보 행 평균 오차 변화를 군 전체에 적용한 가정 추정]');
  for (const [g, v] of Object.entries(r.extrapolation.byGroup)) {
    console.log(`${g} n=${v.n} 정보 ${v.infoN} 기준 ${v.base.mape}% 전부켬 ${v.allOn.mape}% 정보행 평균개선 ${v.infoMeanErrDropPp}%p 외삽 ${v.extrapolatedMape}%`);
  }
  console.log(`외삽 대표 MAPE ${r.extrapolation.mape}% (기준 ${r.scenarios.baseRepr.mape}%)`);
  console.log('\n[잔차 분해 — 전부 켠 뒤]');
  for (const [g, v] of Object.entries(r.residual.byGroup)) line(`${g} (오차기여 ${v.errSharePct}%)`, v);
  line(`마진0 소계 행 (오차기여 ${r.residual.margin0.errSharePct}%)`, r.residual.margin0);
  line(`손님가 행 (오차기여 ${r.residual.client.errSharePct}%)`, r.residual.client);
  line('범위확인 행', r.residual.detail);
  line('범위미기록 행', r.residual.nodetail);
  line(`지원금 해당 행 (오차기여 ${r.residual.subsidy1.errSharePct}%)`, r.residual.subsidy1);
  line(`폐기물 추정별도(-2) 행 (오차기여 ${r.residual.wasteMinus2.errSharePct}%)`, r.residual.wasteMinus2);
  line('등급 A 행', r.residual.gradeA);
  line('등급 B 행', r.residual.gradeB);
  line('시공 부분범위 라벨 행 기준', r.residual.constructionPartialLabel.base);
  line(`시공 부분범위 라벨 행 전부 켬 (오차기여 ${r.residual.constructionPartialLabel.allOn.errSharePct}%)`, r.residual.constructionPartialLabel.allOn);
  for (const [k, v] of Object.entries(r.residual.kansSplit)) {
    console.log(`욕실 칸수=${k} n=${v.n} (마진0 ${v.margin0N} · 부분범위 문구 ${v.partialLabelN}) 기준 ${v.base.mape}%/${v.base.biasMedian}% → 칸수 반영 ${v.cf.mape}%/${v.cf.biasMedian}%`);
  }
  console.log(`욕실 칸수 미상 n=${r.residual.kansUnknownN}`);
  line('범위 얇음 행', r.residual.scopeDepthSplit.thin);
  line('범위 전면 명시 행', r.residual.scopeDepthSplit.fullExplicit);
  line('범위 깊이 미상 행', r.residual.scopeDepthSplit.unknown);
  console.log('상위 오차 행:', r.residual.topContributors.map((x) => `${x.id}(${x.group} ${x.biasPct}%, 정보 ${x.presentAxes.join('/') || '없음'})`).join(' · '));
  console.log('\n[라벨 분산 바닥 진단 — in-sample 참고, 계수 변경 아님]');
  console.log(`동일 구조화 서명 그룹(3건+) n=${r.floor.sameSignature.n} 그룹 ${r.floor.sameSignature.groups} 금액 중앙값 MAPE ${r.floor.sameSignature.medianMape}%`);
  console.log(`공종군×장소×평수밴드 셀 중앙값 MAPE ${r.floor.cellMedianMape}%`);
  console.log(`공종군 중앙 비율 스케일(편향만 제거) MAPE ${r.floor.biasScaledMape}% 비율 ${JSON.stringify(r.floor.groupMedianRatio)}`);
}
