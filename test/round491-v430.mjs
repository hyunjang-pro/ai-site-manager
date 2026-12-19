// 라운드491~500 회귀: 블라인드 · 욕실타일 · 공간페인트 · 필름제목 · 공간문 · 상판후드 · 공간온수 · 공간난방 · 케이스 0건(extra84) · 교차검수.
// 새 기록 카드 추가 없음 — 실제 결함만 고쳤다. 페르소나는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';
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
const titleOf = (text) => classifyRequest(text).title;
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

{
  ok(tradeOf('욕실 블라인드') === 'repair' && tradeOf('주방 블라인드') === 'repair', '491 블라인드 (옛 389/274만 아님)');
  ok(titleOf('욕실 타일').includes('욕실 타일 시공') && checkOf('욕실 타일'), '492 욕실 타일 제목+면적 확인');
  ok(titleOf('욕실 페인트').includes('욕실 페인트') && tradeOf('거실 페인트') === 'film', '493 공간 페인트 제목');
  ok(titleOf('방문 필름').includes('방문 필름') && titleOf('싱크대 필름').includes('싱크대 필름'), '494 필름 제목');
  ok(tradeOf('욕실 문') === 'carpentry' && tradeOf('거실 문') === 'carpentry' && tradeOf('현관 문') === 'carpentry', '495 공간 문 (옛 389만/미분류 아님)');
  ok(tradeOf('거실 상판') === 'repair' && tradeOf('욕실 후드') === 'repair' && tradeOf('거실 후드') === 'repair', '496 상판·후드 (옛 358/389만 아님)');
  ok(tradeOf('욕실 온수') === 'plumbing' && tradeOf('주방 온수') === 'plumbing', '497 공간 온수 (옛 389/358만 아님)');
  ok(titleOf('거실 난방').includes('거실 난방 공사') && checkOf('거실 난방') && tradeOf('욕실 난방') === 'plumbing', '498 공간 난방 제목+규모 확인');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && priceOf('욕실 올수리 1칸') > 300, '498 욕실 올수리 유지');
  ok(tradeOf('주방 싱크대 3.2m') === 'kitchen', '498 주방 싱크대 유지');
  for (const text of ['욕실 블라인드', '욕실 타일', '욕실 페인트', '욕실 문', '욕실 온수', '거실 난방']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `499 저장·복구 동일: ${text}`);
  }

}


// ── 케이스 풀 ──
{
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482 && POOL_ROWS.length === 482,
    '케이스 풀 685·범위확인 293·임베딩 482');
}
// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s)
      || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s);
  });
  ok(hits.length === 0, `HTML 삽입·eval·new Function·키 모양 문자열 0 (파일 ${files.length}개 검사)`);
}
// ── 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `교차검수 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `교차검수 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `교차검수 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `교차검수 ${name} 하한 아래 최종 차단`);
  }
}
console.log(`round491-500 total ${n} checks passed`);
