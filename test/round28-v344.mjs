// 라운드28 회귀: crossreview-r27 다음 1순위 — 구조 가드.
//  1) 범위 우선순위 가드: 평수+전체 철거 선언 뒤 [방 수식어]+품목+까지/도+제거는
//     품목 어휘가 무엇이든 전체에 얹힌 것이다(거실 파티션 42만·침실 붙박이
//     화장대 27만 과소 하이재크 차단). '만' 제한·품목이 평수 바로 뒤인
//     부분철거는 그대로 부분 가격이다.
//  2) 발송 직전 제목·가격-입력 규모 정합 게이트: 전체 선언인데 품목 제목·
//     부분 가격이거나 제목 평수가 어긋나거나 규모 대비 과소·과대면 확인 전
//     발송 차단. 확인 서명은 값(제목·가격·규모·공종)이 바뀌면 무효다.
//  3) 서술부 잔여: 폐기물 수거업체 구했어요·따로 할 예정(151만),
//     남겨두기로 결정이 났어요·손 안 대기로(표적 정확 차단).
//  4) P2: 침대 프레임 전언(복합 주어), 주말 문의형 할증 없음·확정형 할증,
//     도배 유사사례 R27-001 표시 도달.
//  5) 비주얼: semibold 포함 굵기 예산(보조 설명줄 medium으로).
//  6) 케이스 풀 509건(r28 1건 B등급 지방 경남 창원, 임베딩 316·범위확인 118).
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { readFileSync, readdirSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, clientHonorific, coherenceIssues, coherenceSignature } from '../src/lib/docs.js';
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

// ── A: 범위 우선순위 — 방 수식어+품목 얹힘은 전체 가격 (10종) ──
for (const text of [
  '24평 철거 거실 파티션까지 철거해주세요',
  '24평 철거 침실 붙박이 화장대까지 철거해주세요',
  '24평 철거 안방 붙박이 화장대까지 철거해주세요',
  '24평 철거 주방 아일랜드식탁까지 철거해주세요',
  '24평 철거 현관 신발장까지 철거해주세요',
  '24평 철거 베란다 선반까지 철거해주세요',
  '24평 철거 거실 아트월파티션까지 철거해주세요',
  '24평 철거 작은방 붙박이장까지 철거해주세요',
  '24평 철거 거실 파티션 철거해주세요',
]) probe(text, 243, true, /^24평 철거$/);
probe('32평 철거 거실 칸막이까지 철거해주세요', 343, true, /^32평 철거$/);
for (const text of [
  '24평 철거 다용도실 선반까지 철거해주세요',
  '24평 철거 드레스룸 붙박이장까지 철거해주세요',
  '24평 철거 욕실 거울장까지 철거해주세요',
  '24평 철거 방2 붙박이장까지 철거해주세요',
  '24평 철거 거실 장판까지 걷어내주세요',
]) probe(text, 243, true, /^24평 철거$/);
probe('28평 철거 거실 파티션까지 철거해주세요', 261, true, /^28평 철거$/);

// ── B: 명시적 부분철거는 부분 가격 유지 (5종, 과차단 금지) ──
probe('24평 철거 거실 파티션만 철거해주세요', 42, true, /가벽3m 철거/);
probe('24평 철거 싱크대만 뜯어주세요', 25, true, /싱크대 철거/);
probe('24평 아파트 거실·안방 샷시만 철거', 28, true, /샷시2 철거/);
probe('가벽 3m 철거 해주세요', 42, true, /^가벽3m 철거$/);
probe('24평 에어컨 철거', 21, true, /에어컨 철거/);

// ── C: 발송 직전 정합 게이트 — 분류를 우회한 수동 케이스도 막는다 ──
{
  const hijack = composeCase({ trade: 'demolition', patch: {
    sizeValue: '24', sizeUnit: '평', title: '24평 가구 철거',
    rawInput: '24평 철거 침실 붙박이 화장대까지 철거해주세요',
    notes: '24평 철거 침실 붙박이 화장대까지 철거해주세요',
    demolition: { mode: 'partial', items: [{ id: 'furniture', qty: 1, unit: '개' }] },
  } });
  hijack.calibrationVersion = 3;
  const calc = computeEstimate(hijack);
  ok('정합 게이트 과소 하이재크 차단', calc.clientPrice === 27 && !docGate(hijack, calc, 'quote').ok,
    `${calc.clientPrice} ${docGate(hijack, calc, 'quote').missing.join('/')}`);
  hijack.coherenceAck = coherenceSignature(hijack, calc);
  ok('정합 게이트 확인 서명 후 열림', docGate(hijack, calc, 'quote').ok);
  hijack.title = '24평 가벽3m 철거';
  ok('정합 게이트 제목 바뀌면 재확인', !docGate(hijack, calc, 'quote').ok);
  // 제목 평수 불일치·규모 대비 과소·과대 (함수 단위)
  const base = { trade: 'demolition', sizeValue: '24', sizeUnit: '평', title: '34평 철거', rawInput: '24평 철거 해주세요' };
  ok('정합 게이트 제목 평수 불일치',
    coherenceIssues(base, { clientPrice: 243, trade: 'demolition', marketBand: { min: 96, max: 576 } })
      .some((q) => q.includes('제목 평수')));
  ok('정합 게이트 규모 대비 과소',
    coherenceIssues({ ...base, title: '24평 철거' }, { clientPrice: 30, trade: 'demolition', marketBand: { min: 96, max: 576 } })
      .some((q) => q.includes('절반')));
  ok('정합 게이트 규모 대비 과대',
    coherenceIssues({ ...base, title: '24평 철거' }, { clientPrice: 9999, trade: 'demolition', marketBand: { min: 96, max: 576 } })
      .some((q) => q.includes('3배')));
  ok('정합 게이트 정상 통과',
    coherenceIssues({ ...base, title: '24평 철거' }, { clientPrice: 243, trade: 'demolition', marketBand: { min: 96, max: 576 } }).length === 0);
}

// ── D: 폐기물 서술부 잔여 — 구했어요·따로 할 예정 (9종) ──
for (const text of [
  '24평 철거 폐기물 수거업체를 이미 구했어요',
  '24평 철거 폐기물 업체를 구했어요',
  '24평 철거 폐자재 수거업체 섭외했어요',
  '24평 철거 폐기물 처리는 따로 할 예정이에요',
  '24평 철거 폐기물은 별도로 처리할 예정입니다',
  '24평 철거 폐기물 반출은 외주로 맡길 예정이에요',
]) probe(text, 151, true, /^24평 철거$/);
probe('24평 철거 폐기물 수거업체를 구해놨어요', 151, true, /^24평 철거$/);
probe('24평 철거 폐기물은 직접 처리할 예정이에요', 151, true, /^24평 철거$/);
// 요청·포함·일정 예정은 우리 일 — 243만 열림
for (const text of [
  '24평 철거 폐기물 업체 예약해주세요',
  '24평 철거 폐기물 포함해주세요',
  '24평 철거 폐기물 처리는 다음 주 예정이에요',
]) probe(text, 243, true, /^24평 철거$/);

// ── E: 금지 잔여 — 남겨두기로 결정·손 안 대기로 표적 차단 (8종) ──
for (const [text, target] of [
  ['24평 철거 천장 실링팬은 남겨두기로 결정이 났어요', '실링팬'],
  ['24평 철거 후드는 남겨두기로 결정이 났어요', '후드'],
  ['24평 철거 거울장은 손 안 대기로 했어요', '거울장'],
  ['24평 철거 후드는 손 안 대기로 했답니다', '후드'],
  ['24평 철거 방충망은 손 안 대기로 합의했어요', '방충망'],
  ['24평 철거 중문은 남겨두는 걸로 정했어요', '중문'],
]) {
  const gate = probe(text, 243, false, /^24평 철거$/);
  ok(`표적 ${text}`, gate.missing.join(' ').includes(`'${target}'`), gate.missing.join(' / '));
}
for (const [text, target] of [
  ['24평 철거 실링팬은 손 안 대기로 결정이 났어요', '실링팬'],
  ['24평 철거 커튼박스는 남겨두기로 했어요', '커튼박스'],
]) {
  const gate = probe(text, 243, false, /^24평 철거$/);
  ok(`표적 ${text}`, gate.missing.join(' ').includes(`'${target}'`), gate.missing.join(' / '));
}
probe('24평 철거 일정은 남겨두기로 결정이 났어요', 243, true, /^24평 철거$/);
probe('24평 철거 가격은 손 안 대기로 했어요', 243, true, /^24평 철거$/);

// ── F: 전언 복합 주어 — 침대 프레임 등 (3종) ──
for (const text of [
  '24평 철거 침대 프레임은 쉼터로 보내기로 했어요',
  '24평 철거 소파 쿠션은 경로당으로 보내기로 했어요',
  '24평 철거 식탁 의자는 마을회관으로 옮기기로 했어요',
]) {
  probe(text, 243, true, /^24평 철거$/);
  const { c, calc } = intake(text);
  ok(`호칭 격리 ${text}`, clientHonorific(c, calc) === '고객님', clientHonorific(c, calc));
}

// ── G: 주말 문의형 할증 없음 · 확정형 할증 (7종) ──
probe('24평 철거 주말에도 가능한가요', 243, true, /^24평 철거$/);
probe('24평 철거 주말 작업 가능한지 궁금해요', 243, true, /^24평 철거$/);
probe('24평 철거 일요일 작업 되나요', 243, true, /^24평 철거$/);
probe('24평 철거 주말에 작업해주세요', 257, true, /^24평 철거$/);
probe('24평 철거 토요일에 해주세요', 257, true, /^24평 철거$/);
probe('주말에만 가능해요 24평 도배', 111, true, /^24평 도배$/);
probe('토요일에 이사해요 24평 도배', 105, true, /^24평 도배$/);
probe('24평 철거 주말 작업 확정해주세요', 257, true, /^24평 철거$/);
probe('24평 철거 공휴일 작업 가능한가요', 243, true, /^24평 철거$/);

// ── H: 정상 문장 과차단 금지 (5종) ──
probe('34평 철거 해주세요', 344, true, /^34평 철거$/);
probe('20평 도배 장판 해주세요', 192, true);
probe('욕실 1칸 리모델링 해주세요', 389, true);
probe('인력 2명 하루 지원해주세요', 52, true);
probe('25평 도배 해주세요', 109, true, /^25평 도배$/);
probe('18평 도배 해주세요', 95, true, /^18평 도배$/);
probe('창호 5짝 교체 해주세요', 434, true);
probe('폐기물 3톤 처리해주세요', 110, true);
probe('주방 2.8m 싱크대 교체 해주세요', 324, true);

// ── I: 비주얼 굵기 예산 — semibold 포함 (코드 기준) ──
{
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(path) : [path];
  });
  const src = walk('src').filter((f) => /\.(jsx|js)$/.test(f))
    .map((f) => readFileSync(f, 'utf8')).join('\n');
  const countOf = (re) => (src.match(re) || []).length;
  const bold = countOf(/font-bold/g);
  const black = countOf(/font-black/g);
  const semibold = countOf(/font-semibold/g);
  const medium = countOf(/font-medium/g);
  ok('font-semibold 예산 (498→302, 보조 설명줄 medium)', semibold <= 330, `${semibold}`);
  ok('굵은 글자 총량 예산 (783→588)', bold + black + semibold <= 623 /* 620→623: 정확도 신규 UI 3건(추측 토글·욕실 가로세로 입력) */, `${bold}+${black}+${semibold}`);
  ok('font-medium 위계 확보 (11→209)', medium >= 150, `${medium}`);
  ok('font-bold 예산 유지', bold <= 280, `${bold}`);
  ok('text-2xs 배지 전용 유지', countOf(/text-2xs/g) <= 120, `${countOf(/text-2xs/g)}`);
}

// ── J: 케이스 풀 509건 + 도배 유사사례 표시 ──
ok('풀 509건 재생성', POOL_META.collected === 944 && POOL_META.embedded === 684
  && POOL_META.detail === 515 && POOL_META.nodetail === 169 && POOL_ROWS.length === 684,
  JSON.stringify(POOL_META));
const r28 = POOL_ROWS.find((r) => r[0] === 'R28-001');
ok('R28 지방 B 임베딩', !!r28 && r28[1] === 'wallpaper' && r28[3] === 24 && r28[4] === 370
  && r28[6] === 'B' && r28[7].includes('창원') && r28[11] === 1,
  JSON.stringify(r28));
ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|010-\d|@/.test(JSON.stringify(r))));
{
  const { c, calc } = intake('25평 도배 해주세요');
  const sim = similarCases(c, calc);
  ok('R27-001 도배 유사사례 표시 도달', sim.items.some((i) => i.id === 'R27-001'),
    sim.items.map((i) => i.id).join(','));
  ok('근거 문구 509·316', sim.basis.includes('수집 944건') && sim.basis.includes('684건'), sim.basis);
  const both = intake('24평 도배 장판 해주세요');
  const sim2 = similarCases(both.c, both.calc);
  ok('R28-001 도배·장판 유사사례 표시', sim2.items.some((i) => i.id === 'R28-001'),
    sim2.items.map((i) => i.id).join(','));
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

console.log(`round28 프로브 신규 문구 ${probes}종`);
if (errors.length) {
  console.error(`round28 실패 ${errors.length}/${count}`);
  errors.forEach((e) => console.error(' -', e));
  process.exit(1);
}
console.log(`round28 통과 ${count}건`);
