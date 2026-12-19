// 라운드371~380 회귀: 상판·수납 공간명 과대 · 블라인드 종류 창호 과대 ·
// 가구 제작 미분류 · CCTV·경보기·계량기 · 청소 오독 · 덕트·환기 기기 ·
// 계단·다락·지하 미분류 · 부분 공간 기본값 과대 · 케이스 0건 ·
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



// ── 371 상판·수납 공간명 과대 ──
{
  ok(tradeOf('욕실 상판') === 'repair' && priceOf('욕실 상판') < 80 && checkOf('욕실 상판'),
    `371 욕실 상판 ${priceOf('욕실 상판')}만 (옛 복합 721만 아님)`);
  ok(tradeOf('세면대 상판') === 'repair' && tradeOf('싱크대 상판') === 'repair'
    && tradeOf('싱크대 하부장') === 'repair' && tradeOf('대리석 상판') === 'repair',
  '371 세면대·싱크대 상판/하부장·대리석 상판 (옛 358~721만 아님)');
  ok(tradeOf('주방 수납') === 'repair' && tradeOf('욕실 수납') === 'repair'
    && tradeOf('현관 수납장') === 'repair', '371 주방·욕실·현관 수납 (옛 358~389만 아님)');
  ok(tradeOf('싱크대 교체 3.2m') === 'kitchen' && tradeOf('욕실 올수리 1칸') === 'bathroom',
    '371 싱크대 전체·욕실 올수리 유지');
}

// ── 372 블라인드·커튼 종류 ──
{
  ok(tradeOf('암막커튼') === 'repair' && priceOf('암막커튼') < 80 && checkOf('암막커튼'),
    `372 암막커튼 ${priceOf('암막커튼')}만 (옛 창호 274만 아님)`);
  ok(tradeOf('롤블라인드') === 'repair' && tradeOf('허니콤 블라인드') === 'repair'
    && tradeOf('전동 커튼') === 'repair' && tradeOf('콤비 블라인드') === 'repair',
  '372 롤·허니콤·전동·콤비 블라인드/커튼');
  ok(tradeOf('창호 교체 24평') === 'window', '372 창호 전체 유지');
}

// ── 373 가구 제작 미분류 ──
{
  ok(tradeOf('소파 제작') === 'carpentry' && tradeOf('침대 제작') === 'carpentry'
    && tradeOf('책상 제작') === 'carpentry' && tradeOf('식탁 제작') === 'carpentry'
    && priceOf('소파 제작') < 80, '373 소파·침대·책상·식탁 제작 (옛 미분류 264만 아님)');
  ok(tradeOf('행거 설치') === 'repair' && tradeOf('옷걸이 설치') === 'repair', '373 행거·옷걸이');
}

// ── 374 보안·계량 전기 ──
{
  ok(tradeOf('CCTV 설치') === 'electric' && tradeOf('화재경보기 설치') === 'electric'
    && tradeOf('계량기 교체') === 'electric' && tradeOf('두꺼비집 교체') === 'electric'
    && priceOf('CCTV 설치') < 80, '374 CCTV·경보기·계량기·두꺼비집 (옛 미분류 264만 아님)');
}

// ── 375 청소 오독 ──
{
  ok(tradeOf('유리 청소') === 'labor' && tradeOf('창문 청소') === 'labor'
    && priceOf('유리 청소') < 80, '375 유리·창문 청소 (옛 창호 274만 아님)');
  ok(tradeOf('간판 청소') === 'labor' && tradeOf('어닝 청소') === 'labor'
    && tradeOf('덕트 청소') === 'labor', '375 간판·어닝·덕트 청소 (옛 철거·주방 아님)');
  ok(tradeOf('간판 철거') === 'demolition', '375 간판 철거 유지');
}

// ── 376 덕트·환기 기기 ──
{
  ok(tradeOf('후드 덕트') === 'repair' && priceOf('후드 덕트') < 80,
    `376 후드 덕트 ${priceOf('후드 덕트')}만 (옛 주방 358만 아님)`);
  ok(tradeOf('전열교환기 설치') === 'electric' && tradeOf('공기청정기 설치') === 'electric'
    && tradeOf('제습기 설치') === 'electric', '376 전열교환기·공기청정기·제습기');
}

// ── 377 계단·다락·지하 ──
{
  ok(tradeOf('계단 공사') === 'repair' && tradeOf('다락방 공사') === 'repair'
    && tradeOf('지하실 공사') === 'repair' && tradeOf('주차장 공사') === 'repair'
    && checkOf('계단 공사'), '377 계단·다락·지하·주차장 최소 추정+확인 (옛 미분류 264만 아님)');
  ok(classifyRequest('계단 공사').patch.scopeCheck, '377 계단 범위 확인 게이트');
}

// ── 378 부분 공간 기본값 ──
{
  ok(tradeOf('거실 타일') === 'tilewaterproof' && priceOf('거실 타일') < 175 && checkOf('거실 타일'),
    `378 거실 타일 ${priceOf('거실 타일')}만 (옛 175만 아님)`);
  ok(priceOf('다용도실 타일') < 120 && priceOf('세탁실 타일') < 120, '378 다용도실·세탁실 타일');
  ok(priceOf('현관 도배') < 90 && priceOf('베란다 도배') < 90, '378 현관·베란다 도배 (옛 105만 아님)');
  ok(priceOf('주방 장판') < 80 && priceOf('욕실 장판') < 80, '378 주방·욕실 장판 (옛 114만 아님)');
  ok(tradeOf('주방 문') === 'carpentry' && priceOf('주방 문') < 80,
    `378 주방 문 ${priceOf('주방 문')}만 (옛 주방 358만 아님)`);
  ok(tradeOf('도배 장판 24평') === 'wallpaper', '378 도배·장판 전체 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['욕실 상판', '암막커튼', '소파 제작', 'CCTV 설치', '간판 청소', '거실 타일']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `378 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483,
    '379 케이스 풀 686·범위확인 294·임베딩 483 유지 (신규 0건, extra72)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `380 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 380 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `380 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `380 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `380 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `380 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round371-380 total ${n} checks passed`);
