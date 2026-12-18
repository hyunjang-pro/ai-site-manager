// 라운드26 회귀: crossreview-r25 다음 1순위 — 어휘 추가가 아닌 구문 단위 백스톱.
//  1) 폐기물 주어 뒤 완료·책임 서술은 주어 명사구·행위자 사전과 무관하게
//     정확 반영(151만) 또는 확인 게이트(포함+완료). 요청형은 우리 일(243만).
//  2) "안 하기로/하지 않기로/그대로 두기로" 결정 구문은 명사 사전 밖
//     (후드·등·새시)도 게이트 차단 + 표적 정확(중문→중문, 새시→새시,
//     욕실 타일→타일·제목 유지). 정확 반영·부속품·일정 주어는 과차단 금지.
//  3) 가구 전언 구간 상업 맥락 격리 — 카페 사장님·학원·중고나라·당근이
//     현장 맥락·호칭으로 새지 않는다. 진짜 카페·학원 철거는 265만 유지.
//  4) P2: 철거 카드 무라벨 해소(평수 차이·미기록 비교기준), 요약 범위
//     합산 거부 기준 2.5배.
//  5) 케이스 풀 508건(r26 1건 B등급 지방 경북 칠곡, 임베딩 314·범위확인 117).
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, clientHonorific } from '../src/lib/docs.js';
import { similarCases, POOL_META } from '../src/lib/reference.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
let probes = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
};
const probe = (text, price, open, titleRe) => {
  probes += 1;
  const { c, calc, gate } = intake(text);
  ok(`가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`${open ? '열림' : '차단'} ${text}`, gate.ok === open, gate.missing.join(' / '));
  if (titleRe) ok(`제목 ${text}`, titleRe.test(c.title), c.title);
  return gate;
};

// ── A: 폐기물 완료·책임 서술 — 주어·행위자 무관 정확 반영 151만 (16종) ──
const wasteExact = [
  '24평 철거 폐기물 업체는 이미 예약해놨어요',
  '24평 철거 폐기물 수거는 제가 따로 신청해놨어요',
  '24평 철거 폐기물 처리는 건물주가 책임지기로 했어요',
  '24평 철거 폐기물 처리는 건물주가 맡기로 했어요',
  '24평 철거 폐기물 처리는 건물주가 치워준대요',
  '24평 철거 폐기물 업체는 계약해뒀어요',
  '24평 철거 폐기물은 정리해놨어요',
  '24평 철거 쓰레기 수거는 신청해뒀어요',
  '24평 철거 잔재 처리는 임대인이 책임지기로 했어요',
  '24평 철거 폐기물 반출은 관리실이 맡기로 했어요',
  '24평 철거 폐기물 비용은 사장님이 처리하기로 했어요',
  '24평 철거 폐기물 업체 선정은 끝났어요',
  '24평 철거 폐기물 처리는 본사에서 가져가기로 했어요',
  '24평 철거 폐기물은 수거하기로 했어요',
  '24평 철거 폐기물 업체 예약은 확정됐어요',
  '24평 철거 폐기물 처리는 조합에서 책임지기로 했어요',
];
for (const text of wasteExact) probe(text, 151, true, /^24평 철거$/);
// 요청형은 우리 일 — 243만 유지·열림
for (const text of [
  '24평 철거 폐기물 업체 예약해주세요',
  '24평 철거 폐기물 신청해주세요',
  '24평 철거 폐기물 처리해주세요',
  '24평 철거 폐기물 책임져주세요',
]) probe(text, 243, true, /^24평 철거$/);
// 포함+완료는 뜻이 갈려 게이트로 닫는다
probe('24평 철거 폐기물 포함해서 예약해놨어요', 243, false, /^24평 철거$/);
probe('24평 철거 폐기물 포함으로 신청해놨어요', 243, false, /^24평 철거$/);

// ── B: 금지·유지 결정 구문 — 사전 밖 명사도 차단, 표적 정확 (18종) ──
const decisions = [
  ['24평 철거 주방 후드는 철거하지 않기로 했어요', '후드'],
  ['24평 철거 천장 등은 안 내리기로 했어요', '등'],
  ['24평 철거 후드는 안 떼기로 했어요', '후드'],
  ['24평 철거 후드는 그대로 두기로 했어요', '후드'],
  ['24평 철거 등은 그대로 두기로 했어요', '등'],
  ['24평 철거 조명은 안 내리기로 했어요', '조명'],
  ['24평 철거 욕실 타일은 안 떼기로 정했어요', '타일'],
  ['24평 철거 현관 중문은 안 떼기로 했어요', '중문'],
  ['24평 철거 베란다 새시는 철거 안 하기로 했어요', '새시'],
  ['24평 철거 새시는 그대로 두기로 했어요', '새시'],
  ['24평 철거 소파는 그대로 두기로 했어요', '소파'],
  ['24평 철거 커튼은 그대로 두기로 했어요', '커튼'],
  ['24평 철거 에어컨은 그대로 두기로 했어요', '에어컨'],
  ['24평 철거 전등은 안 떼기로 했어요', '전등'],
  ['24평 철거 수도꼭지는 안 바꾸기로 했어요', '수도꼭지'],
  ['24평 철거 벽등은 남기기로 했어요', '벽등'],
  ['24평 철거 샹들리에는 유지하기로 했어요', '샹들리에'],
  ['24평 철거 거울은 안 떼기로 했어요', '거울'],
];
for (const [text, target] of decisions) {
  const gate = probe(text, 243, false, /^24평 철거$/);
  ok(`표적 ${text}`, gate.missing.join(' ').includes(`'${target}'`), gate.missing.join(' / '));
}
// 정확 반영·부속품·일정 주어는 과차단하지 않는다
probe('24평 도배 장판은 안 하기로 했어요', 105, true, /^24평 도배$/);
probe('24평 도배 장판은 그대로 두기로 했어요', 105, true, /^24평 도배$/);
probe('24평 철거 폐기물은 안 치우기로 했어요', 151, true, /^24평 철거$/);
probe('24평 철거 폐기물은 그대로 두기로 했어요', 151, true, /^24평 철거$/);
probe('주방 3.2m 싱크대 교체 후드는 그대로 두기로 했어요', 358, true);
probe('24평 철거 일정은 안 바꾸기로 했어요', 243, true, /^24평 철거$/);
probe('24평 철거 가격은 안 올리기로 했어요', 243, true, /^24평 철거$/);
probe('24평 철거 커튼은 그대로 놔둬주세요', 243, true, /^24평 철거$/);

// ── C: 가구 전언 상업 맥락 격리 — 243만·고객님 (14종) ──
const furniture = [
  '24평 철거 식탁은 카페 사장님이 가져가기로 했어요',
  '24평 철거 책상은 학원에서 가져간대요',
  '24평 철거 침대는 중고나라에 올리기로 했어요',
  '24평 철거 침대는 중고로 올리기로 했어요',
  '24평 철거 침대는 당근에 올리기로 했어요',
  '24평 철거 소파는 교회로 보내기로 했어요',
  '24평 철거 세탁기는 세탁소에서 가져가기로 했어요',
  '24평 철거 테이블은 식당 사장님이 가져가기로 했어요',
  '24평 철거 냉장고는 중고로 내놓기로 했어요',
  '24평 철거 장롱은 기증하기로 했어요',
  '24평 철거 책장은 당근에 올려놨어요',
  '24평 철거 피아노는 학원에서 가져가기로 했어요',
  '24평 철거 옷장은 카페로 보내기로 했어요',
  '24평 철거 의자는 식당에서 가져간대요',
];
for (const text of furniture) {
  probe(text, 243, true, /^24평 철거$/);
  const { c, calc } = intake(text);
  ok(`호칭 격리 ${text}`, clientHonorific(c, calc) === '고객님', clientHonorific(c, calc));
}
// 진짜 상업 현장은 그대로 — 265만·사장님
for (const text of ['24평 카페 철거', '24평 학원 철거']) {
  probe(text, 265, false, /^24평 철거$/);
  const { c, calc } = intake(text);
  ok(`호칭 유지 ${text}`, clientHonorific(c, calc) === '사장님', clientHonorific(c, calc));
}

// ── D: P2 철거 카드 라벨·요약 합산 거부 ──
{
  const { c, calc } = intake('24평 철거 해주세요');
  c.placeAnswer = ''; c.place = ''; // 라운드32: 장소 미답 카드의 요약 합산 거부를 본다
  const sim = similarCases(c, calc);
  const demo = sim.items.filter((i) => i.trade === 'demolition');
  ok('철거 카드 존재', demo.length > 0, `${demo.length}`);
  ok('철거 카드 무라벨 없음', demo.every((i) => i.ratioLabel || i.compareLabel),
    demo.map((i) => `${i.id}:${i.ratioLabel || i.compareLabel || '무라벨'}`).join(','));
  ok('요약 범위 합산 거부', !/금액 범위는/.test(sim.summary), sim.summary);
}

// ── E: 케이스 풀 508건 ──
ok('풀 509건 재생성(라운드28 갱신)', POOL_META.collected === 682 && POOL_META.embedded === 479
  && POOL_META.detail === 290 && POOL_META.nodetail === 189 && POOL_ROWS.length === 479,
  JSON.stringify(POOL_META));
const r26 = POOL_ROWS.find((r) => r[0] === 'R26-001');
ok('R26 지방 B 임베딩', !!r26 && r26[1] === 'demolition' && r26[3] === 60 && r26[4] === 876
  && r26[6] === 'B' && r26[7].includes('칠곡') && r26[9] === 1 && r26[10] === 1 && r26[11] === 1,
  JSON.stringify(r26));
ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|010-\d|@/.test(JSON.stringify(r))));
{
  const { c, calc } = intake('24평 철거 해주세요');
  const sim = similarCases(c, calc);
  ok('근거 문구 509·316', sim.basis.includes('수집 682건') && sim.basis.includes('479건'), sim.basis);
}

// 가격정책 계수 미적용 고정 — 원복 70평 기존 가격 유지
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

console.log(`round26 프로브 신규 문구 ${probes}종`);
if (errors.length) {
  console.error(`round26 실패 ${errors.length}/${count}`);
  errors.forEach((e) => console.error(' -', e));
  process.exit(1);
}
console.log(`round26 통과 ${count}건`);
