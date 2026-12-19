// 라운드411~420 회귀: 샤워부스·파티션·온풍기 공간명 · 주방 가전 · TV벽걸이 철거 오독 · 아트월·TV장 · 빨래건조대·방충망 · 화장대·책장·침대프레임 · 중문·도어락 제목 · 거울·선반 공간명 · 수도배관 도배 오독·단내림 · 케이스 0건 · 교차검수.
// 새 기록 카드 추가 없음 — 실제 결함만 고쳤다. 페르소나는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
const priceOf = (text) => computeEstimate(mk(text)).clientPrice;
const tradeOf = (text) => classifyRequest(text).trade;
const checkOf = (text) => classifyRequest(text).patch.needsCheck === true;
const root = new URL('../src/', import.meta.url).pathname;
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|jsx)$/.test(name)) files.push(p);
  }
};
walk(root);
const DEMO = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다';

// ── 411 욕실 샤워부스·파티션·해바라기샤워·온풍기 ──
{
  ok(tradeOf('욕실 샤워부스') === 'repair' && priceOf('욕실 샤워부스') < 80,
    `411 욕실 샤워부스 ${priceOf('욕실 샤워부스')}만 (옛 욕실 389만 아님)`);
  ok(tradeOf('욕실 파티션') === 'repair' && priceOf('욕실 파티션') < 80,
    `411 욕실 파티션 ${priceOf('욕실 파티션')}만 (옛 복합 657만 아님)`);
  ok(tradeOf('욕실 해바라기샤워') === 'repair' && tradeOf('욕실 온풍기') === 'electric',
    '411 해바라기샤워·온풍기 (옛 욕실 389만 아님)');
}
// ── 412 주방 가전 공간명·bare ──
{
  for (const t of ['주방 인덕션', '주방 가스레인지', '주방 쿡탑', '주방 식기세척기', '주방 정수기', '주방 음식물처리기', '렌지후드']) {
    ok(tradeOf(t) === 'repair' && priceOf(t) < 80, `412 ${t} ${priceOf(t)}만 (옛 주방 358만 아님)`);
  }
  ok(tradeOf('싱크대 교체 3.2m') === 'kitchen', '412 싱크대 전체 유지');
}
// ── 413 TV 벽걸이·아트월·TV장 ──
{
  ok(tradeOf('거실 TV 벽걸이') === 'repair' && priceOf('거실 TV 벽걸이') < 80,
    `413 거실 TV 벽걸이 ${priceOf('거실 TV 벽걸이')}만 (옛 철거 178만 아님)`);
  ok(tradeOf('거실 아트월') === 'carpentry' && tradeOf('거실 TV장') === 'carpentry',
    '413 아트월·TV장 (옛 미분류 264만 아님)');
}
// ── 414 빨래건조대·창문 방충망 ──
{
  ok(tradeOf('베란다 빨래건조대') === 'repair' && priceOf('베란다 빨래건조대') < 80,
    '414 빨래건조대 (옛 미분류 174만 아님)');
  ok(tradeOf('창문 방충망') === 'repair' && priceOf('창문 방충망') < 80,
    `414 창문 방충망 ${priceOf('창문 방충망')}만 (옛 창호 274만 아님)`);
}
// ── 415 파우더룸 화장대·책장·침대 프레임 ──
{
  ok(tradeOf('파우더룸 화장대') === 'carpentry' && tradeOf('아이방 책장') === 'carpentry'
    && tradeOf('침대 프레임') === 'carpentry', '415 화장대·책장·침대 프레임 (옛 미분류 264만 아님)');
}
// ── 416 중문·도어락 제목·규모 ──
{
  ok(classifyRequest('현관 중문').title.includes('중문 설치') && tradeOf('현관 중문') === 'repair',
    '416 현관 중문 제목 (옛 부분 수선 아님)');
  ok(classifyRequest('현관 도어락').title.includes('도어락 설치') && tradeOf('현관 도어락') === 'repair',
    '416 현관 도어락 제목 (옛 목공 m 규모 아님)');
}
// ── 417 거실 거울·선반 공간명 ──
{
  ok(tradeOf('거실 거울') === 'repair' && priceOf('거실 거울') < 80, '417 거실 거울 (옛 미분류 264만 아님)');
  ok(tradeOf('거실 선반') === 'carpentry' && classifyRequest('세탁실 선반').title.includes('선반 제작'),
    '417 거실·세탁실 선반 제목 (옛 목공 m 규모 아님)');
}
// ── 418 수도배관·단내림 오독 ──
{
  ok(tradeOf('수도배관 교체') === 'plumbing' && priceOf('수도배관 교체') < 80,
    `418 수도배관 교체 ${priceOf('수도배관 교체')}만 (옛 도배 105만 아님 — '수도배관' 속 '도배')`);
  ok(tradeOf('에어컨 단내림') === 'carpentry' && priceOf('에어컨 단내림') < 80,
    '418 에어컨 단내림 (옛 철거 178만 아님)');
  ok(tradeOf('도배 장판 24평') === 'wallpaper' && tradeOf('욕실 올수리 1칸') === 'bathroom',
    '418 도배·욕실 유지');
}
// ── 저장·복구 동일 ──
{
  for (const text of ['욕실 샤워부스', '주방 인덕션', '거실 TV 벽걸이', '창문 방충망', '현관 중문', '수도배관 교체']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `419 저장·복구 동일: ${text}`);
  }
}
// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '419 케이스 풀 685·범위확인 293·임베딩 482 유지 (신규 0건, extra76)');
}
// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `420 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 420 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', DEMO],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    const calc = computeEstimate(c);
    const q = buildQuote(c, calc, null, null);
    const txt = quoteText(q, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `420 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `420 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `420 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `420 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round411-420 total ${n} checks passed`);
