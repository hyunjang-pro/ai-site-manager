// 라벨 스키마 v2 자격화 섀도 핀 (2026-12-24, 정확도 착수 10탄)
// - 기존 풀 행을 스키마 v2 자격으로 재정의할 수 있는지 섀도로 검증한
//   수치를 고정한다. 상세·체크리스트안은
//   ~/workspace/ai-site-manager/accuracy-label-schema-2026-12-24.md.
// - 측정·병기 전용이다. 대표 정의·라벨·가격 계수·가격정책을 바꾸지
//   않으며, 자격 등급의 대표 편입·신규 수집 채택은 Don 결정이다.
// - 풀은 라운드마다 자라므로 정확 건수 대신 정의·관계·밴드를 고정한다.
//   밴드를 벗어나면 정의를 오차에 맞춰 고치지 말고 원문 표기부터
//   다시 확인한다.
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { replayPool, labelSchemaShadow, labelSchemaV2Of, shadowSlices } from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

const row = (patch) => ({
  id: 'T', trade: 'demolition', scope: 'restore', size: 20, amount: 300,
  grade: 'B', region: '서울', place: 'c', waste: 1, subsidy: 0,
  detail: true, tags: [], title: '', note: '', cluster: '', margin0: false,
  ...patch,
});

// v2 필드 추출 정의 핀 (원문 명시만 채움, 역추론 금지)
ok(labelSchemaV2Of(row({ note: '가벽 철거, 복구마감 포함, 폐기물 포함' })).restoreFinish.value === 'incl',
  '복구마감 포함 명시는 restoreFinish=incl');
ok(labelSchemaV2Of(row({ note: '학원 원상복구(가벽·가구 철거, 바닥·천장 복구 없음)' })).restoreFinish.value === 'none',
  '복구 없음 명시는 restoreFinish=none');
ok(labelSchemaV2Of(row({ note: '음식점 원상복구(주방집기·덕트·가벽 등)' })).restoreFinish.value === 'unknown',
  '원상복구라는 범위 이름만으로는 복구 포함을 채우지 않는다');
ok(labelSchemaV2Of(row({ scope: 'full', note: '카페 전체철거(가벽·바닥·집기, 천장 철거 없음)' })).scopeDepth.value === 'thinExplicit',
  '얇음 표기는 scopeDepth=thinExplicit');
ok(labelSchemaV2Of(row({ scope: 'full', note: '가벽·바닥·집기 철거' })).scopeDepth.value === 'unknown',
  '품목 나열만으로는 범위 깊이를 채우지 않는다 (얇음 미명시≠전면)');
ok(labelSchemaV2Of(row({ subsidy: 1, note: '총 140만, 지원금 140만 차감 전' })).subsidyCapFit.value === 'capExplicit',
  '총액=지원금 명시는 subsidyCapFit=capExplicit');
ok(labelSchemaV2Of(row({ subsidy: 1, note: '폐업지원금 적용(차감 전 총액)' })).subsidyCapFit.value === 'unknown',
  '지원금 적용 명시만으로는 한도 맞춤을 채우지 않는다');
ok(labelSchemaV2Of(row({ waste: 1, note: '폐기물 처리 포함' })).wasteEvidence.value === 'A-explicit'
  && labelSchemaV2Of(row({ waste: 1, note: '가벽 철거' })).wasteEvidence.value === 'B-labelOnly'
  && labelSchemaV2Of(row({ waste: -1, note: '폐기물 처리 포함 여부 미명시' })).wasteEvidence.value === 'C-unknown'
  && labelSchemaV2Of(row({ waste: -2, note: '폐기물 별도·지원금 차감 추정' })).wasteEvidence.value === 'D-inferred',
  '폐기물 근거 등급 A/B/C/D 구분');
ok(labelSchemaV2Of(row({ waste: 1, note: '폐기물 별도 줄 포함' })).wasteEvidence.value === 'A-explicit',
  '폐기물 별도 줄 포함은 포함 명시로 읽는다');
ok(labelSchemaV2Of(row({ margin0: true, note: '공종 소계(마진0, 턴키 총액 아님)' })).amountBasis.value === 'margin0Subtotal'
  && labelSchemaV2Of(row({ note: '부가세 미표기 금액(환산 없음)' })).amountBasis.filled === false,
  '금액 기준: 마진0 문구는 채움, 부가세 미표기 문구는 채움 아님');
ok(labelSchemaV2Of(row({ waste: -2, subsidy: -2 })).grade === 'Q0',
  '누출 라벨(-2) 행은 자격 Q0');

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const predBefore = structured.map((r) => `${r.id}:${r.predClient}:${r.predCost}`).join('|');
const r = labelSchemaShadow(POOL_ROWS, structured);
ok(structured.map((x) => `${x.id}:${x.predClient}:${x.predCost}`).join('|') === predBefore,
  '섀도는 구조화 예측 금액을 바꾸지 않는다 (금액 불변)');

// ① 현행 라벨 결측·혼합 실태 (밴드)
ok(r.inventory.pool.waste[-1] / r.poolN >= 0.45,
  `폐기물 미기록(-1)이 풀의 ${Math.round(100 * r.inventory.pool.waste[-1] / r.poolN)}% (결측 다수)`);
ok(r.inventory.pool.subsidy[-1] / r.poolN >= 0.7,
  `지원금 미기록(-1)이 풀의 ${Math.round(100 * r.inventory.pool.subsidy[-1] / r.poolN)}% (결측 다수)`);
ok(r.inventory.pool.detailUnknownPhrase >= 100,
  `범위확인(detail)인데 미명시 문구 있는 행 ${r.inventory.pool.detailUnknownPhrase}건 (detail≠완전성)`);
ok(r.conflicts.pool.wasteUpgradeable <= 5 && r.conflicts.pool.subsidyUpgradeable <= 5,
  `원문 명시로 승격 가능한 미기록 행은 waste ${r.conflicts.pool.wasteUpgradeable}건·subsidy ${r.conflicts.pool.subsidyUpgradeable}건뿐 (소급 채움 불가)`);

// ② v2 커버리지 — 한도 맞춤·복구 포함은 소급 채움이 거의 안 된다
ok(r.coverage.pool.subsidyCapFit.coveragePct <= 2,
  `지원금 한도 맞춤 커버리지 ${r.coverage.pool.subsidyCapFit.filledN}/${r.coverage.pool.subsidyCapFit.applicableN} (${r.coverage.pool.subsidyCapFit.coveragePct}%)`);
ok(r.coverage.repr.restoreFinish.coveragePct <= 30,
  `복구 포함 커버리지(대표 원복) ${r.coverage.repr.restoreFinish.coveragePct}%`);
ok(r.coverage.repr.scopeDepth.coveragePct <= 35,
  `범위 깊이 커버리지(대표 철거) ${r.coverage.repr.scopeDepth.coveragePct}%`);
ok(r.coverage.pool.wasteEvidence.coveragePct <= 35,
  `폐기물 근거 A 커버리지(풀) ${r.coverage.pool.wasteEvidence.coveragePct}% (라벨 명시보다 훨씬 적음)`);

// ③ 자격 등급 — 완전 자격은 대표의 소수라 대표 대체 근거가 못 된다
ok(r.byGrade.Q2.n + r.byGrade.Q1.n + r.byGrade.Q0.n === r.reprN,
  `자격 등급이 대표를 분할한다 (Q2 ${r.byGrade.Q2.n}·Q1 ${r.byGrade.Q1.n}·Q0 ${r.byGrade.Q0.n} / 대표 ${r.reprN})`);
ok(r.byGrade.Q2.n >= 3 && r.byGrade.Q2.n / r.reprN <= 0.1,
  `완전 자격 Q2 n=${r.byGrade.Q2.n} (대표의 ${Math.round(1000 * r.byGrade.Q2.n / r.reprN) / 10}%, 대표 대체 불가 규모)`);
ok(r.scenarios.completeNoCapOnly.n > r.byGrade.Q2.n,
  `capFit 제외 시 완전 자격 ${r.byGrade.Q2.n}→${r.scenarios.completeNoCapOnly.n}건 (한도 맞춤이 병목)`);
ok(r.byGrade.Q0.mape < r.byGrade.Q1.mape,
  `Q0 MAPE ${r.byGrade.Q0.mape}% < Q1 ${r.byGrade.Q1.mape}% (자격↑=오차↓ 아님, 구성 편향)`);

// 하네스 병기 행 존재
const noteResults = replayPool(POOL_ROWS, { mode: 'note', cache: new Map() }).results;
const slices = shadowSlices(POOL_ROWS, structured, noteResults).slices;
for (const name of ['라벨 자격 Q2 완전(v2) 행만', '라벨 자격 Q1 부분 행', '라벨 자격 Q0 미자격 행', '완전 자격(capFit 제외 병기) 행만', '대표에서 라벨 자격 Q0 제외']) {
  ok(slices[name] && slices[name].shadow === true, `병기 행 존재: ${name} (n=${slices[name]?.n})`);
}

console.log(`\naccuracy-label-schema-v574: ${n} checks passed`);
