// 라운드471~480 회귀: 장식장진열장 · 상업가구 · 의자 · 협탁 · 욕조 · 실링팬온열등 · 에어컨 · 난간공간문 · 케이스 0건(extra82) · 교차검수.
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
  ok(tradeOf('거실 장식장') === 'carpentry' && priceOf('거실 장식장') < 80, '471 장식장 (옛 미분류 264만 아님)');
  ok(tradeOf('카페 진열장') === 'carpentry' && tradeOf('상가 진열대') === 'carpentry', '471 진열장·진열대');
  ok(tradeOf('회의실 테이블') === 'carpentry' && tradeOf('학원 책상') === 'carpentry' && tradeOf('병원 침대') === 'carpentry', '472 상업 가구 (옛 미분류 아님)');
  ok(tradeOf('미용실 의자') === 'carpentry' && titleOf('식당 의자 4개').includes('4개'), '473 의자·개수');
  ok(tradeOf('안방 협탁') === 'carpentry' && priceOf('안방 협탁') < 80, '474 협탁 (옛 미분류 264만 아님)');
  ok(priceOf('욕실 욕조') < 120 && titleOf('욕실 욕조').includes('욕조만'), `475 욕실 욕조 ${priceOf('욕실 욕조')}만 (옛 389만 아님)`);
  ok(priceOf('욕조') < 120 && priceOf('화장실 욕조 2개') > priceOf('욕실 욕조'), '475 bare 욕조·개수 비례');
  ok(tradeOf('주방 실링팬') === 'electric' && tradeOf('욕실 온열등') === 'electric', '476 실링팬·온열등 (옛 358/389만 아님)');
  ok(tradeOf('거실 에어컨') === 'repair' && titleOf('거실 에어컨').includes('에어컨 설치'), '477 거실 에어컨 (옛 철거 오독 아님)');
  ok(tradeOf('거실 에어컨 철거') === 'demolition', '477 에어컨 철거 명시는 철거 유지');
  ok(tradeOf('베란다 난간') === 'repair' && tradeOf('옥상 문') === 'carpentry' && tradeOf('지하실 문') === 'carpentry' && tradeOf('다락 문') === 'carpentry', '478 난간·공간 문 (옛 미분류 아님)');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && priceOf('욕실 올수리 1칸') > 300, '478 욕실 올수리 유지');
  for (const text of ['거실 장식장', '회의실 테이블', '욕실 욕조', '거실 에어컨', '옥상 문', '안방 협탁']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `479 저장·복구 동일: ${text}`);
  }

}


// ── 케이스 풀 ──
{
  ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483 && POOL_ROWS.length === 483,
    '케이스 풀 686·범위확인 294·임베딩 483');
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
console.log(`round471-480 total ${n} checks passed`);
