// 라운드391~400 회귀: 후드·신발장·식탁 공간명 과대 · 공간+가구 bare
// 미분류 · 가구 길이(m) 소실 · 옥상·마당 공사 · 펜스·토목 · 난방 계열 ·
// 태양광·충전기·발전기·펌프 · 석재·벽돌·블록 · 케이스 0건 ·
// 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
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





// ── 391 후드·신발장·식탁 공간명 과대 ──
{
  ok(tradeOf('주방 후드') === 'repair' && priceOf('주방 후드') < 80,
    `391 주방 후드 ${priceOf('주방 후드')}만 (옛 주방 358만 아님)`);
  ok(tradeOf('욕실 신발장') === 'carpentry' && tradeOf('주방 식탁 제작') === 'carpentry',
    '391 욕실 신발장·주방 식탁 (옛 358~389만 아님)');
}

// ── 392 공간+가구 bare 미분류 ──
{
  ok(tradeOf('거실 소파') === 'carpentry' && tradeOf('안방 침대') === 'carpentry'
    && tradeOf('작은방 책상') === 'carpentry' && tradeOf('현관 벤치') === 'carpentry'
    && tradeOf('시스템 행거') === 'repair', '392 거실 소파·안방 침대·책상·벤치·행거 (옛 미분류 아님)');
}

// ── 393 가구 길이(m) 소실 ──
{
  ok(priceOf('붙박이장 제작 3m') > 100 && checkOf('붙박이장 제작 3m'),
    `393 붙박이장 제작 3m ${priceOf('붙박이장 제작 3m')}만 (옛 42만 아님)`);
  ok(tradeOf('책장 2m') === 'carpentry' && tradeOf('거실장 3m') === 'carpentry'
    && tradeOf('행거 2m') === 'carpentry' && tradeOf('수납장 2m') === 'carpentry',
  '393 책장·거실장·행거·수납장 m (옛 미분류/주방 257만 아님)');
  ok(checkOf('신발장 2m 제작'), '393 신발장 2m 제작 확인 게이트 (옛 확정 42만 아님)');
}

// ── 394 옥상·마당 공사 ──
{
  ok(tradeOf('옥상 공사') === 'repair' && tradeOf('마당 공사') === 'repair'
    && checkOf('옥상 공사') && classifyRequest('옥상 공사').patch.scopeCheck,
  '394 옥상·마당 공사 최소 추정+게이트 (옛 미분류 264만 아님)');
  ok(tradeOf('옥상 타일') === 'tilewaterproof' && priceOf('옥상 타일') < 175,
    `394 옥상 타일 ${priceOf('옥상 타일')}만 (옛 175만 아님)`);
  ok(tradeOf('옥상 방수 30평') === 'tilewaterproof', '394 옥상 방수 유지');
}

// ── 395 펜스·토목 ──
{
  ok(tradeOf('펜스 설치') === 'carpentry' && tradeOf('메쉬 펜스') === 'carpentry'
    && tradeOf('담벼락 공사') === 'carpentry', '395 펜스·담벼락 (옛 미분류 264만 아님)');
  ok(tradeOf('석축 공사') === 'groundwork' && tradeOf('파일 공사') === 'groundwork'
    && checkOf('석축 공사'), '395 석축·파일 토목 최소 추정+확인');
}

// ── 396 난방 계열 ──
{
  ok(tradeOf('난방 공사') === 'plumbing' && tradeOf('온돌 공사') === 'plumbing'
    && tradeOf('라디에이터 설치') === 'plumbing' && tradeOf('히트펌프 설치') === 'plumbing'
    && checkOf('난방 공사'), '396 난방·온돌·라디에이터·히트펌프 (옛 미분류 아님)');
  ok(classifyRequest('난방 공사').patch.scopeCheck, '396 난방 범위 확인 게이트');
}

// ── 397 태양광·충전기·발전기·펌프 ──
{
  ok(tradeOf('태양광 설치') === 'electric' && tradeOf('전기차 충전기') === 'electric'
    && tradeOf('발전기 설치') === 'electric' && tradeOf('펌프 교체') === 'plumbing'
    && checkOf('태양광 설치'), '397 태양광·충전기·발전기·펌프 최소 추정+확인');
}

// ── 398 석재·벽돌·블록 ──
{
  ok(tradeOf('화강석 시공') === 'repair' && tradeOf('파벽돌 시공') === 'repair'
    && tradeOf('블록 공사') === 'repair' && tradeOf('유리 블록') === 'repair'
    && checkOf('파벽돌 시공'), '398 화강석·파벽돌·블록·유리블록 (옛 미분류/창호 아님)');
  ok(tradeOf('모노륨') === 'wallpaper', '398 모노륨 장판 (옛 미분류 264만 아님)');
  ok(tradeOf('도배 장판 24평') === 'wallpaper' && tradeOf('욕실 올수리 1칸') === 'bathroom'
    && tradeOf('창호 교체 24평') === 'window', '398 도배·욕실·창호 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['주방 후드', '거실 소파', '붙박이장 제작 3m', '옥상 공사', '태양광 설치', '파벽돌 시공']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `399 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '399 케이스 풀 685·범위확인 293·임베딩 482 유지 (신규 0건, extra74)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `400 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 400 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `400 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `400 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `400 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `400 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round391-400 total ${n} checks passed`);
