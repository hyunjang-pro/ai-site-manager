// 폐기물 라벨 자격화 섀도 회귀 (2026-12-23, 정확도 착수 7탄)
// - 측정 전용이다. 가격 계수·대표 지표 정의를 바꾸지 않으며, 제외/재라벨의
//   대표 반영은 Don 결정이다. 의심 기준은 라벨별 수치 산출 전에 고정했고
//   (WASTE_LABEL_CRITERIA) 사후 선택으로 바꾸지 않는다.
// - 판정: 별도 명시(0)는 전체·원복에 1건뿐이라 라벨 자격화의 실체는
//   포함 명시(1)·미기록(-1) 안의 혼합이다. 기준A 27건 재라벨 시 대표
//   MAPE 44.3→40.1%이나 기준이 예측 오차를 쓰므로 기계적 성분이 크고
//   (무작위 재라벨 중앙 44.5%), 원문 재확인 없는 일괄 재라벨/제외는 금지다.
//   미기록 일괄 별도 입력은 오히려 악화(45.6%, 과소30+ 52.5%)된다.
// - 수치 핀은 현재 풀(수집 973·임베딩 712) 기준 비교 전용이다. 6탄 시점
//   풀(929·671, 대표 n=366)에서 병행 수집으로 늘었다. 풀이나 엔진이
//   바뀌면 왜 바뀌었는지 분리해 적고 핀을 갱신한다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { replayPool, shadowSlices, wasteLabelShadow, WASTE_LABEL_CRITERIA } from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const r = wasteLabelShadow(POOL_ROWS, structured);

ok(POOL_META.collected === 973 && POOL_META.embedded === 712, `핀 기준 풀 수집 ${POOL_META.collected}·임베딩 ${POOL_META.embedded} (6탄 929·671에서 병행 수집으로 증가)`);
ok(/사후 선택 금지/.test(WASTE_LABEL_CRITERIA.preregistered), '의심 기준 사전 정의·사후 선택 금지 명시');
ok(r.baseMismatch === 0, '반사실(포함/별도 입력)이 현행 라벨에서 replay 예측을 정확히 복제');
ok(r.reprN === 408 && r.scenarios.baseRepr.mape === 44.3 && r.scenarios.baseRepr.biasMedian === -22.1 && r.scenarios.baseRepr.under30 === 41.7,
  `기준 대표 n=${r.reprN} MAPE ${r.scenarios.baseRepr.mape}% bias중앙 ${r.scenarios.baseRepr.biasMedian}% 과소30+ ${r.scenarios.baseRepr.under30}%`);
ok(r.targetN === 218 && r.scenarios.baseTarget.mape === 39.6, `대상 전체철거+원복 n=${r.targetN} MAPE ${r.scenarios.baseTarget.mape}%`);

// 라벨별: 별도 명시는 1건뿐, 포함 명시가 미기록보다 나쁘다, -2는 극단 과대
{
  const incl = r.byLabel[1]; const sep = r.byLabel[0]; const unk = r.byLabel[-1]; const est = r.byLabel[-2];
  ok(incl.n === 110 && incl.mape === 42.1 && incl.biasMedian === -15.4 && incl.under30 === 35.5,
    `포함 명시(1) n=${incl.n} MAPE ${incl.mape}% bias중앙 ${incl.biasMedian}% 과소30+ ${incl.under30}%`);
  ok(sep.n === 1, `별도 명시(0) n=${sep.n} — 자격화 실체는 포함·미기록 내부 혼합`);
  ok(unk.n === 101 && unk.mape === 31.9 && unk.biasMedian === -1.5,
    `미기록(-1) n=${unk.n} MAPE ${unk.mape}% bias중앙 ${unk.biasMedian}% (포함 명시보다 양호)`);
  ok(est.n === 6 && est.mape === 121.6 && est.biasMedian === 116,
    `추정별도(-2) n=${est.n} MAPE ${est.mape}% bias중앙 ${est.biasMedian}% (엔진 포함 계산 과대)`);
  ok(r.byGroupLabel['원복'][1].biasMedian === -20.3 && r.byGroupLabel['원복'][-1].biasMedian === 19.8,
    `원복 bias중앙 포함 ${r.byGroupLabel['원복'][1].biasMedian}% vs 미기록 ${r.byGroupLabel['원복'][-1].biasMedian}% — 라벨이 금액 수준과 엇갈림`);
}

// 의심 규모(사전 정의 기준)와 교집합
{
  ok(r.suspect.critA.n === 27 && r.suspect.critA.byLabel[1] === 18 && r.suspect.critA.byLabel[-1] === 9,
    `기준A n=${r.suspect.critA.n} (포함 ${r.suspect.critA.byLabel[1]}·미기록 ${r.suspect.critA.byLabel[-1]})`);
  ok(r.suspect.critB.n === 32 && r.suspect.arithmetic.n === 15 && r.overlap.critAandB === 18 && r.overlap.anySuspect === 42,
    `기준B n=${r.suspect.critB.n} · 산술기준 n=${r.suspect.arithmetic.n} · A∩B ${r.overlap.critAandB} · 어느 기준이든 ${r.overlap.anySuspect}건 (A/B 비포함)`);
  ok(r.suspect.critA.summary.mape === 89.4 && r.suspect.critA.relabeledSummary.mape === 27.6,
    `기준A 행 MAPE ${r.suspect.critA.summary.mape}% → 재라벨 후 ${r.suspect.critA.relabeledSummary.mape}% (폐기물 몫으로 설명 안 되는 잔여 오차 존재)`);
}

// 섀도 시나리오: 재라벨이 제외보다 낫고 과소 방어 무악화, 일괄 별도는 악화
{
  const s = r.scenarios;
  ok(s.excludeCritA.n === 381 && s.excludeCritA.mape === 41.1 && s.excludeCritA.under30 === 44.6,
    `기준A 제외 대표 n=${s.excludeCritA.n} MAPE ${s.excludeCritA.mape}% 과소30+ ${s.excludeCritA.under30}% (악화)`);
  ok(s.relabelCritA.mape === 40.2 && s.relabelCritA.under30 === 41.7 && s.relabelCritA.wmape2 === 65.4,
    `기준A 재라벨 대표 MAPE ${s.relabelCritA.mape}% 과소30+ ${s.relabelCritA.under30}% wMAPE2 ${s.relabelCritA.wmape2}%`);
  ok(s.relabelCritB.mape === 39.7 && s.relabelArithmetic.mape === 41.7,
    `기준B 재라벨 MAPE ${s.relabelCritB.mape}% · 산술기준 재라벨 MAPE ${s.relabelArithmetic.mape}%`);
  ok(s.relabelMinus2.mape === 43, `추정별도(-2) 재라벨 MAPE ${s.relabelMinus2.mape}% (금액 역추론 라벨, 누출 상한 참고)`);
  ok(s.relabelUnknown.mape === 45.6 && s.relabelUnknown.under30 === 52.7,
    `미기록·추정별도 일괄 별도 입력 MAPE ${s.relabelUnknown.mape}% 과소30+ ${s.relabelUnknown.under30}% — 일괄 별도 금지 근거`);
}

// 기계적 개선 벤치마크: 무작위 제외/재라벨로는 개선이 안 나온다
{
  const b = r.benchmark;
  ok(b.k === 27 && b.randomExcludeMape.median === 44.7 && b.worstExcludeMape === 39.6,
    `무작위 27건 제외 대표 MAPE 중앙 ${b.randomExcludeMape.median}% vs 기준A 제외 41.1% vs 최악오차 제외 ${b.worstExcludeMape}%`);
  ok(b.randomRelabelMape.median === 44.6 && b.randomRelabelMape.p10 === 43.9,
    `무작위 27건 재라벨 대표 MAPE 중앙 ${b.randomRelabelMape.median}% (p10 ${b.randomRelabelMape.p10}%) vs 기준A 재라벨 40.2% — 오차 선택의 기계적 성분 병기 필수`);
}

// 하네스 병기(shadowSlices) 행이 같은 수치를 내고 섀도 표시를 단다
{
  const shadow = shadowSlices(POOL_ROWS, structured, []);
  const s = shadow.slices;
  ok(s['폐기물 라벨 포함 명시(1)(전체·원복)'].n === 110 && s['폐기물 라벨 포함 명시(1)(전체·원복)'].shadow === true,
    '병기 라벨 행 존재·섀도 표시');
  ok(s['대표 라벨 의심 기준A 재라벨(별도 입력)'].mape === 40.2
    && s['대표 미기록·추정별도 별도 입력'].mape === 45.6
    && shadow.wasteLabel.suspect.critA.n === 27,
    '병기 재라벨 행이 섀도 스크립트 수치와 일치');
  ok(s['대표(structured·부분 제외) 기준선'].n === 408 && s['대표(structured·부분 제외) 기준선'].mape === 44.3,
    '병기가 대표 기준선을 바꾸지 않음');
}

console.log(`\naccuracy-waste-label-v570: ${n} checks passed`);
