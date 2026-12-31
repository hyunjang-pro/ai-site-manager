// 식별 완료 조건부 오차 추정 섀도 핀 (2026-12-24, 정확도 착수 11탄)
// - 식별 축 13개+범위 깊이 답이 전부 주어졌을 때 오차가 어디까지
//   내려가는지, 요약에 정보 있는 행만 골라 반사실 재가격한 수치를
//   고정한다. 상세·판정은
//   ~/workspace/ai-site-manager/accuracy-conditional-2026-12-24.md.
// - 측정·병기 전용이다. 대표 정의·라벨·가격 계수·가격정책을 바꾸지
//   않으며, 축 가격 반영·프로필 선택은 Don 결정이다.
// - 풀은 라운드마다 자라므로 정확 건수 대신 정의·관계·밴드를 고정한다.
//   밴드를 벗어나면 추출 정의를 오차에 맞춰 고치지 말고 요약 표기
//   패턴부터 다시 확인한다.
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { replayPool } from '../src/lib/replayMeasure.js';
import { identifyInfoOf, conditionalShadow } from '../src/lib/conditionalShadow.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const infoOf = (note, trade = 'demolition', scope = 'full') => identifyInfoOf({
  id: 'T', trade, scope, size: 30, amount: 0, grade: 'B', region: '', place: 'r',
  waste: 1, subsidy: -1, detail: true, tags: [], title: '', note, cluster: '', margin0: false,
});

// 추출 정의 핀 — 명시 값만, 금액 숫자는 읽지 않는다
ok(infoOf('욕실 2곳 덧방 전제 도기 공종만', 'bathroom', 'remodel').kans === 2, '욕실 2곳은 칸수 2');
ok(infoOf('욕실 본문 1곳만 서술·칸수 명시 없음', 'bathroom', 'remodel').kans === null,
  '칸수 명시 없음 문구는 칸수 정보 아님');
ok(infoOf('철거공 6일분+잡부 3일분+폐기물 6.27톤').labor?.kind === 'roleDays'
  && infoOf('철거공 6일분+잡부 3일분').labor.manDays === 9, '역할별 일수는 품수 정보');
ok(infoOf('욕실 인력 4품').labor?.kind === 'manDaysOnly', 'N품만은 역할 구성 미상(미정량)');
ok(infoOf('폐기물 6.27톤').vehicles?.trucks === 3, '폐기물 톤수는 엔진 환산 ceil(톤/2.5) 대수');
ok(infoOf('폐기물 처리 2.5톤 4대+혼합 폐기물 처리 2.5톤 3대').vehicles?.trucks === 7,
  '톤+대 명시는 합산');
ok(infoOf('20톤급 굴착기 압쇄기 해체. 폐기물 포함 여부 미표기').vehicles === null,
  '굴착기 톤급은 차량 답 아님');
ok(infoOf('조적벽 새로 쌓기, 벽 도장').wall === null, '조적벽 신축은 철거 벽 종류 답 아님');
ok(infoOf('조적벽·천정·바닥 철거').wall === 'masonry', '조적벽 철거는 벽 종류 답');
ok(infoOf('안방 욕조 철거, 젠다이 시공', 'bathroom', 'remodel').extras.bathroom?.join() === 'zentai',
  '욕조 철거 언급은 부가공정 포함 답 아님');
ok(infoOf('600각 포세린, 욕실 2곳', 'bathroom', 'remodel').grade === 'high', '600각은 고급 등급 답');

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const predBefore = structured.map((r) => `${r.id}:${r.predClient}:${r.predCost}`).join('|');
const r = conditionalShadow(POOL_ROWS, structured);
ok(structured.map((x) => `${x.id}:${x.predClient}:${x.predCost}`).join('|') === predBefore,
  '섀도는 구조화 예측 금액을 바꾸지 않는다 (금액 불변)');

// 커버리지 실태 — 완전 정보 행은 극소, 품수·차량·성상은 풀에서 검증 불가 수준
ok(r.scenarios.complete.n <= 10, `식별 정보 완전 행 n=${r.scenarios.complete.n} (조건부 직접 추정 불가)`);
ok(r.infoN > r.reprN * 0.3 && r.infoN < r.reprN * 0.7,
  `정보 있는 행 ${r.infoN}/${r.reprN} (부분 정보가 대부분)`);
for (const axis of ['품수', '차량', '성상']) {
  ok(r.byAxis[axis].coveragePct < 10, `${axis} 요약 커버리지 ${r.byAxis[axis].coveragePct}% (실사용 답 수집 전제)`);
}
ok(r.byAxis['칸수'].coveragePct > 50, `칸수 요약 커버리지 ${r.byAxis['칸수'].coveragePct}%`);

// 핵심 반사실 — 언급 정보 반영만으로는 대표 오차가 줄지 않는다
const base = r.scenarios.baseRepr.mape;
ok(base >= 38 && base <= 50, `기준 대표 MAPE ${base}%`);
ok(r.scenarios.allOnRepr.mape >= base - 1,
  `전부 켬 대표 MAPE ${base}%→${r.scenarios.allOnRepr.mape}% (언급 반영만으로 개선 없음)`);
ok(r.scenarios.oracleBestRepr.mape >= 32 && r.scenarios.oracleBestRepr.mape < base,
  `행별 최선(oracle, 누출 상한) MAPE ${r.scenarios.oracleBestRepr.mape}% — 15%와 큰 간격`);
ok(r.extrapolation.mape >= 35,
  `단순 외삽 MAPE ${r.extrapolation.mape}% (선택 편향 있어도 15% 근처 아님)`);

// 축별 기여 — 범위 깊이만 큰 개선, 칸수 단독 반영은 악화, 도배 부가는 개선
ok(r.byAxis['범위깊이'].reprCf.mape <= base - 1,
  `범위깊이(얇음→집기만) 대표 MAPE ${base}%→${r.byAxis['범위깊이'].reprCf.mape}%`);
ok(r.byAxis['칸수'].reprCf.mape >= base + 1,
  `칸수 단독 반영 대표 MAPE ${base}%→${r.byAxis['칸수'].reprCf.mape}% (방식·포함 식별 없이 악화)`);
ok(r.residual.kansSplit[2].cf.mape > r.residual.kansSplit[2].base.mape + 10,
  `욕실 2칸 행 칸수 반영 ${r.residual.kansSplit[2].base.mape}%→${r.residual.kansSplit[2].cf.mape}% (부분범위 라벨 겹침 ${r.residual.kansSplit[2].partialLabelN}/${r.residual.kansSplit[2].n})`);
ok(r.byAxis['도배부가'].cfInfo.mape < r.byAxis['도배부가'].baseInfo.mape - 5,
  `도배 부가 정보 행 ${r.byAxis['도배부가'].baseInfo.mape}%→${r.byAxis['도배부가'].cfInfo.mape}%`);
for (const axis of ['방개수', '천장', '주방형태']) {
  ok(r.byAxis[axis].changedN === 0, `${axis}은 가격 경로 없어 미정량(변화 0)`);
}

// 간격 원인 — 라벨 분산 바닥과 부분범위 라벨이 15%를 막는다
ok(r.floor.sameSignature.medianMape >= 28,
  `동일 구조화 서명 금액 중앙값 MAPE ${r.floor.sameSignature.medianMape}% (라벨 분산 바닥, n=${r.floor.sameSignature.n})`);
ok(r.residual.constructionPartialLabel.allOn.mape > r.residual.constructionPartialLabel.base.mape + 10,
  `시공 부분범위 라벨 행 전부 켬 ${r.residual.constructionPartialLabel.base.mape}%→${r.residual.constructionPartialLabel.allOn.mape}% (금액 기준 어긋남)`);
ok(r.residual.byGroup['도배·장판'].biasMedian <= -30,
  `도배·장판 잔차 bias중앙 ${r.residual.byGroup['도배·장판'].biasMedian}% (축 차이로 메워지지 않는 과소 편향)`);
ok(r.scenarios.baseInfo.mape > r.scenarios.baseNoInfo.mape,
  `정보 행 기준 MAPE ${r.scenarios.baseInfo.mape}% > 정보 없는 행 ${r.scenarios.baseNoInfo.mape}% (언급 선택 편향)`);

console.log(`\naccuracy-conditional-v575: ${n} checks passed`);
