// 재라벨 반영 회귀 (2026-12-16): 전체철거 102건 재라벨을 구간·유사사례·풀에 실제 반영.
// - 폐기물 별도 식별 완료 시 조건부 구간 + 신뢰도 낮음 해제, net 이중 이동 금지
// - 풀: 저가 산술 추정 -2 인코딩 15건, 제목 범위 재분류(strip8/finish2/restore1),
//   부가세 포함 금액 공급가 환산
// - 매칭: 포함/미답 현장 top5에 추정 사례·마감/원복 오라벨이 붙지 않음
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { estimateInterval } from '../src/lib/engine/interval.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { similarCases } from '../src/lib/reference.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };

const ctx = {
  trade: 'demolition', kind: 'full', pyung: 40, price: 255, durationKind: 'oneDay',
  durationKnown: true, scopeConfirmed: true, breakingKnown: true, placeKnown: true,
  floorKnown: true, subsidyNeeded: true,
};
// 식별 전: 저가 구간 신뢰도 낮음 유지
const unknown = estimateInterval({ ...ctx, wasteKnown: false, subsidyKnown: false });
ok('식별 전 신뢰도 낮음', unknown.confidence.level === 'low', unknown.confidence.level);
ok('식별 전 질문 남음', unknown.questions.some((q) => q.id === 'waste') && unknown.questions.some((q) => q.id === 'subsidy'));
// 포함 식별 완료: 신뢰도 낮음 해제
const incl = estimateInterval({ ...ctx, wasteKnown: true, wasteExcluded: false, subsidyKnown: true, subsidyBasis: 'gross' });
ok('포함 식별 후 신뢰도 보통', incl.confidence.level === 'mid', incl.confidence.level);
ok('포함 식별 후 질문 없음', incl.questions.length === 0, JSON.stringify(incl.questions));
// 별도 식별 완료: 조건부 구간(중앙값이 가격 아래), net 이중 이동 없음, 이유 문구
const excl = estimateInterval({ ...ctx, price: 164, wasteKnown: true, wasteExcluded: true, subsidyKnown: true, subsidyBasis: 'net' });
ok('별도 식별 신뢰도 보통', excl.confidence.level === 'mid', excl.confidence.level);
ok('별도 구간 중앙값<가격', excl.median < 164, String(excl.median));
ok('별도 구간 순서', excl.wideLow <= excl.typicalLow && excl.typicalLow <= excl.median
  && excl.median <= excl.typicalHigh && excl.typicalHigh <= excl.wideHigh, JSON.stringify(excl));
ok('별도 이유에 폐기물 별도', /폐기물 별도/.test(excl.confidence.reason), excl.confidence.reason);
ok('별도 basis 조건부', /폐기물 별도로 식별/.test(excl.basis), excl.basis);
// 폐기물만 답하고 지원금 미답이면 식별 미완료 — 조건부 구간 아님
const half = estimateInterval({ ...ctx, price: 164, wasteKnown: true, wasteExcluded: true, subsidyKnown: false });
ok('지원금 미답이면 조건부 아님', !/폐기물 별도로 식별/.test(half.basis), half.basis);
ok('지원금 미답 질문 남음', half.questions.some((q) => q.id === 'subsidy'));

// 풀 재라벨 인코딩
ok('저가 추정 폐기물 -2 8건', POOL_ROWS.filter((r) => r[9] === -2).length === 8); // 라운드34 DB 중복 제거로 15→13, 102차 13→12, 103차 extra190 임베딩 DB행 12건 제거로 12→8
ok('저가 추정 지원금 -2 8건(1건은 제목 총액)', POOL_ROWS.filter((r) => r[10] === -2).length === 8); // 라운드34 DB 중복 제거로 14→12, 102차 12→11, 103차 extra190 임베딩 DB행 제거로 11→8
const dbFull = POOL_ROWS.filter((r) => r[0].startsWith('DB-'));
ok('뜯기만 재분류 5건', dbFull.filter((r) => r[2] === 'strip').length === 5, // 라운드34 DB 중복 제거로 8→7, 103차 extra190 임베딩 DB행 제거로 7→6, 117차 DB-34 범위확인 행 대체로 6→5
  String(dbFull.filter((r) => r[2] === 'strip').length));
ok('마감 재분류 2건', dbFull.filter((r) => r[2] === 'finish').length === 2);
ok('추정 노트 표기', POOL_ROWS.filter((r) => r[9] === -2).every((r) => /추정\(저가 산술, 미확인\)/.test(r[14])));
// 부가세 포함 → 공급가 환산 (930→845.5 등)
const vat = Object.fromEntries(POOL_ROWS.filter((r) => ['X2-T05', 'X2-T10', 'X2-T15'].includes(r[0])).map((r) => [r[0], r[4]]));
ok('부가세 환산', vat['X2-T05'] === 845.5 && vat['X2-T10'] === 818.2 && vat['X2-T15'] === 1090.9, JSON.stringify(vat));

// 매칭 오염: 포함/미답 top5에 추정 사례 없음, 별도 답에서는 비교군으로 등장
function query(pyung, waste, notes) {
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: String(pyung), sizeUnit: '평', notes } });
  c.survey = { ...(c.survey || {}), wasteIncluded: waste === 'incl', wasteExcluded: waste === 'excl' };
  return (similarCases(c, { trade: 'demolition', clientPrice: pyung * 8, demolitionKind: 'full' }).items || []).slice(0, 5);
}
for (const waste of ['incl', 'unknown']) {
  let inferred = 0; let finishRestore = 0;
  for (const pyung of [15, 20, 24, 30, 40, 50, 60, 80]) {
    for (const notes of ['상가 전체 철거', '아파트 전체 철거']) {
      const items = query(pyung, waste, notes);
      inferred += items.filter((i) => i.meta?.wasteInferred).length;
      finishRestore += items.filter((i) => i.tier === 'nodetail' && ['finish', 'restore'].includes(i.meta?.scope)).length;
    }
  }
  ok(`매칭 ${waste} 추정 사례 top5 없음`, inferred === 0, String(inferred));
  ok(`매칭 ${waste} 마감/원복 오라벨 top5 없음`, finishRestore === 0, String(finishRestore));
}
let exclInferred = 0; let labelOk = true;
for (const pyung of [20, 30, 40, 60, 80]) {
  const items = query(pyung, 'excl', '상가 전체 철거');
  exclInferred += items.filter((i) => i.meta?.wasteInferred).length;
  for (const i of items.filter((x) => x.meta?.wasteInferred)) {
    if (!/추정\(미확인\)/.test(i.wasteLabel) || !/직접 비교 금지/.test(i.ratioLabel)) labelOk = false;
  }
}
ok('매칭 별도 답 추정 사례 등장', exclInferred > 0, String(exclInferred));
ok('추정 사례 라벨', labelOk);

// 가격 경로 연결: 폐기물 별도 답이 구간까지 닿는다 (pricing → interval)
{
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: '40', sizeUnit: '평', notes: '상가 전체 철거' } });
  c.calibrationVersion = 3;
  c.demolition = { ...c.demolition, durationKind: 'oneDay', scopeKind: 'strip', scopeConfirmed: true };
  c.survey = { ...(c.survey || {}), wasteExcluded: true, wasteIncluded: false, subsidyBasis: 'net' };
  const calc = computeEstimate(c);
  ok('가격 경로 조건부 구간', /폐기물 별도로 식별/.test(calc.interval.basis), calc.interval.basis);
  ok('가격 경로 신뢰도 보통', calc.interval.confidence.level === 'mid', calc.interval.confidence.level);
}

if (errors.length) { console.error(`FAIL ${errors.length}/${count}`); errors.forEach((e) => console.error(' -', e)); process.exit(1); }
console.log(`relabel-apply-v350: ${count}건 통과`);
