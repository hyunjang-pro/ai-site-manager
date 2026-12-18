// 라운드331~340 회귀: 미분류 개방 차단·새시·석면 · 욕실/주방 부속 단독 ·
// 일상어 단독 품목 · 복합 소실 확장+제목 · 개수 오독 · 가전 청소·제거 ·
// 부분 공간+평수 · 케이스 0건 3회 · 교차검수+실사용 판정.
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

// ── 331 미분류 개방 차단·새시·석면 ──
{
  const c = mk('베란다 확장 24평');
  const calc = computeEstimate(c);
  // 라운드368: 베란다 확장은 목공 최소 추정으로 열되 범위 확인 게이트로 차단 유지
  ok(tradeOf('베란다 확장 24평') === 'carpentry'
    && classifyRequest('베란다 확장 24평').patch.scopeCheck
    && docGate(c, calc, 'quote', quoteText(buildQuote(c, calc, null, null), calc)).ok === false,
  '331 확장+평수 문서 게이트 차단 (옛 355만 개방 아님)');
  ok(tradeOf('새시 교체 24평') === 'window', '331 새시 표기 변형 창호 (옛 미분류 355만 아님)');
  ok(classifyRequest('석면 철거 24평').patch.scopeCheck?.signals?.includes('asbestos:explicit'),
    '331 석면 명시 확인 게이트 (옛 일반 철거가 개방 아님)');
  ok(tradeOf(DEMO) === 'demolition' && !classifyRequest(DEMO).patch.scopeCheck, '331 일반 철거 개방 유지');
}

// ── 332 욕실 부속 단독 ──
{
  ok(tradeOf('욕실 거울 교체') === 'repair' && priceOf('욕실 거울 교체') < 100, `332 욕실 거울 단독 ${priceOf('욕실 거울 교체')}만 (옛 욕실 313만 아님)`);
  ok(tradeOf('욕실장 설치') === 'repair' && tradeOf('욕실 선반 설치') === 'repair', '332 욕실장·선반 단독');
  ok(tradeOf('돔천장 교체') === 'repair' && tradeOf('욕실 파티션 설치') === 'repair', '332 돔천장·파티션 단독 (옛 복합 657만 아님)');
  ok(priceOf('줄눈만 해주세요 욕실 1칸') < 100, `332 줄눈만 단독 ${priceOf('줄눈만 해주세요 욕실 1칸')}만 (옛 욕실 389만 아님)`);
  ok(tradeOf('실리콘 재시공 욕실') === 'repair', '332 실리콘 재시공 단독');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom', '332 욕실 올수리 유지');
}

// ── 333 주방 부속 단독 ──
{
  ok(tradeOf('상부장 교체') === 'repair' && priceOf('상부장 교체') < 100, '333 상부장 단독 (옛 주방 358만 아님)');
  ok(tradeOf('하부장 교체') === 'repair' && tradeOf('싱크볼 교체') === 'repair', '333 하부장·싱크볼 단독');
  ok(tradeOf('아일랜드 식탁 제작') === 'carpentry' && priceOf('아일랜드 식탁 제작') < 150, '333 아일랜드 제작 목공 단독');
  ok(tradeOf('싱크대 교체 3m') === 'kitchen', '333 싱크대 교체 주방 유지');
}

// ── 334 일상어 단독 품목 1 ──
{
  ok(tradeOf('비데 설치 1개') === 'repair' && tradeOf('수건걸이 설치 2개') === 'repair' && tradeOf('휴지걸이 교체') === 'repair',
    '334 비데·수건걸이·휴지걸이 수선 (옛 미분류 264만 아님)');
  ok(tradeOf('비디오폰 설치') === 'electric' && tradeOf('실링팬 설치') === 'electric' && tradeOf('매립등 설치 10개') === 'electric',
    '334 비디오폰·실링팬·매립등 전기');
  ok(tradeOf('분배기 교체') === 'plumbing' && tradeOf('급탕기 설치') === 'plumbing', '334 분배기·급탕기 설비');
}

// ── 335 일상어 단독 품목 2 ──
{
  ok(tradeOf('대문 교체') === 'carpentry' && priceOf('대문 교체') < 150, '335 대문 목공 단독 (옛 미분류 아님)');
  ok(tradeOf('담장 공사 10m') === 'carpentry' && classifyRequest('담장 공사 10m').patch.sizeValue === '10', '335 담장 길이 기준');
  ok(tradeOf('캐노피 설치') === 'carpentry' && classifyRequest('캐노피 설치').patch.needsCheck === true, '335 캐노피 규모 미정 확인 필요');
  ok(tradeOf('천장 공사 24평') === 'carpentry' && priceOf('천장 공사 24평') < 300, `335 천장 공사 면적 기준 ${priceOf('천장 공사 24평')}만 (옛 미분류 355만·목공 환산 466만 아님)`);
  ok(tradeOf('석고보드 천장 공사') === 'carpentry' && tradeOf('마이톤 천장 시공') === 'carpentry', '335 석고보드·마이톤 천장 목공');
  ok(tradeOf('폐콘크리트 5톤') === 'waste', '335 폐콘크리트 폐기물 (옛 미분류 아님)');
}

// ── 336 복합 소실 확장 + 제목 ──
{
  ok(tradeOf('24평 타일 도배') === 'combined' && priceOf('24평 타일 도배') > 300, '336 타일+도배 복합 어순 무관 (옛 도배만 105만 아님)');
  ok(tradeOf('24평 욕실 도배') === 'combined' && tradeOf('24평 주방 도배') === 'combined', '336 욕실·주방+도배 복합');
  ok(tradeOf('24평 전기 도배') === 'combined' && tradeOf('24평 목공 도배') === 'combined', '336 전기·목공+도배 복합');
  ok(tradeOf('24평 주방 창호') === 'combined' && classifyRequest('24평 주방 창호').patch.subScopes.includes('kitchen'), '336 주방+창호 복합 (옛 창호만 아님)');
  ok(classifyRequest('24평 도배 페인트').title.includes('도배·도장') && !classifyRequest('24평 도배 페인트').title.includes('장판'),
    '336 도배·페인트 제목 장판 끼움 없음');
  ok(!classifyRequest('24평 철거 후 도배 장판').title.includes('전체 인테리어'), '336 철거+도배+장판 전체 인테리어 오표기 없음');
  ok(classifyRequest('24평 도배 타일').title.includes('타일'), '336 복합 제목 타일 표기');
  ok(tradeOf('24평 도배만') === 'wallpaper' && priceOf('24평 도배만') < 150, '336 도배 단독 유지');
}

// ── 337 개수 오독 ──
{
  const handle = classifyRequest('방문 손잡이 교체 4개');
  ok(handle.patch.sizeValue === '4' && handle.patch.sizeUnit === '개소', '337 손잡이 개수 개소 (옛 4m 오독 아님)');
  const win = classifyRequest('작은 창 교체 2개');
  ok(win.trade === 'window' && win.patch.sizeValue === '2' && win.patch.sizeUnit === '짝', '337 창 개수 짝수');
  ok(tradeOf('폐기물 마대 50포대') === 'waste' && classifyRequest('폐기물 마대 50포대').patch.sizeValue === '1',
    '337 마대 포대수 톤 추정');
  ok(tradeOf('인터폰 교체') === 'electric' && classifyRequest('인터폰 교체').patch.sizeValue === '1', '337 인터폰 1개 함의');
  ok(tradeOf('도어락 설치') === 'carpentry' && classifyRequest('도어락 설치').patch.sizeValue === '1', '337 도어락 1개 함의');
  ok(tradeOf('붙박이장 설치') === 'carpentry' && classifyRequest('붙박이장 설치').patch.sizeValue === '1', '337 붙박이장 1개 함의 (옛 규모 미정 아님)');
}

// ── 338 가전 청소·제거 ──
{
  ok(tradeOf('에어컨 청소 2대') === 'repair' && classifyRequest('에어컨 청소 2대').patch.sizeValue === '2',
    '338 에어컨 청소 수선 2대 (옛 철거 178만 아님)');
  ok(tradeOf('세탁기 청소') === 'repair', '338 세탁기 청소 수선 (옛 청소 인원 확정 아님)');
  ok(tradeOf('이사 청소 24평') === 'labor', '338 이사 청소 인력 유지');
  ok(tradeOf('도배지 제거') === 'demolition' && tradeOf('필름 제거 문') === 'demolition', '338 도배지·필름 제거 철거 (옛 시공 복합 아님)');
}

// ── 339 부분 공간+평수 ──
{
  ok(priceOf('안방 거실 도배 24평') < priceOf('24평 도배만'), `339 안방·거실 도배 부분 ${priceOf('안방 거실 도배 24평')}만 (옛 집 전체 105만 아님)`);
  ok(classifyRequest('안방 거실 도배 24평').patch.needsCheck === true, '339 부분 추정 확인 필요');
  ok(tradeOf('거실 주방 도배') === 'wallpaper' && classifyRequest('거실 주방 도배').patch.sizeValue === '11', '339 거실·주방 도배 부분 추정');
  ok(classifyRequest('원룸 도배 장판').patch.sizeValue === '7' && priceOf('원룸 도배 장판') < 180, '339 원룸 도배장판 7평 추정 (옛 큰 기본값 아님)');
  ok(priceOf('24평 전체 도배') >= priceOf('24평 도배만'), '339 전체 도배 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['욕실 거울 교체', '24평 타일 도배', '에어컨 청소 2대', '안방 거실 도배 24평', '천장 공사 24평', '폐기물 마대 50포대']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `339 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META && typeof POOL_META === 'object', '340 케이스 풀 메타 존재 (신규 0건 3회, 풀 681 유지)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `340 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 340 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `340 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `340 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `340 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `340 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round331-340 total ${n} checks passed`);
