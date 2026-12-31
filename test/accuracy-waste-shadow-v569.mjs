// 폐기물 동시 재보정 섀도/CV 회귀 (2026-12-23, 정확도 착수 6탄)
// - 측정 전용이다. 가격 계수·대표 지표 정의를 바꾸지 않으며, 재보정 적용은
//   Don 결정이다. 판정: MAPE 최적 재보정은 폐기물을 정액 수준으로 줄이는
//   퇴행 해법이고 과소30+·wMAPE2를 악화시킨다 — MAPE 개선과 과소 방어를
//   맞바꾸는 거래이며 파라미터도 fold 간 불안정하다.
// - 수치 핀은 현재 풀(수집 944·임베딩 684) 기준 비교 전용이다. 풀이나
//   엔진이 바뀌면 왜 바뀌었는지 분리해 적고 핀을 갱신한다.
import { runWasteShadow } from '../scripts/accuracy-waste-shadow.mjs';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

const r = runWasteShadow();
ok(r.pool.collected === 944 && r.pool.embedded === 684, `핀 기준 풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded}`);
ok(r.baseMismatch === 0, '섀도 동등 변환(W만 변경)이 현행 파라미터에서 replay 예측을 정확히 복제');
ok(r.base.repr.n === 385 && r.base.repr.mape === 44 && r.base.repr.biasMed === -20.3 && r.base.repr.under30 === 39.7,
  `기준 대표 n=${r.base.repr.n} MAPE ${r.base.repr.mape}% bias중앙 ${r.base.repr.biasMed}% 과소30+ ${r.base.repr.under30}%`);
ok(r.base.demo.n === 221 && r.base.demo.mape === 39.3 && r.base.demo.wmape2 === 56.5,
  `기준 철거(부분 제외) n=${r.base.demo.n} MAPE ${r.base.demo.mape}% wMAPE2 ${r.base.demo.wmape2}%`);

const free = r.variants['자유 그리드(MAPE 최적)'];
ok(Math.abs(free.insampleApproxDemo.mape - free.insampleExact.demo.mape) <= 0.2,
  `탐색 근사 vs 정확 재계산 MAPE 차이 ${Math.abs(free.insampleApproxDemo.mape - free.insampleExact.demo.mape).toFixed(1)}%p 이내`);
ok(free.cvExact.repr.mape === 42.7 && free.cvExact.repr.under30 === 48.3 && free.cvExact.repr.wmape2 === 71.4,
  `자유 그리드 CV 대표 MAPE ${free.cvExact.repr.mape}% (기준 44)이나 과소30+ ${free.cvExact.repr.under30}%·wMAPE2 ${free.cvExact.repr.wmape2}% 악화`);
{
  const units = free.foldParams.map((f) => f.params.unit);
  ok(Math.max(...units) - Math.min(...units) >= 10,
    `fold 단가 범위: ${units.join('/')}만 — extra224·225 임베딩 후 범위 30만+→10만으로 축소됐으나 여전히 fold 간 상이, 방향(폐기물 축소)만 일관`);
}

const real = r.variants['실비 단가 고정 unit=75'];
ok(real.insampleParams.tf === 0.1 && real.cvExact.repr.mape === 42.3 && real.cvExact.repr.under30 === 44.7,
  `실비 75만 고정해도 MAPE 최적 톤수계수는 경계 tf=${real.insampleParams.tf} (물리적 톤수 아님), CV 과소30+ ${real.cvExact.repr.under30}% 악화`);

const wopt = r.variants['자유 그리드(wMAPE2 최적)'];
ok(wopt.cvExact.repr.mape === 44.3 && wopt.cvExact.repr.under30 === 37.7 && wopt.cvExact.repr.wmape2 === 67.6,
  `wMAPE2 최적 CV 대표 MAPE ${wopt.cvExact.repr.mape}% (기준 대비 악화) 과소30+ ${wopt.cvExact.repr.under30}% wMAPE2 ${wopt.cvExact.repr.wmape2}%`);

const solo = r.scenarios['단독 실비 인상(tf1,unit75,off0)'];
ok(solo.repr.mape === 56.3, `단독 실비 인상 대표 MAPE ${solo.repr.mape}% 붕괴 재확인 (기각 유지)`);
const balanced = r.scenarios['동시 재보정(tf0.35,unit75,off0)'];
ok(balanced.repr.mape === 43.2 && balanced.repr.wmape2 === 67.4 && balanced.repr.under30 === 40,
  `균형점 tf0.35·unit75 대표 MAPE ${balanced.repr.mape}% wMAPE2 ${balanced.repr.wmape2}% 과소30+ ${balanced.repr.under30}% (사후 시나리오, CV 선택 아님)`);
const removed = r.scenarios['폐기물 제거(tf0,off0)'];
ok(removed.repr.mape === 42.2 && removed.repr.under30 === 51.4,
  `폐기물 제거조차 MAPE ${removed.repr.mape}% — 실제 금액에 폐기물이 온전히 안 들어간 라벨 문제의 증거, 과소30+ ${removed.repr.under30}%`);

console.log(`\naccuracy-waste-shadow-v569: ${n} checks passed`);
