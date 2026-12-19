// 라운드441~450 회귀: extra78 임베딩 · 수건장·키큰장 · 상업 거울 · 벽난로·온풍기 · 간접등·펜던트 · 부분 마루 · 어닝·캐노피 · 환풍기·덕트 · 케이스 0건(extra79) · 교차검수.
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

// ── 441 extra78 임베딩 ──
{
  const row = POOL_ROWS.find((r) => r[0] === 'X78-001');
  ok(row && row[1] === 'demolition' && row[3] === 17 && row[4] === 600 && row[9] === 1 && row[11] === 1,
    '441 extra78 성북구 17평 600만 폐기물 포함 범위확인 행 임베딩');
}
// ── 442 수건장·슬라이딩장·키큰장·조리대 ──
{
  ok(tradeOf('욕실 수건장') === 'carpentry' && priceOf('욕실 수건장') < 80, '442 욕실 수건장 (옛 욕실 389만 아님)');
  ok(tradeOf('욕실 슬라이딩장') === 'carpentry' && tradeOf('주방 키큰장') === 'carpentry'
    && tradeOf('주방 조리대') === 'carpentry' && priceOf('주방 조리대') < 80, '442 슬라이딩장·키큰장·조리대 (옛 358~389만 아님)');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && tradeOf('싱크대 교체') === 'kitchen', '442 욕실 올수리·싱크대 교체 유지');
}
// ── 443 상업 거울 ──
{
  ok(tradeOf('미용실 거울') === 'repair' && priceOf('미용실 거울') < 80, '443 미용실 거울 (옛 미분류 264만 아님)');
  ok(tradeOf('헬스장 거울') === 'repair' && tradeOf('댄스학원 거울') === 'repair'
    && tradeOf('필라테스 거울') === 'repair', '443 헬스장·댄스학원·필라테스 거울');
}
// ── 444 벽난로·온풍기·벽걸이 선풍기 ──
{
  ok(tradeOf('벽난로 설치') === 'electric' && tradeOf('상가 온풍기') === 'electric', '444 벽난로·온풍기 (옛 미분류 아님)');
  ok(tradeOf('벽걸이 선풍기') === 'electric' && priceOf('벽걸이 선풍기') < 80, '444 벽걸이 선풍기 (옛 철거 178만 아님)');
}
// ── 445 간접등·무드등·펜던트 ──
{
  ok(tradeOf('거실 간접등') === 'electric' && tradeOf('침실 무드등') === 'electric', '445 간접등·무드등 (옛 미분류 아님)');
  ok(tradeOf('주방 펜던트') === 'electric' && priceOf('주방 펜던트') < 80, '445 주방 펜던트 (옛 주방 358만 아님)');
}
// ── 446 부분 공간 마루 ──
{
  ok(tradeOf('현관 마루') === 'wallpaper' && priceOf('현관 마루') < 150 && titleOf('현관 마루').includes('현관 마루'),
    `446 현관 마루 ${priceOf('현관 마루')}만 (옛 전체 351만 아님)`);
  ok(priceOf('주방 마루') < 200 && priceOf('베란다 마루') < 200 && checkOf('주방 마루'), '446 주방·베란다 마루 부분 추정+확인');
}
// ── 447 어닝·차양·그늘막·캐노피 ──
{
  ok(tradeOf('상가 어닝') === 'repair' && priceOf('상가 어닝') < 80, '447 상가 어닝 (옛 철거 184만 아님)');
  ok(tradeOf('상가 차양') === 'repair' && tradeOf('옥상 그늘막') === 'repair'
    && tradeOf('주차장 캐노피') === 'repair', '447 차양·그늘막·캐노피 (옛 미분류 아님)');
  ok(tradeOf('간판 철거') === 'demolition', '447 간판 철거 유지');
}
// ── 448 환풍기·덕트 ──
{
  ok(tradeOf('세탁실 환풍기') === 'electric' && tradeOf('창문 환풍기') === 'electric'
    && priceOf('창문 환풍기') < 80, '448 세탁실·창문 환풍기 (옛 미분류·창호 274만 아님)');
  ok(tradeOf('욕실 덕트') === 'electric' && tradeOf('덕트 공사') === 'electric'
    && priceOf('덕트 공사') < 80, '448 욕실 덕트·덕트 공사 (옛 358~389만 아님)');
}
// ── 저장·복구 동일 ──
{
  for (const text of ['욕실 수건장', '미용실 거울', '벽난로 설치', '현관 마루', '상가 어닝', '덕트 공사']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `449 저장·복구 동일: ${text}`);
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
console.log(`round441-450 total ${n} checks passed`);
