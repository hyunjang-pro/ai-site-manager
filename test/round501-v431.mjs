// 라운드501~510 회귀: 세면대3칸오독 · 한글금액 · 부른금액깎임 · bare변기세면대 · 소품bare · 방공간 · 방페인트마루 · 커튼실리콘신발장파티션 · 케이스 0건(extra85) · 교차검수.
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
import { parseManwonInput } from '../src/lib/payments.js';
import { parseCalledPriceDraft } from '../src/lib/useCalledPrice.js';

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
  ok(titleOf('욕실 세면대').includes('세면대만') && priceOf('욕실 세면대') < 100, '501 세면대 3칸 오독 해소 (옛 1168만)');
  ok(titleOf('욕실 세개 올수리').includes('3칸') && titleOf('욕실 하나 올수리').includes('1칸'), '501 진짜 칸수 유지');
  ok(parseManwonInput('삼백오십만원').amount === 350 && parseManwonInput('백오십만원').amount === 150
    && parseManwonInput('십오만원').amount === 15 && parseManwonInput('일억이천만원').amount === 12000
    && !parseManwonInput('만원').ok, '502 한글 금액 십·백 자리');
  ok(parseCalledPriceDraft('삼백만원').amount === 300 && parseCalledPriceDraft('오천만원').amount === 5000
    && parseCalledPriceDraft('십만원').amount === 10 && parseCalledPriceDraft('-100만원').amount === null
    && parseCalledPriceDraft('10,000,000원').amount === 1000, '503 부른 금액 한글 깎임·음수·원단위');
  ok(tradeOf('욕실 변기') === 'bathroom' && priceOf('욕실 변기') < 100 && priceOf('세면대') < 100, '504 bare 변기·세면대 (옛 389만)');
  ok(tradeOf('욕실 유리') === 'repair' && tradeOf('욕실 수건') === 'repair' && tradeOf('주방 행주') === 'repair' && tradeOf('주방 도마') === 'repair', '505 소품 bare (옛 389/358만)');
  ok(tradeOf('방 천장') === 'repair' && tradeOf('방 문') === 'carpentry' && tradeOf('방 에어컨') === 'repair' && tradeOf('방 침대') === 'carpentry', '506 방 공간 (옛 미분류·철거)');
  ok(titleOf('방 페인트').includes('방 페인트') && titleOf('방 마루').includes('방 마루 약 4평'), '507 방 페인트·마루 (옛 부분수선·351만)');
  ok(tradeOf('주방 커튼') === 'repair' && tradeOf('욕실 에어컨') === 'repair' && titleOf('현관 신발장').includes('신발장 제작') && titleOf('거실 파티션').includes('파티션 제작'), '508 커튼·에어컨·신발장·파티션');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && priceOf('욕실 올수리 1칸') > 300, '508 욕실 올수리 유지');
  for (const text of ['욕실 세면대', '방 에어컨', '방 마루', '주방 커튼']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `509 저장·복구 동일: ${text}`);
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
console.log(`round501-510 total ${n} checks passed`);
