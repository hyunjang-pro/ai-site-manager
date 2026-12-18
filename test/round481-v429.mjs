// 라운드481~490 회귀: 유리문접이식문 · 방충문방충망 · 휴지걸이칫솔꽂이 · 주방소품 · 우산꽂이택배함우편함 · 빨래바구니 · 공간바닥 · 공간벽 · 케이스 0건(extra83) · 교차검수.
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
  ok(tradeOf('욕실 유리문') === 'carpentry' && tradeOf('주방 접이식문') === 'carpentry', '481 유리문·접이식문 (옛 389/358만 아님)');
  ok(tradeOf('현관 방충문') === 'repair' && tradeOf('욕실 방충망') === 'repair', '482 방충문·방충망 (옛 미분류/389만 아님)');
  ok(tradeOf('휴지걸이') === 'repair' && tradeOf('욕실 칫솔꽂이') === 'repair', '483 휴지걸이·칫솔꽂이');
  ok(tradeOf('주방 양념통') === 'repair' && tradeOf('주방 칼꽂이') === 'repair' && tradeOf('주방 행주걸이') === 'repair', '484 주방 소품 (옛 358만 아님)');
  ok(tradeOf('현관 우산꽂이') === 'repair' && tradeOf('현관 택배함') === 'repair' && tradeOf('상가 우편함') === 'repair', '485 우산꽂이·택배함·우편함 (옛 미분류 아님)');
  ok(tradeOf('욕실 빨래바구니') === 'repair' && priceOf('욕실 빨래바구니') < 80, '486 빨래바구니 (옛 389만 아님)');
  ok(titleOf('욕실 바닥').includes('욕실 바닥 공사') && checkOf('욕실 바닥') && titleOf('거실 바닥').includes('거실 바닥'), '487 공간 바닥 제목+규모 확인');
  ok(titleOf('주방 벽').includes('주방 벽 공사') && checkOf('주방 벽') && titleOf('거실 벽').includes('거실 벽'), '488 공간 벽 제목+규모 확인');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && priceOf('욕실 올수리 1칸') > 300, '488 욕실 올수리 유지');
  ok(tradeOf('거실 장식장') === 'carpentry' && priceOf('욕실 욕조') < 120, '488 전 묶음 회귀 유지');
  for (const text of ['욕실 유리문', '현관 방충문', '주방 양념통', '현관 택배함', '욕실 바닥', '주방 벽']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `489 저장·복구 동일: ${text}`);
  }

}


// ── 케이스 풀 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479 && POOL_ROWS.length === 479,
    '케이스 풀 682·범위확인 290·임베딩 479');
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
console.log(`round481-490 total ${n} checks passed`);
