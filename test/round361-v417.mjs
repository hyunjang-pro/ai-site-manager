// 라운드361~370 회귀: 천장 계열 오독 · 도배/욕실 철거만 과대 · 부분 타일/
// 방수 페인트 과대 · 일상어 미분류(피아노 운반·안전망·동파·매트·조경) ·
// 지붕 계열 · 셔터/창고/비계 · 베란다 확장/창틀 과대 · 케이스 0건 ·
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


// ── 361 천장 계열 오독 ──
{
  ok(tradeOf('석고 천장') === 'carpentry' && priceOf('석고 천장') < 120 && checkOf('석고 천장'),
    `361 석고 천장 ${priceOf('석고 천장')}만 (옛 철거 178만 아님)`);
  ok(tradeOf('천장 석고보드') === 'carpentry' && tradeOf('우물천장') === 'carpentry',
    '361 천장 석고보드·우물천장 (옛 미분류 264만 아님)');
  ok(tradeOf('천장 선풍기') === 'electric' && tradeOf('실링팬') === 'electric' && priceOf('실링팬') < 80,
    '361 천장 선풍기·실링팬 전기 (옛 미분류 264만 아님)');
  ok(tradeOf('천장 철거') === 'demolition', '361 천장 철거 명시는 철거 유지');
}

// ── 362 철거만 과대 ──
{
  ok(tradeOf('도배 철거 24평') === 'demolition' && priceOf('도배 철거 24평') < 120 && checkOf('도배 철거 24평'),
    `362 도배 철거 24평 ${priceOf('도배 철거 24평')}만 (옛 복합 370만 아님)`);
  ok(tradeOf('욕실 철거 1칸') === 'demolition' && priceOf('욕실 철거 1칸') < 100 && checkOf('욕실 철거 1칸'),
    `362 욕실 철거 1칸 ${priceOf('욕실 철거 1칸')}만 (옛 욕실 공사 117만 아님)`);
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom' && tradeOf('도배 장판 24평') === 'wallpaper',
    '362 욕실 올수리·도배 시공 유지');
}

// ── 363 부분 타일·방수 페인트 ──
{
  ok(tradeOf('현관 타일') === 'tilewaterproof' && priceOf('현관 타일') < 120 && checkOf('현관 타일'),
    `363 현관 타일 ${priceOf('현관 타일')}만 (옛 175만 아님)`);
  ok(priceOf('베란다 타일') < 150 && checkOf('베란다 타일'),
    `363 베란다 타일 ${priceOf('베란다 타일')}만 (옛 175만 아님)`);
  ok(tradeOf('방수 페인트') === 'repair' && priceOf('방수 페인트') < 80,
    `363 방수 페인트 ${priceOf('방수 페인트')}만 (옛 복합 318만 아님)`);
  ok(tradeOf('욕실 타일 교체 1칸') === 'tilewaterproof', '363 욕실 타일 경로 유지');
}

// ── 364 일상어 미분류 1 ──
{
  ok(tradeOf('피아노 운반') === 'repair' && priceOf('피아노 운반') < 80, '364 피아노 운반 (옛 미분류 264만 아님)');
  ok(tradeOf('안전망 설치') === 'repair' && tradeOf('방범창 설치') === 'repair', '364 안전망·방범창');
  ok(tradeOf('팬트리 시공') === 'carpentry' && tradeOf('홈바 제작') === 'carpentry'
    && tradeOf('흡음 패널 시공') === 'repair' && tradeOf('전기레인지 설치') === 'repair'
    && tradeOf('천장 건조대') === 'repair', '364 팬트리·홈바·흡음패널·전기레인지·천장건조대');
}

// ── 365 일상어 미분류 2 ──
{
  ok(tradeOf('동파 수리') === 'plumbing' && priceOf('동파 수리') < 80, '365 동파 수리 (옛 미분류 264만 아님)');
  ok(tradeOf('층간소음 매트') === 'repair' && priceOf('바닥 매트 시공 24평') < 150,
    `365 바닥 매트 24평 ${priceOf('바닥 매트 시공 24평')}만 (옛 미분류 355만 아님)`);
  ok(tradeOf('인조잔디 시공') === 'repair' && tradeOf('조경 공사') === 'repair'
    && tradeOf('콘크리트 포장') === 'repair' && checkOf('조경 공사'), '365 인조잔디·조경·포장 최소 추정+확인');
}

// ── 366 지붕 계열 ──
{
  ok(tradeOf('지붕 수리') === 'repair' && tradeOf('기와 교체') === 'repair'
    && tradeOf('슬레이트 지붕') === 'repair' && tradeOf('판넬 창고') === 'repair'
    && checkOf('지붕 수리'), '366 지붕·기와·슬레이트·판넬 (옛 미분류 264만 아님)');
  ok(tradeOf('슬레이트 철거') === 'demolition', '366 슬레이트 철거는 철거(석면) 경로 유지');
}

// ── 367 셔터·창고·비계 ──
{
  ok(tradeOf('셔터 수리') === 'repair' && tradeOf('차고문 교체') === 'repair'
    && priceOf('셔터 수리') < 80, '367 셔터·차고문 (옛 미분류 264만 아님)');
  ok(tradeOf('창고 제작') === 'repair' && tradeOf('컨테이너 설치') === 'repair'
    && tradeOf('비계 설치') === 'repair' && tradeOf('경사로 설치') === 'repair'
    && tradeOf('계단 난간') === 'repair' && checkOf('비계 설치'), '367 창고·컨테이너·비계·경사로·계단난간');
}

// ── 368 확장·창틀 ──
{
  ok(tradeOf('베란다 확장') === 'carpentry' && checkOf('베란다 확장')
    && priceOf('발코니 확장 24평') < 200,
    `368 발코니 확장 24평 ${priceOf('발코니 확장 24평')}만 (옛 미분류 355만·집평수 환산 아님)`);
  ok(tradeOf('창틀 교체') === 'window' && priceOf('창틀 교체') < 150 && checkOf('창틀 교체'),
    `368 창틀 교체 ${priceOf('창틀 교체')}만 (옛 창호 전체 274만 아님)`);
  ok(priceOf('창틀 교체 2개') > priceOf('창틀 교체'), '368 창틀 개수 반영');
  ok(tradeOf('창호 교체 24평') === 'window' && priceOf('창호 교체 24평') > 500, '368 창호 전체 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['석고 천장', '도배 철거 24평', '욕실 철거 1칸', '현관 타일', '베란다 확장 24평', '창틀 교체 2개']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `368 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '369 케이스 풀 682·범위확인 290·임베딩 479 유지 (신규 0건, extra71)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `370 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 370 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `370 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `370 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `370 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `370 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round361-370 total ${n} checks passed`);
