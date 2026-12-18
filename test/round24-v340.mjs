// 라운드24 회귀: crossreview-r23 다음 1순위.
//  1) 마감재·조명 얹힘 차단 — 전체철거+장판·마루·벽지·데코타일·천장텍스·조명
//     "도 같이" 제거는 전체 가격·제목 유지 (141만 과소·448만·432만 과대 닫힘).
//  2) 폐기물 자기처리 백스톱 — 내놓을게요·싣고 가신대요·업체 선정이 끝났어요·
//     따로 결제했어요·맡기기로 약속했어요 → 폐기물 제외 151만.
//  3) 금지 "안 하는 걸로요" 일반화 — 철거하지 않는 걸로요·안 뜯는 걸로요 등
//     확인 게이트 차단, 표적 정확(벽지는 '벽지'로 표시).
//  4) P2: 유지 전언(가져간대요·옮겨준대요·실어간대요·팔기로 했어요) 폐기물
//     오분류 해소, 카드 배율 하한 제외·배율 라벨.
//  5) 케이스 풀 506건(r24 4건 B등급 수도권, 임베딩 313건·범위확인 115).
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
// 가격 + 열림/차단 + 제목 검증
const probe = (text, price, open, titleRe) => {
  const { c, calc, gate } = intake(text);
  ok(`가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`${open ? '열림' : '차단'} ${text}`, gate.ok === open, gate.missing.join(' / '));
  if (titleRe) ok(`제목 ${text}`, titleRe.test(c.title), c.title);
  return gate;
};

// ── A: 마감재·조명 얹힘 — 전체 가격·제목 유지 (16종) ──
const finishAdditive = [
  '24평 철거 장판도 같이 걷어주세요',
  '24평 철거 마루도 같이 뜯어주세요',
  '24평 철거 벽지도 같이 벗겨주세요',
  '24평 철거 데코타일도 같이 깨주세요',
  '24평 철거 천장 텍스도 같이 떼어주세요',
  '24평 철거 도배지도 같이 벗겨주세요',
  '24평 철거 조명도 같이 떼어주세요',
  '24평 철거 등기구도 같이 떼어주세요',
  '24평 철거 전등도 같이 떼어주세요',
  '24평 철거 타일도 같이 깨주세요',
  '24평 철거 몰딩도 같이 떼어주세요',
  '24평 철거 걸레받이도 같이 떼어주세요',
  '24평 철거 에폭시도 같이 깨주세요',
  '24평 철거 거울도 같이 떼어주세요',
  '24평 철거 장판 같이 걷어주세요',
  '24평 철거 조명 포함해서 떼어주세요',
];
for (const text of finishAdditive) probe(text, 243, true, /^24평 철거$/);
probe('30평 철거 장판도 같이 걷어주세요', 300, true, /^30평 철거$/);
// 부분철거·시공 복합은 그대로 — 전체로 부풀거나 얹힘으로 지워지면 안 된다
probe('24평 장판 철거', 27, true, /장판 철거/);
probe('24평 데코타일 철거', 70, true, /데코타일 철거/);
probe('24평 천장 텍스 철거', 172, true, /텍스 철거/);
probe('조명 떼어주세요', 20, true, /등기구 철거/);
probe('24평 철거 조명 교체', 335, true, /조명/);
probe('24평 철거 장판 새로 깔아주세요', 380, true, /장판·철거/);
probe('24평 철거 조명 새로 달아주세요', 335, true, /조명/);
probe('24평 철거 벽지 새로 붙여주세요', 370, true, /도배/);
probe('24평 철거 페인트도 같이 칠해주세요', 369, true, /도장·철거/);

// ── B: 폐기물 자기처리 백스톱 — 151만 열림 (14종) ──
const wasteSelf = [
  '24평 철거 폐기물은 제가 내놓을게요',
  '24평 철거 폐기물은 맡기기로 약속했어요',
  '24평 철거 폐기물은 업체가 싣고 가신대요',
  '24평 철거 폐기물은 제가 싣고 갈게요',
  '24평 철거 폐기물 업체 선정이 끝났어요',
  '24평 철거 폐기물 업체가 정해졌어요',
  '24평 철거 폐기물 비용은 따로 결제했어요',
  '24평 철거 폐기물값은 따로 냈어요',
  '24평 철거 폐기물은 동네 아저씨한테 맡기기로 약속했어요',
  '24평 철거 폐기물은 마대에 담아서 제가 내놓을게요',
  '24평 철거 폐기물 처리 비용은 제가 따로 결제했어요',
  '24평 철거 폐기물은 고물상 사장님이 싣고 가신대요',
  '24평 철거 폐기물은 제가 실어 갈게요',
  '24평 철거 폐기물은 따로 납부했어요',
];
for (const text of wasteSelf) probe(text, 151, true, /^24평 철거$/);
// 요청형은 우리 일 — 폐기물 포함 243만 유지 (과차단 금지)
probe('24평 철거 폐기물 비용은 따로 계산해주세요', 243, true, /^24평 철거$/);
probe('24평 철거 폐기물 업체 선정해주세요', 243, true, /^24평 철거$/);
probe('24평 철거 폐기물도 처리해주세요', 243, true, /^24평 철거$/);

// ── C: 금지 "안 하는 걸로요" — 243만 + 확인 게이트 차단, 표적 정확 (9종) ──
const geolloyo = [
  ['24평 철거 붙박이장은 철거하지 않는 걸로요', '붙박이장'],
  ['24평 철거 싱크대는 철거 안 하는 걸로요', '싱크대'],
  ['24평 철거 가벽은 안 뜯는 걸로요', '가벽'],
  ['24평 철거 간판은 안 내리는 걸로 해주세요', '간판'],
  ['24평 철거 벽지는 그대로 두는 걸로 해주세요', '벽지'],
  ['24평 철거 장판은 안 걷는 걸로요', '장판'],
  ['24평 철거 천장은 안 뜯는 걸로 해주세요', '천장'],
  ['24평 철거 욕조는 남기는 걸로요', '욕조'],
  ['24평 철거 신발장은 안 떼는 걸로 합시다', '신발장'],
];
for (const [text, target] of geolloyo) {
  const gate = probe(text, 243, false, /^24평 철거$/);
  ok(`표적 ${text}`, gate.missing.join(' ').includes(`'${target}'`), gate.missing.join(' / '));
}
// 긍정 "하는 걸로요"는 금지 아님 — 열림 유지
probe('24평 철거하는 걸로요', 243, true, /^24평 철거$/);
probe('24평 철거 전체 다 하는 걸로 해주세요', 243, true, /^24평 철거$/);

// ── D: 유지 전언 — 폐기물 오분류 없이 전체 가격 열림 (8종) ──
const keepHearsay = [
  '24평 철거 냉장고는 중고업자가 가져간대요',
  '24평 철거 세탁기는 이사 업체가 옮겨준대요',
  '24평 철거 냉장고는 처남이 실어간대요',
  '24평 철거 세탁기는 매입업체에 팔기로 했어요',
  '24평 철거 에어컨은 동생이 떼어간대요',
  '24평 철거 냉장고는 이웃이 가져다준대요',
  '24평 철거 건조기는 형님이 실어준대요',
  '24평 철거 냉장고는 중고로 팔았어요',
];
for (const text of keepHearsay) probe(text, 243, true, /^24평 철거$/);

// ── E: 정상 문장 과차단 0 ──
const normal = [
  ['24평 철거', 243, /^24평 철거$/],
  ['24평 도배 장판', 215, /도배·장판/],
  ['24평 도배만', 105, /^24평 도배$/],
  ['24평 철거 도배 장판 해주세요', 490, null],
  ['24평 철거하고 도배', 370, /도배/],
];
for (const [text, price, titleRe] of normal) probe(text, price, true, titleRe);

// ── F: 카드 배율 P2 ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  const builtin = simOf('붙박이장 1개 철거해주세요');
  ok('붙박이장 하한 배율 카드 제외 (10·15만 없음)',
    builtin.items.every((i) => i.high >= 45 * 0.35),
    builtin.items.map((i) => `${i.low}~${i.high}`).join(','));
  const windowSim = simOf('창호 8짝 교체해주세요');
  ok('창호 고배율 카드 배율 라벨',
    windowSim.items.filter((i) => (i.low + i.high) / 2 > 670 * 1.6)
      .every((i) => /직접 비교 금지/.test(i.ratioLabel || '')),
    windowSim.items.map((i) => `${i.low}~${i.high}:${i.ratioLabel}`).join(','));
  const kitchen = simOf('24평 주방 싱크대 교체');
  ok('주방 카드 하한 배율 제외',
    kitchen.items.every((i) => i.high >= 358 * 0.35),
    kitchen.items.map((i) => `${i.low}~${i.high}`).join(','));
}

// ── G: 케이스 풀 506건 ──
{
  ok('풀 508건 재생성(라운드26 갱신)(라운드25 갱신)', POOL_META.collected === 681 && POOL_META.embedded === 478
    && POOL_META.detail === 289 && POOL_META.nodetail === 189 && POOL_ROWS.length === 478,
  JSON.stringify(POOL_META));
  ok('r24 신규 케이스 임베딩 4건 (평수·총액 있는 B등급)',
    ['R24-001', 'R24-002', 'R24-003', 'R24-004'].every((id) => POOL_ROWS.some((r) => r[0] === id)));
  ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|01[016789][-\s]?\d{3,4}/.test(JSON.stringify(r))));
  const full = simOf('24평 철거 해주세요');
  ok('근거 문구 508·315', full.basis.includes('수집 681건') && full.basis.includes('478건')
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

const probeTotal = finishAdditive.length + 9 + wasteSelf.length + 3 + geolloyo.length + 2
  + keepHearsay.length + normal.length;
console.log(`round24 프로브 신규 문구 ${probeTotal}종 (마감재얹힘 ${finishAdditive.length} · 폐기물 ${wasteSelf.length} · 걸로요 ${geolloyo.length} · 유지전언 ${keepHearsay.length} · 정상 ${normal.length})`);
if (errors.length) {
  console.error(`round24 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round24 통과 ${count}건`);
