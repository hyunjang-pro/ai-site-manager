// 라운드351~360 회귀: 시스템에어컨 철거 오독 · 타일·방수 집 평수 과대 ·
// 문 개수 소실 · 타입 전체 인테리어 강등/장판 마루 교체 · 욕실 타일만/실리콘/
// 환풍기 공간명 과대 · 인력 인원/칸막이 철거 · 일상어 미분류/붙박이장 m ·
// 단열 과대/도배·마루 제목 · 케이스 0건 3회 · 교차검수+실사용 판정.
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

// ── 351 시스템·천장형 에어컨 철거 오독 ──
{
  ok(tradeOf('시스템 에어컨 24평') === 'repair' && priceOf('시스템 에어컨 24평') < 120 && checkOf('시스템 에어컨 24평'),
    `351 시스템 에어컨 설치 ${priceOf('시스템 에어컨 24평')}만 (옛 철거 243만 아님)`);
  ok(tradeOf('천장형 에어컨') === 'repair' && checkOf('천장형 에어컨'), '351 천장형 에어컨 설치 (옛 철거 178만 아님)');
  ok(tradeOf('에어컨 철거 2대') === 'demolition', '351 에어컨 철거 명시는 철거 유지');
  ok(tradeOf('시스템에어컨 설치 24평') === 'repair', '351 시스템에어컨 설치 유지');
}

// ── 352 타일·방수 집 평수 과대 ──
{
  ok(priceOf('바닥 타일 24평') < 750 && checkOf('바닥 타일 24평'),
    `352 바닥 타일 24평 ${priceOf('바닥 타일 24평')}만 (옛 1,053만 아님)`);
  ok(priceOf('옥상 방수 30평') < 480 && priceOf('옥상 우레탄 방수 30평') < 480 && checkOf('옥상 방수 30평'),
    `352 옥상 방수 30평 ${priceOf('옥상 방수 30평')}만 (옛 512만 아님)`);
  ok(priceOf('타일 시공 24평') < 750 && checkOf('타일 시공 24평'), '352 타일 시공 면적 추정+확인');
  ok(tradeOf('욕실 리모델링 1칸') === 'bathroom' && tradeOf('주방 타일') === 'tilewaterproof', '352 욕실·주방 타일 경로 유지');
}

// ── 353 문 개수 소실 ──
{
  ok(priceOf('방문 교체 3개') > priceOf('방문 교체 1개') + 30,
    `353 방문 3개 ${priceOf('방문 교체 3개')}만 > 1개 ${priceOf('방문 교체 1개')}만 (옛 둘 다 42만 아님)`);
  ok(priceOf('문짝 교체 3개') > 80 && priceOf('도어락 설치 2개') > priceOf('도어락 설치 1개'),
    '353 문짝·도어락 개수 반영');
  ok(priceOf('싱크대 문짝 교체 4개') < 80, '353 싱크대 문짝은 문류 단가 제외 유지');
}

// ── 354 타입 전체 강등 · 장판 마루 교체 ──
{
  ok(tradeOf('인테리어 84타입 전체') === 'combined' && priceOf('인테리어 84타입 전체') > 2000,
    `354 84타입 전체 인테리어 ${priceOf('인테리어 84타입 전체')}만 (옛 맞춤 711만 아님)`);
  ok(tradeOf('인테리어 24평') === 'custom' && checkOf('인테리어 24평'), '354 전체 선언 없는 인테리어는 확인 게이트 유지');
  ok(priceOf('장판 마루 교체 24평') > 250 && checkOf('장판 마루 교체 24평'),
    `354 장판 마루 교체 ${priceOf('장판 마루 교체 24평')}만 (옛 부분 보수 42만 아님)`);
  ok(priceOf('마루 부분 보수') < 80, '354 마루 부분 보수 유지');
}

// ── 356 욕실 타일만 · 실리콘 · 환풍기 ──
{
  ok(tradeOf('욕실 타일 교체 1칸') === 'tilewaterproof' && priceOf('욕실 타일 교체 1칸') < 320 && checkOf('욕실 타일 교체 1칸'),
    `356 욕실 타일만 ${priceOf('욕실 타일 교체 1칸')}만 (옛 욕실 전체 313만 아님)`);
  ok(tradeOf('실리콘 시공 욕실') === 'repair' && priceOf('실리콘 시공 욕실') < 80, '356 실리콘 단독 (옛 313만 아님)');
  ok(tradeOf('주방 환풍기') === 'electric' && priceOf('주방 환풍기') < 80, '356 주방 환풍기 단독 (옛 주방 358만 아님)');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom', '356 욕실 올수리 유지');
}

// ── 357 인력 인원 · 칸막이 철거 ──
{
  ok(tradeOf('철거 인원 3명') === 'labor' && tradeOf('도배 인원 2명') === 'labor', '357 인원 표현은 인력 지원');
  ok(tradeOf('철거 24평') === 'demolition' && tradeOf('도배 24평') === 'wallpaper', '357 현장 공사는 유지');
  ok(priceOf('칸막이 철거 24평') < 150 && checkOf('칸막이 철거 24평'),
    `357 칸막이 철거 24평 ${priceOf('칸막이 철거 24평')}만 (옛 전체 철거 243만 아님)`);
}

// ── 358 일상어 미분류 · 붙박이장 m ──
{
  ok(tradeOf('모기장 교체 2개') === 'repair' && tradeOf('TV장 제작 2m') === 'carpentry'
    && tradeOf('석고보드 시공 24평') === 'carpentry' && tradeOf('벽체 시공') === 'carpentry',
  '358 모기장·TV장·석고보드·벽체 분류 (옛 미분류 264만 아님)');
  ok(tradeOf('폴딩도어 설치') === 'carpentry' && priceOf('폴딩도어 3m') > 80,
    `358 폴딩도어 ${priceOf('폴딩도어 3m')}만 (옛 창호 274만 아님)`);
  ok(priceOf('붙박이장 3m 설치') > 100, `358 붙박이장 3m ${priceOf('붙박이장 3m 설치')}만 (옛 최소 출동비 42만 아님)`);
  ok(tradeOf('경량 벽체 공사') === 'carpentry' && priceOf('경량 벽체 공사') > 100, '358 경량 벽체 기존 모델 유지');
}

// ── 359 단열 과대 · 제목 ──
{
  ok(priceOf('단열 시공 24평') < 300 && checkOf('단열 시공 24평'),
    `359 단열 24평 ${priceOf('단열 시공 24평')}만 (옛 466만 아님)`);
  ok(priceOf('벽 단열 24평') < 300, '359 벽 단열도 같은 기준');
  ok(classifyRequest('도배 마루 24평').title.includes('도배·마루'), '359 도배·마루 제목 (옛 도배·장판 오표기 아님)');
  ok(classifyRequest('도배 장판 24평').title.includes('도배·장판'), '359 도배·장판 제목 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['시스템 에어컨 24평', '바닥 타일 24평', '방문 교체 3개', '인테리어 84타입 전체', '욕실 타일 교체 1칸', '칸막이 철거 24평']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `359 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '360 케이스 풀 682·범위확인 290·임베딩 479 유지 (신규 0건 3회)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `360 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 360 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `360 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `360 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `360 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `360 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round351-360 total ${n} checks passed`);
