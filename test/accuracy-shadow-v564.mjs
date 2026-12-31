// 하네스 병기(섀도/참고) 지표 회귀 (2026-12-23, 정확도 회의 결론 착수 축)
// - 대표 지표(structured·부분철거 제외) 정의는 바꾸지 않는다. 병기는 전부
//   "섀도/참고 — 대표 아님"이며 대표 편입·가격 반영은 Don 결정이다.
// - 수치 핀은 현재 풀(수집 973·임베딩 712) 기준 비교 전용이다. 풀이나
//   엔진이 바뀌면 왜 바뀌었는지 분리해 적고 핀을 갱신한다. 동결셋으로
//   튜닝해 핀을 맞추는 것은 금지다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { replayPool, summarizeReplay, shadowSlices, SHADOW_NOTE } from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

const cache = new Map();
const structured = replayPool(POOL_ROWS, { mode: 'structured', cache }).results;
const note = replayPool(POOL_ROWS, { mode: 'note', cache }).results;
const shadow = shadowSlices(POOL_ROWS, structured, note);
const s = shadow.slices;

ok(POOL_META.collected === 973 && POOL_META.embedded === 712, `핀 기준 풀 수집 ${POOL_META.collected}·임베딩 ${POOL_META.embedded}`);
ok(shadow.note === SHADOW_NOTE && Object.values(s).every((x) => x.shadow === true && x.note === SHADOW_NOTE),
  '모든 병기 슬라이스에 섀도/참고 — 대표 아님 명시');

// 대표 정의 무변경: 병기 기준선이 기존 대표 집계와 동일해야 한다
{
  const repr = summarizeReplay(structured.filter((r) => r.group !== '부분철거'));
  const base = s['대표(structured·부분 제외) 기준선'];
  ok(base.n === repr.n && base.mape === repr.mape && base.n === 408 && base.mape === 44.3,
    `대표 기준선 n=${base.n} MAPE ${base.mape}% (병기가 대표를 바꾸지 않음)`);
}

// 1. combined 자격화 섀도 (fullInterior)
{
  const c = s['combined 구성미기록 fullInterior'];
  const full = s['combined 중 전체범위 행만 fullInterior'];
  const joined = s['대표+combined 편입 시'];
  ok(c.n === 47 && c.mape === 42.6 && c.biasMedian === -36, `combined fullInterior n=${c.n} MAPE ${c.mape}% bias중앙 ${c.biasMedian}%`);
  ok(full.n === 42 && full.mape === 37.4, `combined 전체범위 행만 n=${full.n} MAPE ${full.mape}%`);
  ok(joined.n === 455 && joined.mape === 44.1, `대표+combined 편입 시 n=${joined.n} MAPE ${joined.mape}%`);
}

// 2. 부분철거 섀도 (note 투입·범위확인)
{
  const p = s['부분철거 note투입(범위확인)'];
  ok(p.n === 117 && p.mape === 74.4, `부분철거 note투입 n=${p.n} MAPE ${p.mape}%`);
}

// 3. 부분 범위 라벨 플래그 (사전등록 전 참고)
{
  const excl = s['대표에서 부분범위 라벨 제외(사전등록 전 참고)'];
  ok(shadow.partialScopeLabel.flaggedN === 6 && s['부분범위 라벨 행(사전등록 전 참고)'].n === 6,
    `부분범위 라벨 행 ${shadow.partialScopeLabel.flaggedN}건`);
  ok(excl.n === 402 && excl.mape === 41.2, `라벨 제외 시 대표 n=${excl.n} MAPE ${excl.mape}% (사전등록 전 참고)`);
}

// 4. 마진0/손님가 분리 (대표 전체 + 시공 셀×기준)
{
  const m0 = s['대표 마진0 행(원가기준)'];
  const cl = s['대표 손님가 행'];
  ok(m0.n === 69 && m0.mape === 51.2 && m0.biasMedian === -37.3, `대표 마진0 n=${m0.n} MAPE ${m0.mape}% bias중앙 ${m0.biasMedian}%`);
  ok(cl.n === 339 && cl.mape === 42.9 && cl.biasMedian === -18.4, `대표 손님가 n=${cl.n} MAPE ${cl.mape}% bias중앙 ${cl.biasMedian}%`);
  const cells = [
    ['시공 도배·장판 마진0 행(원가기준)', 34, 42.8, -42.5],
    ['시공 도배·장판 손님가 행', 63, 59, -54.9],
    ['시공 욕실 마진0 행(원가기준)', 15, 54.6, -28.5],
    ['시공 욕실 손님가 행', 40, 37.7, -26.4],
    ['시공 주방 마진0 행(원가기준)', 13, 81.2, -23.8],
    ['시공 주방 손님가 행', 18, 36.6, -23.9],
  ];
  for (const [name, en, emape, ebias] of cells) {
    const x = s[name];
    ok(x && x.n === en && x.mape === emape && x.biasMedian === ebias,
      `${name} n=${x?.n} MAPE ${x?.mape}% bias중앙 ${x?.biasMedian}%`);
  }
}

// 5. 계수^0.25 부분교정 섀도 (시공 셀·클러스터 CV)
{
  const a = s['대표+시공 계수^0.25 부분교정(CV)'];
  const base = s['대표(structured·부분 제외) 기준선'];
  ok(a.n === 408 && a.mape === 44.1 && a.under30 === 38.7,
    `계수^0.25 대표 MAPE ${base.mape}→${a.mape}% 과소30+ ${base.under30}→${a.under30}%`);
}

console.log(`accuracy-shadow-v564: ${n} checks passed`);
