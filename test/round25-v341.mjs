// 라운드25 회귀: crossreview-r24 다음 1순위.
//  1) 금지 "안 하기로/하지 않기로 했어요" 일반화 — 동사 무관, 전체 가격·제목
//     유지 + 확인 게이트 차단, 표적 정확. 긍정 "하기로 했어요"는 과차단 금지.
//  2) 총칭 얹힘 차단 — 바닥재·벽재·마감재 등 총칭 "도 같이" 제거는 전체
//     가격·제목 유지 (27만 부분철거로 뒤집히던 경로). 단독 부분철거·시공
//     복합(새로 깔아주세요)은 그대로.
//  3) 폐기물 책임·알선·관리실 백스톱 — 책임질게요·업체 알아봐놨어요·
//     관리실에서 처리해준대요 → 폐기물 제외 151만. 요청형(알아봐주세요·
//     책임져주세요·선정해주세요)은 243만 유지, 아파트·명시 신고는 부대비용 유지.
//  4) 가구 유지 전언 확장 — 소파·식탁·침대 등이 폐기물 공종(53만)으로
//     오분류되지 않고 전체철거 243만으로 열린다. 단독 가구 폐기 요청은 기존 동작.
//  5) P2: 주방·창호 비교기준 라벨(배율이 가까워도), 도배 note 총액 풀어쓰기.
//  6) 케이스 풀 506건(r25 5건 B등급 수도권, 임베딩 313건·범위확인 115).
//     지방 B 0건 정직 기록.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { similarCases, POOL_META } from '../src/lib/reference.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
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
  const { c, calc, gate } = intake(text);
  ok(`가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`${open ? '열림' : '차단'} ${text}`, gate.ok === open, gate.missing.join(' / '));
  if (titleRe) ok(`제목 ${text}`, titleRe.test(c.title), c.title);
  return gate;
};

// ── A: 금지 "안 하기로/하지 않기로 했어요" — 243만 유지 + 게이트 차단 (14종) ──
const prohibit = [
  ['24평 철거 신발장은 철거 안 하기로 했어요', '신발장'],
  ['24평 철거 붙박이장은 철거 안 하기로 했어요', '붙박이장'],
  ['24평 철거 싱크대는 안 하기로 했어요', '싱크대'],
  ['24평 철거 가벽은 철거하지 않기로 했어요', '가벽'],
  ['24평 철거 욕조는 떼지 않기로 했어요', '욕조'],
  ['24평 철거 간판은 내리지 않기로 했어요', '간판'],
  ['24평 철거 벽지는 안 벗기기로 했어요', '벽지'],
  ['24평 철거 장판은 걷지 않기로 했어요', '장판'],
  ['24평 철거 천장은 손대지 않기로 했어요', '천장'],
  ['24평 철거 신발장은 안 하기로 정했어요', '신발장'],
  ['24평 철거 싱크대는 철거하지 않기로 결정했어요', '싱크대'],
  ['24평 철거 붙박이장은 안 뜯기로 했어요', '붙박이장'],
  ['24평 철거 가벽은 안 부수기로 했어요', '가벽'],
  ['24평 철거 선반은 안 떼기로 했어요', '선반'],
];
for (const [text, target] of prohibit) {
  const gate = probe(text, 243, false, /^24평 철거$/);
  ok(`표적 ${text}`, gate.missing.join(' ').includes(`'${target}'`), gate.missing.join(' / '));
}
// 긍정형은 과차단하지 않는다
probe('24평 철거 하기로 했어요', 243, true, /^24평 철거$/);
probe('24평 철거 전체 하기로 했어요', 243, true, /^24평 철거$/);

// ── B: 총칭 얹힘 — 전체 가격·제목 유지 (14종) ──
const genericAdditive = [
  '24평 철거 바닥재도 같이 걷어내주세요',
  '24평 철거 바닥재까지 같이 제거해주세요',
  '24평 철거 벽재도 같이 떼어주세요',
  '24평 철거 마감재도 같이 떼어주세요',
  '24평 철거 바닥 마감재도 같이 걷어주세요',
  '24평 철거 천장재도 같이 떼어주세요',
  '24평 철거 조명기구도 같이 떼어주세요',
  '24평 철거 바닥 마감도 같이 걷어주세요',
  '24평 철거 벽 마감도 같이 떼어주세요',
  '24평 철거 내장재도 같이 떼어주세요',
  '24평 철거 단열재도 같이 떼어주세요',
  '24평 철거 실내 마감재도 같이 걷어주세요',
  '24평 철거 소파도 같이 치워주세요',
  '30평 철거 바닥재도 같이 걷어주세요',
];
for (const text of genericAdditive) {
  probe(text, text.startsWith('30평') ? 300 : 243, true, /^\d+평 철거$/);
}
// 단독 부분철거·시공 복합은 그대로
probe('24평 바닥재 철거', 27, true, /^24평 장판 철거$/);
probe('24평 철거 바닥재 새로 깔아주세요', 380, true, /장판·철거/); // 라운드336 floor 제목 장판으로 명시

// ── C: 폐기물 책임·알선·관리실 — 151만 (14종) ──
const wasteSelf = [
  '24평 철거 폐기물 처리는 제가 책임질게요',
  '24평 철거 폐기물 처리는 제가 책임지겠습니다',
  '24평 철거 폐기물은 제가 책임지기로 했어요',
  '24평 철거 폐기물은 제가 업체 알아봐놨어요',
  '24평 철거 폐기물은 업체 알아봐뒀어요',
  '24평 철거 폐기물은 제가 알아봐놨어요',
  '24평 철거 폐기물은 업체 구해놨어요',
  '24평 철거 폐기물은 업체 정해놨어요',
  '24평 철거 폐기물은 건물 관리실에서 처리해준대요',
  '24평 철거 폐기물은 관리사무소에서 치워준대요',
  '24평 철거 폐기물은 관리실에서 가져가기로 했어요',
  '24평 철거 폐기물은 관리소에서 치워준대요',
  '24평 철거 폐기물 처리는 관리실이 맡기로 했어요',
  '24평 철거 폐기물은 관리실이 처리해준대요',
];
for (const text of wasteSelf) probe(text, 151, true, /^24평 철거$/);
// 요청형은 우리 일 — 243만 유지
probe('24평 철거 폐기물 업체 알아봐주세요', 243, true, /^24평 철거$/);
probe('24평 철거 폐기물 처리 책임져주세요', 243, true, /^24평 철거$/);
probe('24평 철거 폐기물 업체 선정해주세요', 243, true, /^24평 철거$/);
// 독립 공용부 맥락·명시 신고는 부대비용 유지
probe('24평 아파트 철거', 265, true, /^24평 철거$/);
probe('24평 아파트 철거 폐기물은 제가 내놓을게요', 172, true, /^24평 철거$/);
probe('24평 철거 관리사무소 신고해주세요', 254, true, /^24평 철거$/);
probe('24평 철거 폐기물은 관리실에서 처리해준대요 관리사무소 신고도 해주세요', 161, true, /^24평 철거$/);

// ── D: 가구 유지 전언 — 폐기물 오분류 없이 243만 열림 (12종) ──
const furnitureKeep = [
  '24평 철거 소파는 이웃집에서 가져가기로 했어요',
  '24평 철거 식탁은 동생네로 보내기로 했어요',
  '24평 철거 침대는 사촌이 가져가기로 했어요',
  '24평 철거 소파는 중고로 팔기로 했어요',
  '24평 철거 책상은 조카가 가져간대요',
  '24평 철거 서랍장은 이웃이 옮겨준대요',
  '24평 철거 피아노는 조카가 가져가기로 했어요',
  '24평 철거 옷장은 동생이 옮겨준대요',
  '24평 철거 테이블은 이웃이 가져간대요',
  '24평 철거 의자는 중고로 팔기로 했어요',
  '24평 철거 책장은 사촌네로 보내기로 했어요',
  '24평 철거 화장대는 딸이 가져가기로 했어요',
];
for (const text of furnitureKeep) probe(text, 243, true, /^24평 철거$/);
// 단독 가구 폐기 요청은 기존 동작(폐기물 공종·규모 차단) 유지
probe('소파 철거해주세요', 53, false, /폐기물 처리/);
probe('침대 폐기물 처리해주세요', 53, false, /가구·가전 폐기/); // 라운드327 가구·가전 폐기 제목

// ── E: 정상 문장 과차단 방지 ──
const normal = [
  ['24평 철거', 243, /^24평 철거$/],
  ['24평 도배만', 105, /^24평 도배$/],
  ['24평 도배 장판', 215, /도배·장판/],
  ['창호 8짝 교체해주세요', 670, /8짝 창호/],
];
for (const [text, price, titleRe] of normal) probe(text, price, true, titleRe);

// ── F: P2 카드 비교기준 라벨·도배 note ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  const kitchen = simOf('24평 주방 싱크대 교체');
  ok('주방 카드 전부 비교기준 라벨',
    kitchen.items.length > 0 && kitchen.items.every((i) => /직접 비교 금지|비교 금지/.test(i.ratioLabel || '')),
    kitchen.items.map((i) => `${i.low}:${i.ratioLabel}`).join(','));
  const windowSim = simOf('창호 8짝 교체해주세요');
  ok('창호 카드 전부 비교기준 라벨 (800~900만 포함)',
    windowSim.items.length > 0 && windowSim.items.every((i) => /직접 비교 금지/.test(i.ratioLabel || '')),
    windowSim.items.map((i) => `${i.low}~${i.high}:${i.ratioLabel}`).join(','));
  const wallpaper = simOf('24평 도배만');
  // 라운드64 extra7 도배 케이스 유입으로 138만 카드가 상위에서 밀릴 수 있다 —
  // 공종 소계 카드가 있으면 총액 풀어쓰기 문구가 붙는지만 본다.
  const subtotalCard = wallpaper.items.find((i) => /이 공종만/.test(i.note || ''));
  ok('도배 공종 소계 카드 note 총액 풀어쓰기',
    !subtotalCard || /총액은/.test(subtotalCard.note),
    subtotalCard ? subtotalCard.note : '소계 카드 없음(상위 교체)');
}

// ── G: 케이스 풀 506건 ──
{
  ok('풀 509건 재생성(라운드28 갱신)', POOL_META.collected === 686 && POOL_META.embedded === 483
    && POOL_META.detail === 294 && POOL_META.nodetail === 189 && POOL_ROWS.length === 483,
  JSON.stringify(POOL_META));
  ok('r25 신규 케이스 임베딩 5건 (평수·총액 있는 B등급)',
    ['R25-001', 'R25-002', 'R25-003', 'R25-004', 'R25-005'].every((id) => POOL_ROWS.some((r) => r[0] === id)));
  ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|01[016789][-\s]?\d{3,4}/.test(JSON.stringify(r))));
  const full = simOf('24평 철거 해주세요');
  ok('근거 문구 509·316', full.basis.includes('수집 686건') && full.basis.includes('483건')
    && full.basis.includes('시세 참고 44건'), full.basis);
}

// ── 가격정책 계수 미적용 고정 ──
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

const probeTotal = prohibit.length + 2 + genericAdditive.length + 2 + wasteSelf.length + 7
  + furnitureKeep.length + 2 + normal.length;
console.log(`round25 프로브 신규 문구 ${probeTotal}종 (금지 ${prohibit.length} · 총칭얹힘 ${genericAdditive.length} · 폐기물 ${wasteSelf.length} · 가구유지 ${furnitureKeep.length} · 정상 ${normal.length})`);
if (errors.length) {
  console.error(`round25 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round25 통과 ${count}건`);
