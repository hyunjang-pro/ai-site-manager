// 라운드521~530 회귀: 공간품목일반형 · 저장한글금액 · 케이스 0건(extra87) · 교차검수.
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
  ok(tradeOf('팬트리 천장') === 'repair' && tradeOf('창고 바닥') === 'repair' && checkOf('팬트리 천장'), '521 공간 천장·바닥·벽 일반형 (옛 미분류)');
  ok(tradeOf('사무실 문') === 'carpentry' && tradeOf('창고 온수') === 'plumbing' && tradeOf('다락 난방') === 'plumbing', '522 문·난방·온수 일반형');
  ok(tradeOf('카페 소파') === 'carpentry' && tradeOf('창고 수납장') === 'carpentry', '523 가구·수납장 일반형 (옛 미분류·주방 358만)');
  ok(tradeOf('옥상 유리') === 'repair' && tradeOf('학원 냉장고') === 'repair' && tradeOf('마당 거울') === 'repair', '524 가전·유리·거울 일반형 (옛 창호·미분류)');
  ok(titleOf('상가 마루').includes('약 4평') && checkOf('상가 마루'), '525 마루 일반형 (옛 집 전체 351만)');
  ok(tradeOf('드레스룸 콘센트') === 'electric' && tradeOf('드레스룸 변기') === 'bathroom' && priceOf('드레스룸 변기') < 100, '526 콘센트·bare 도기 공간 접두 (옛 복합 356/359만)');
  const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify({ ...base, calledPrice: '삼백만원', paymentsLog: [{ id: 'p', amount: '100만원', memo: '계약금' }] })));
  ok(restored.calledPrice === '300' && restored.paymentsLog[0].amount === 100, '527 저장 한글 금액 복구 (옛 삭제)');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && tradeOf('거실 TV장') === 'carpentry' && priceOf('24평 상가 전체 철거') > 200, '528 전체 공사·TV장 유지');
  for (const text of ['팬트리 천장', '카페 소파', '상가 마루', '드레스룸 변기']) {
    const c = mk(text);
    const r2 = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(r2).clientPrice === computeEstimate(c).clientPrice, `529 저장·복구 동일: ${text}`);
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
console.log(`round521-530 total ${n} checks passed`);
