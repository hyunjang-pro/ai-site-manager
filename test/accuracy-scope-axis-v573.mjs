// 범위 식별 축 섀도 핀 (2026-12-24, 정확도 착수 9탄)
// - 8탄 결론(저가 실체=범위 얇음+지원금 총액 패턴)을 식별 축 후보로
//   만들 수 있는지 섀도로 검증한 수치를 고정한다. 상세·축 설계·게이트
//   안은 ~/workspace/ai-site-manager/accuracy-scope-axis-2026-12-24.md.
// - 측정·병기 전용이다. 대표 정의·라벨·가격 계수·가격정책을 바꾸지
//   않으며, 축 신설·가격 반영은 Don 결정이다.
// - 풀은 라운드마다 자라므로 정확 건수 대신 정의·관계·밴드를 고정한다.
//   밴드를 벗어나면 대리변수 정의를 오차에 맞춰 고치지 말고 원문
//   패턴부터 다시 확인한다.
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { replayPool, scopeAxisShadow, thinScopePatternsOf } from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

// 대리변수 정의 핀 (8탄 원문 표기 그대로)
ok(thinScopePatternsOf('학원 원상복구(가벽·가구 철거, 바닥·천장 복구 없음)').includes('noRestore'),
  '복구 없음 표기는 noRestore');
ok(thinScopePatternsOf('카페 전체철거(가벽·바닥·집기, 천장 철거 없음)').includes('noSurfaceDemo'),
  '천장 철거 없음 표기는 noSurfaceDemo');
ok(thinScopePatternsOf('프랜차이즈 카페 전체철거(벽체·바닥·천장 일부, 집기 없음)').includes('partialCeiling'),
  '천장 일부 표기는 partialCeiling');
ok(thinScopePatternsOf('천장 텍스 원상복구 철거').includes('singleTradeTitle')
  && thinScopePatternsOf('샷시 원상복구 철거').includes('singleTradeTitle'),
  '단일공정 제목형 요약은 singleTradeTitle');
ok(thinScopePatternsOf('음식점 원상복구(주방집기·덕트·가벽 등, 공개 견적)').length === 0
  && thinScopePatternsOf('빌라 내부 바닥·벽체·화장실·붙박이가구·폐기물 포함').length === 0,
  '얇음 표기 없는 요약은 얇음으로 잡지 않는다');
ok(thinScopePatternsOf('').length === 0 && thinScopePatternsOf(null).length === 0, '빈 요약은 얇음 아님');

// 8탄 기준A 27건 (accuracy-waste-review-v571 VERDICT 키와 동일 집합)
const CRIT_A_IDS = [
  'X-024', 'R14-006', 'R14-009', 'R14-011', 'R14-012', 'X2-R04', 'X2-R06',
  'X4-026', 'X4-029', 'X4-032', 'X6B-003', 'X6B-012', 'X6B-013', 'X6C-015',
  'X7-014', 'X8-022', 'DB-175', 'DB-198', 'DB-205', 'DB-220', 'DB-224',
  'X188-001', 'X188-004', 'X188-006', 'X190-002', 'X190-003', 'X210-001',
];

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const predBefore = structured.map((r) => `${r.id}:${r.predClient}:${r.predCost}`).join('|');
const r = scopeAxisShadow(POOL_ROWS, structured, { critAIds: CRIT_A_IDS });
ok(structured.map((x) => `${x.id}:${x.predClient}:${x.predCost}`).join('|') === predBefore,
  '섀도는 구조화 예측 금액을 바꾸지 않는다 (금액 불변)');

// 얇음 행: 소수지만 오차 기여가 크고 방향이 과대 한쪽이다
ok(r.thinN >= 10 && r.thinN <= 30, `얇음 행 n=${r.thinN} (대상 n=${r.targetN}의 소수)`);
ok(r.scenarios.thin.mape >= 60 && r.scenarios.thin.biasMedian >= 40,
  `얇음 행 MAPE ${r.scenarios.thin.mape}% · bias중앙 +${r.scenarios.thin.biasMedian}% (과대 방향)`);
ok(r.scenarios.thin.over30 >= 60 && r.scenarios.thin.under30 <= 10,
  `얇음 행 과대30+ ${r.scenarios.thin.over30}% · 과소30+ ${r.scenarios.thin.under30}%`);
ok(r.scenarios.thin.errSharePct >= 4,
  `얇음 행 대표 오차 기여 ${r.scenarios.thin.errSharePct}% (건수 비중보다 큼)`);

// 지원금 해당 자체는 오차 축이 아니다 — 얇음과 겹칠 때만 크다
ok(r.cross.subsidy1NotThin.mape < r.cross.neither.mape,
  `지원금 해당∩얇음 아님 MAPE ${r.cross.subsidy1NotThin.mape}% < 둘 다 아님 ${r.cross.neither.mape}% (지원금 단독은 저가 축 아님)`);
ok(r.cross.thinSubsidy1.mape >= 60 && r.cross.thinSubsidy1.biasMedian >= 40,
  `얇음∩지원금 해당 MAPE ${r.cross.thinSubsidy1.mape}% · bias중앙 +${r.cross.thinSubsidy1.biasMedian}%`);
ok(r.bySubsidy[-2].mape >= 80,
  `지원금 차감추정(-2) MAPE ${r.bySubsidy[-2].mape}% (금액 역추론 라벨, 누출 상한 참고만)`);

// 반사실: 기존 프로필 재가격만으로 대표 MAPE가 무작위 벤치마크보다 낫다
const base = r.scenarios.baseRepr.mape;
ok(r.counterfactuals.fixture.repr.mape <= base - 1,
  `얇음→집기만 재가격 대표 MAPE ${base}%→${r.counterfactuals.fixture.repr.mape}%`);
ok(r.counterfactuals.finish.repr.mape <= base - 1,
  `얇음→마감만 재가격 대표 MAPE ${base}%→${r.counterfactuals.finish.repr.mape}%`);
ok(r.counterfactuals.fixture.thin.mape < r.scenarios.thin.mape / 2,
  `집기만 재가격 시 얇음 행 MAPE ${r.scenarios.thin.mape}%→${r.counterfactuals.fixture.thin.mape}%`);
ok(r.benchmark.randomFixtureMape.median > r.counterfactuals.fixture.repr.mape,
  `무작위 ${r.benchmark.k}건 집기만 재가격 중앙 ${r.benchmark.randomFixtureMape.median}%보다 얇음 재가격이 낫다 (기계적 개선 아님)`);
ok(r.counterfactuals.oracleBest.leakage === true
  && r.counterfactuals.oracleBest.repr.mape <= r.counterfactuals.fixture.repr.mape,
  '행별 최선(oracle)은 누출 상한으로만 병기');

// 8탄 기준A와의 겹침 — 대리변수 하한으로도 상당수가 설명된다
ok(r.critAOverlap.thinOrSubsidy1InCritA >= 10,
  `기준A 27건 중 얇음∪지원금 해당 ${r.critAOverlap.thinOrSubsidy1InCritA}건 (요약 대리변수 하한)`);

console.log(`\naccuracy-scope-axis-v573: ${n} checks passed`);
