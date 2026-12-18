// 라운드431~440 회귀: 키큰장·베란다창고 · 사다리·난간·디딤석 · 카페카운터·테이블·책상 · 간판 철거 오독·셔터 · 화장실 칸막이 복합 과대 · 공간 문 · 공간 확장 · 차선 제목 · 케이스 B 1건 채택 기록 · 교차검수.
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

// ── 431 키큰장·베란다 창고 ──
{
  ok(tradeOf('키큰장') === 'carpentry' && priceOf('키큰장') < 80, '431 키큰장 (옛 미분류 264만 아님)');
  ok(tradeOf('베란다 창고') === 'carpentry' && priceOf('베란다 창고') < 80, '431 베란다 창고 (옛 미분류 264만 아님)');
}
// ── 432 다락 사다리·옥상 난간·디딤석 ──
{
  ok(tradeOf('다락 사다리') === 'repair' && tradeOf('옥상 난간') === 'repair'
    && tradeOf('현관 디딤석') === 'repair', '432 사다리·난간·디딤석 (옛 미분류 174~264만 아님)');
}
// ── 433 카페 카운터·테이블·사무실 책상 ──
{
  ok(tradeOf('카페 카운터') === 'carpentry' && priceOf('카페 카운터') < 100,
    `433 카페 카운터 ${priceOf('카페 카운터')}만 (옛 미분류 287만 아님)`);
  ok(tradeOf('카페 테이블') === 'carpentry' && tradeOf('사무실 책상') === 'carpentry',
    '433 카페 테이블·사무실 책상 (옛 미분류 287만 아님)');
}
// ── 434 간판·셔터 ──
{
  ok(tradeOf('상가 간판') === 'repair' && priceOf('상가 간판') < 80,
    `434 상가 간판 ${priceOf('상가 간판')}만 (옛 철거 178만 아님)`);
  ok(tradeOf('간판 철거') === 'demolition', '434 간판 철거 유지');
  ok(tradeOf('상가 셔터') === 'repair' && tradeOf('창고 셔터') === 'repair',
    '434 상가·창고 셔터 (옛 미분류 264~287만 아님)');
}
// ── 435 화장실 칸막이 ──
{
  ok(tradeOf('화장실 칸막이') === 'carpentry' && priceOf('화장실 칸막이') < 250,
    `435 화장실 칸막이 ${priceOf('화장실 칸막이')}만 (옛 복합 517만 아님)`);
  ok(priceOf('화장실 칸막이 2칸') < 250, '435 화장실 칸막이 2칸 (옛 복합 816만 아님)');
}
// ── 436 공간 문 ──
{
  ok(tradeOf('다용도실 문') === 'carpentry' && tradeOf('베란다 문') === 'carpentry'
    && tradeOf('세탁실 문') === 'carpentry', '436 다용도실·베란다·세탁실 문 (옛 미분류 아님)');
}
// ── 437 공간 확장 ──
{
  ok(tradeOf('거실 확장') === 'carpentry' && checkOf('거실 확장'),
    '437 거실 확장 확인 게이트 (옛 미분류 264만 아님)');
  ok(tradeOf('욕실 확장') === 'carpentry' && priceOf('욕실 확장') < 150,
    `437 욕실 확장 ${priceOf('욕실 확장')}만 (옛 욕실 389만 아님)`);
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom', '437 욕실 올수리 유지');
}
// ── 438 주차장 차선 ──
{
  ok(classifyRequest('주차장 차선 도색').title.includes('차선 도색') && checkOf('주차장 차선 도색'),
    '438 주차장 차선 제목·확인 (옛 부분 수선 아님)');
}
// ── 저장·복구 동일 ──
{
  for (const text of ['키큰장', '카페 카운터', '상가 간판', '화장실 칸막이', '다용도실 문', '거실 확장']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `439 저장·복구 동일: ${text}`);
  }
}
// ── 케이스 풀 유지 (신규 1건은 extra78 기록, 임베딩 다음 묶음) ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '439 케이스 풀 682·범위확인 290·임베딩 479 유지 (신규 B 1건 extra78 채택 기록, 임베딩 대기)');
}
// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `440 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 440 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `440 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `440 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `440 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `440 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round431-440 total ${n} checks passed`);
