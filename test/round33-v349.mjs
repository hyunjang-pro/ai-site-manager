// 라운드33 회귀 (동결 전 가드 1묶음, crossreview-r32 P1):
//  ① 무도장 업종(태권도장 등) 속 '도장'이 페인트 품목으로 부분일치해
//     원상복구가 부분 수선 92만으로 열리던 과소 경로 차단.
//  ② '원복' 약어만 있으면 공종 미정으로 차단되던 부담 해소 — 원상복구와 동일 취급.
// 새 기능 없음, 가격정책 계수 변경 없음.
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, buildQuote, quoteText, clientQuoteMessage } from '../src/lib/docs.js';
import { maskMartialHall, expandRestoreAbbrev } from '../src/lib/engine/text.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text, patch = {}) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  Object.assign(c, patch);
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote'), order: docGate(c, calc, 'order') };
};
const has = (gate, re) => gate.missing.some((m) => re.test(m));

// ── 가드 단위 ──
ok('마스킹 태권도장', maskMartialHall('27평 태권도장 원상복구') === '27평 체육시설 원상복구');
ok('마스킹 띄운 도장', maskMartialHall('주짓수 도장 철거') === '체육시설 철거');
ok('진짜 도장 보존', maskMartialHall('태권도장 벽 도장') === '체육시설 벽 도장');
ok('수성도장 보존', maskMartialHall('상가 수성도장') === '상가 수성도장');
ok('원복 확장', expandRestoreAbbrev('카페 원복 견적') === '카페 원상복구 견적');

// ── A: 무도장 업종 일반화 — 부분 수선 92만 열림 차단 ──
for (const hall of ['태권도장', '합기도장', '유도장', '검도장', '무도장', '궁도장', '주짓수 도장', '가라테 도장', '무에타이 도장', '쿵후도장', '십팔기도장', '특공무술도장']) {
  const x = intake(`27평 ${hall} 원상복구`);
  ok(`${hall} 철거 공종`, x.r.trade === 'demolition', x.r.trade);
  ok(`${hall} 제목 부분 수선 아님`, !/부분 수선/.test(x.r.title), x.r.title);
  ok(`${hall} 92만 아님`, x.calc.clientPrice === 260, `${x.calc.clientPrice}`);
  ok(`${hall} 게이트 차단(장소·원복기준)`, !x.gate.ok && has(x.gate, /가게인지 집인지/) && has(x.gate, /원래대로 돌려놓을 기준/), x.gate.missing.join(' / '));
  ok(`${hall} 발주도 차단`, !x.order.ok);
  ok(`${hall} 원문 보존`, x.c.notes.includes(hall), x.c.notes);
}
{
  // 설비까지 문장 답이 있으면 범위 확인 원복가로 열린다 (92만이 아니다)
  const x = intake('27평 태권도장 원상복구 설비까지 포함');
  ok('태권도장 설비까지 철거·원복가', x.r.trade === 'demolition' && x.calc.clientPrice === 400, `${x.r.trade}/${x.calc.clientPrice}`);
  ok('태권도장 설비까지 요약', /철거 \+ 원상복구/.test(x.calc.targetSummary) && !/도장\(페인트\)/.test(x.calc.targetSummary), x.calc.targetSummary);
  // 답 채우면 손님 문서에 부분 수선·페인트가 없다
  const answered = intake('27평 태권도장 원상복구', {
    placeAnswer: 'commercial', place: 'commercial',
    survey: { wasteIncluded: true, subsidyBasis: 'gross' },
    demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'fixture' },
  });
  ok('태권도장 답 후 열림', answered.gate.ok, answered.gate.missing.join(' / '));
  const doc = quoteText(buildQuote(answered.c, answered.calc), answered.calc);
  ok('손님 문서 부분 수선 없음', !/부분 수선|도장\(페인트\)/.test(doc) && !/부분 수선/.test(clientQuoteMessage(answered.c, answered.calc)));
  // 기존 철거 경로 무변경 (장소 질문 유지)
  const demo = intake('27평 태권도장 철거');
  ok('태권도장 철거 무변경', demo.r.trade === 'demolition' && demo.calc.clientPrice === 260 && has(demo.gate, /가게인지 집인지/));
  // 도배·간판 등 다른 공종이 무도장 글자에 끌려가지 않는다
  ok('태권도장 도배', intake('27평 태권도장 도배').r.trade === 'wallpaper');
  const sign = intake('태권도장 간판 철거');
  ok('태권도장 간판 부분철거', sign.r.trade === 'demolition' && /간판/.test(sign.r.title), `${sign.r.trade}/${sign.r.title}`);
}

// ── B: 진짜 도장(페인트) 보존 — 과차단 없음 ──
for (const [text, price] of [
  ['20평 상가 도장 견적', 120],
  ['태권도장 벽 도장 20평', 98],
  ['태권도장 27평 도장 해주세요', 133],
  ['27평 태권도장 페인트 칠해주세요', 133],
  ['27평 상가 수성도장 해주세요', 155],
]) {
  const x = intake(text);
  ok(`진짜 도장 유지 ${text}`, x.r.trade === 'repair' && x.calc.clientPrice === price && x.gate.ok,
    `${x.r.trade}/${x.calc.clientPrice}/${x.gate.missing.join(' / ')}`);
}

// ── C: 원복 약어 = 원상복구 (공종 미정 차단 해소, 가격·게이트 동일) ──
for (const [abbr, full] of [
  ['31평 카페 원복 견적', '31평 카페 원상복구 견적'],
  ['23평 편의점 원복', '23평 편의점 원상복구'],
  ['15평 카페 원복', '15평 카페 원상복구'],
  ['8평 카페 원복', '8평 카페 원상복구'],
]) {
  const a = intake(abbr);
  const b = intake(full);
  ok(`원복 공종 ${abbr}`, a.r.trade === 'demolition' && a.r.title === b.r.title, `${a.r.trade}/${a.r.title}`);
  ok(`원복 가격 동일 ${abbr}`, a.calc.clientPrice === b.calc.clientPrice, `${a.calc.clientPrice} vs ${b.calc.clientPrice}`);
  ok(`원복 게이트 동일 ${abbr}`, JSON.stringify(a.gate.missing) === JSON.stringify(b.gate.missing),
    `${a.gate.missing.join(' / ')} vs ${b.gate.missing.join(' / ')}`);
  ok(`원복 공종미정 아님 ${abbr}`, !has(a.gate, /공종이 아직/));
}
{
  const cafe = intake('31평 카페 원복 견적');
  ok('카페 원복 363·3축 게이트', cafe.calc.clientPrice === 363 && cafe.gate.missing.length === 3
    && has(cafe.gate, /폐기물/) && has(cafe.gate, /지원금/) && has(cafe.gate, /원래대로 돌려놓을 기준/), cafe.gate.missing.join(' / '));
  ok('카페 원복 발주도 같은 게이트', !cafe.order.ok && has(cafe.order, /원래대로 돌려놓을 기준/));
  // 붙여 쓴 형태·비용 형태도 같은 공종
  ok('원복공사', intake('31평 카페 원복공사').r.trade === 'demolition');
  ok('원복비 포함 철거', intake('31평 카페 원복비 포함 철거').calc.clientPrice === 363);
  // 기준선 문장 답은 약어에서도 다시 묻지 않는다
  const fixture = intake('31평 카페 원복 설비까지 원래대로');
  ok('원복 설비 기준선 답(폐기물·지원금 게이트 유지)', !fixture.gate.missing.some((m) => /원래대로 돌려놓을 기준/.test(m)) && fixture.calc.clientPrice === 513, `${fixture.calc.clientPrice}/${fixture.gate.missing.join(' / ')}`);
  const finish = intake('31평 카페 원복 마감 복구까지');
  ok('원복 마감 기준선 답(폐기물·지원금 게이트 유지)', !finish.gate.missing.some((m) => /원래대로 돌려놓을 기준/.test(m)) && finish.calc.clientPrice === 513);
  // 규모 없는 원복 문의 — 공종은 잡히되 규모 미정으로 차단 (확정 견적 아님)
  const noSize = intake('원복 견적 부탁드립니다');
  ok('규모 없는 원복 차단', noSize.r.trade === 'demolition' && !noSize.gate.ok && has(noSize.gate, /규모/), noSize.gate.missing.join(' / '));
  // 부정 원복은 되살아나지 않는다 (원상복구 부정과 동일)
  const negA = intake('31평 카페 철거 원복은 안 해요');
  const negB = intake('31평 카페 철거 원상복구는 안 해요');
  ok('원복 부정 동일 취급', negA.calc.targetSummary === negB.calc.targetSummary && !negA.gate.ok,
    `${negA.calc.targetSummary} vs ${negB.calc.targetSummary}`);
  // 두 가드 동시: 무도장 + 원복 약어
  const both = intake('태권도장 27평 원복');
  ok('태권도장 원복 차단', both.r.trade === 'demolition' && both.calc.clientPrice === 260 && !both.gate.ok,
    `${both.r.trade}/${both.calc.clientPrice}`);
  // 답 채우면 열리고 손님 문서에 내부 정보 없음
  const answered = intake('31평 카페 원복 견적', {
    survey: { wasteIncluded: true, subsidyBasis: 'gross' },
    demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' },
  });
  answered.c.actuals = { sentMan: '777', contractMan: '666', settledMan: '555' };
  ok('카페 원복 답 후 열림', answered.gate.ok && answered.calc.clientPrice === 513, answered.gate.missing.join(' / '));
  const doc = quoteText(buildQuote(answered.c, answered.calc), answered.calc);
  ok('손님 문서 내부 비노출', !/777|666|555|원가|마진/.test(doc) && !/777|666|555/.test(clientQuoteMessage(answered.c, answered.calc)));
}

console.log(`round33: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
