// 라운드421~430 회귀: 미닫이·여닫이문 · 번호키·월패드 · 등박스·커튼박스 · 공간 천장 · 바닥·벽타일 · 페인트 제목 · 곰팡이·결로 · 주방·욕실 도배 · 케이스 0건 · 교차검수.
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

// ── 421 미닫이문·여닫이문 ──
{
  ok(tradeOf('미닫이문') === 'carpentry' && priceOf('미닫이문') < 80, '421 미닫이문 (옛 미분류 264만 아님)');
  ok(tradeOf('여닫이문') === 'carpentry' && priceOf('여닫이문') < 80, '421 여닫이문 (옛 미분류 264만 아님)');
}
// ── 422 번호키·월패드 ──
{
  ok(tradeOf('번호키 설치') === 'repair' && tradeOf('월패드 교체') === 'electric',
    '422 번호키·월패드 (옛 미분류 264만 아님)');
}
// ── 423 등박스·커튼박스 ──
{
  ok(tradeOf('등박스') === 'carpentry' && classifyRequest('커튼박스').title.includes('커튼박스 시공'),
    '423 등박스·커튼박스 (옛 미분류/커튼 설치 오독 아님)');
  ok(tradeOf('거실 커튼') === 'repair', '423 커튼 유지');
}
// ── 424 공간 천장 ──
{
  ok(tradeOf('욕실 천장') === 'carpentry' && priceOf('욕실 천장') < 80,
    `424 욕실 천장 ${priceOf('욕실 천장')}만 (옛 욕실 389만 아님)`);
  ok(tradeOf('주방 천장') === 'carpentry' && tradeOf('거실 천장') === 'carpentry',
    '424 주방·거실 천장 (옛 358만/미분류 아님)');
}
// ── 425 바닥타일·벽타일 ──
{
  ok(tradeOf('욕실 바닥타일') === 'tilewaterproof' && priceOf('욕실 바닥타일') < 200,
    `425 욕실 바닥타일 ${priceOf('욕실 바닥타일')}만 (옛 욕실 313만 아님)`);
  ok(tradeOf('주방 벽타일') === 'tilewaterproof' && classifyRequest('주방 벽타일').title.includes('약 6㎡'),
    '425 주방 벽타일 규모 추정 (옛 규모 모름 아님)');
}
// ── 426 페인트 제목 ──
{
  ok(tradeOf('외벽 페인트') === 'film' && classifyRequest('담장 페인트').title.includes('담장 페인트'),
    '426 외벽·담장 페인트 제목 (옛 부분 수선 아님)');
  ok(classifyRequest('현관문 페인트').title.includes('현관문 페인트'), '426 현관문 페인트 제목');
}
// ── 427 곰팡이·결로 ──
{
  ok(classifyRequest('곰팡이 제거').title.includes('곰팡이 제거')
    && classifyRequest('결로 단열').title.includes('결로 단열'),
  '427 곰팡이 제거·결로 단열 제목 (옛 부분 수선/목공 m 아님)');
}
// ── 428 주방·욕실 도배 ──
{
  ok(tradeOf('주방 도배') === 'wallpaper' && classifyRequest('주방 도배').title.includes('약 4평')
    && classifyRequest('욕실 도배').title.includes('약 3평'),
  '428 주방·욕실 도배 규모 추정 (옛 규모 모름 105만 아님)');
  ok(tradeOf('도배 장판 24평') === 'wallpaper' && tradeOf('욕실 올수리 1칸') === 'bathroom',
    '428 도배·욕실 유지');
}
// ── 저장·복구 동일 ──
{
  for (const text of ['미닫이문', '월패드 교체', '커튼박스', '욕실 천장', '욕실 바닥타일', '주방 도배']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `429 저장·복구 동일: ${text}`);
  }
}
// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '429 케이스 풀 682·범위확인 290·임베딩 479 유지 (신규 0건, extra77)');
}
// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `430 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 430 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `430 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `430 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `430 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `430 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round421-430 total ${n} checks passed`);
