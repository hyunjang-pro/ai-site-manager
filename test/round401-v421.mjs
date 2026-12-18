// 라운드401~410 회귀: 싱크볼·개수대 공간명 과대 · 수납장/팬트리/홈바
// bare · 아일랜드 과대 · 식탁등 오독 · 트랩/환기구/점검구 공간명 ·
// 실리콘/코킹 공간명 · 문 부속 공간명 · 에어컨 대수 제목 · 케이스 0건 ·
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






// ── 401 싱크볼·개수대 공간명 과대 ──
{
  ok(tradeOf('주방 싱크볼') === 'repair' && priceOf('주방 싱크볼') < 80,
    `401 주방 싱크볼 ${priceOf('주방 싱크볼')}만 (옛 주방 358만 아님)`);
  ok(tradeOf('욕실 개수대') === 'repair' && tradeOf('주방 개수대') === 'repair',
    '401 욕실·주방 개수대 (옛 복합 721만/주방 358만 아님)');
}

// ── 402 수납장·팬트리·홈바 bare ──
{
  ok(tradeOf('거실 수납장') === 'repair' && tradeOf('안방 수납장') === 'repair',
    '402 거실·안방 수납장 (옛 주방 358만 아님)');
  ok(tradeOf('주방 팬트리') === 'carpentry' && tradeOf('욕실 홈바') === 'carpentry'
    && tradeOf('현관 팬트리') === 'carpentry', '402 주방 팬트리·욕실 홈바·현관 팬트리');
}

// ── 403 아일랜드 과대 ──
{
  ok(tradeOf('주방 아일랜드') === 'carpentry' && priceOf('주방 아일랜드') < 80,
    `403 주방 아일랜드 ${priceOf('주방 아일랜드')}만 (옛 주방 358만 아님)`);
  ok(tradeOf('아일랜드 수전') === 'plumbing' && priceOf('아일랜드 수전') < 80,
    `403 아일랜드 수전 ${priceOf('아일랜드 수전')}만 (옛 복합 407만 아님)`);
  ok(tradeOf('싱크대 교체 3.2m') === 'kitchen', '403 싱크대 전체 유지');
}

// ── 404 식탁등 오독 ──
{
  ok(tradeOf('주방 식탁등') === 'electric' && tradeOf('식탁등 설치') === 'electric'
    && tradeOf('펜던트등') === 'electric', '404 식탁등·펜던트등 (옛 식탁 제작/폐기물/미분류 아님)');
}

// ── 405 트랩·환기구·점검구 공간명 ──
{
  ok(tradeOf('욕실 트랩') === 'plumbing' && tradeOf('주방 환기구') === 'repair'
    && tradeOf('욕실 점검구') === 'repair' && tradeOf('세탁 트랩') === 'plumbing',
  '405 욕실 트랩·주방 환기구·점검구·세탁 트랩 (옛 358~389만/미분류 아님)');
}

// ── 406 실리콘·코킹 공간명 ──
{
  ok(tradeOf('욕실 실리콘') === 'repair' && priceOf('욕실 실리콘') < 80,
    `406 욕실 실리콘 ${priceOf('욕실 실리콘')}만 (옛 욕실 389만 아님)`);
  ok(tradeOf('타일 코킹') === 'repair' && priceOf('타일 코킹') < 80, '406 타일 코킹 (옛 타일·방수 175만 아님)');
}

// ── 407 문 부속 공간명 ──
{
  ok(tradeOf('욕실 손잡이') === 'carpentry' && tradeOf('싱크대 손잡이') === 'carpentry'
    && tradeOf('욕실 경첩') === 'carpentry' && tradeOf('욕실 문선') === 'carpentry',
  '407 욕실 손잡이·경첩·문선, 싱크대 손잡이 (옛 358~389만 아님)');
  ok(tradeOf('문 스토퍼') === 'carpentry' && tradeOf('현관 문선') === 'carpentry',
    '407 문 스토퍼·현관 문선 (옛 미분류 아님)');
}

// ── 408 에어컨 대수 제목 ──
{
  ok(classifyRequest('에어컨 3대 설치').title.includes('에어컨 설치 3대') && checkOf('에어컨 3대 설치'),
    '408 에어컨 3대 설치 제목·확인 (옛 부분 수선 제목 아님)');
  ok(tradeOf('도배 장판 24평') === 'wallpaper' && tradeOf('욕실 올수리 1칸') === 'bathroom',
    '408 도배·욕실 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['주방 싱크볼', '거실 수납장', '주방 아일랜드', '식탁등 설치', '욕실 트랩', '욕실 손잡이']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `409 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 681 && POOL_META.detail === 289 && POOL_META.embedded === 478,
    '409 케이스 풀 681·범위확인 289·임베딩 478 유지 (신규 0건, extra75)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `410 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 410 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `410 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `410 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `410 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `410 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round401-410 total ${n} checks passed`);
