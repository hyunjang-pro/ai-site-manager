// 라운드291~300 회귀: 조건줄 본문 삼킴 · 84타입 규모 · mm 길이 · 예산 범위 ·
// 한글 숫자 금액 · 지원금 내역서 날짜 · 상호 복사 차단 · 부정절단 캐시 성능 ·
// 케이스 0건 2회 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { parseBudget } from '../src/lib/budget.js';
import { parseManwonInput } from '../src/lib/payments.js';
import { buildQuote, quoteText, docGate, buildSubsidySheet } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { stripNegatedScope } from '../src/lib/engine/text.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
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

// ── 291 조건줄 본문 삼킴 ──
{
  ok(classifyRequest('엘리베이터 없는 5층 상가 철거').trade === 'demolition', '291 엘리베이터 없는 상가 철거 분류');
  ok(classifyRequest('승강기 없는 5층 도배').trade === 'wallpaper', '291 승강기 없는 도배 분류');
  ok(classifyRequest('엘베 없음 철거').trade === 'demolition', '291 엘베 없음 철거 분류');
  ok(classifyRequest('서비스 범위 계단 있음 폐기물 수거 차량 진입 가능').trade === 'unclassified', '291 조건 칸은 여전히 조건');
  ok(classifyRequest('폐기물 처리 여부 네').trade === 'unclassified', '291 여부 답 칸 유지');
}

// ── 292 84타입·제곱 규모 ──
{
  const r = classifyRequest('84타입 아파트 전체 도배 장판');
  ok(r.trade === 'wallpaper' && r.patch.sizeValue === '34' && r.patch.sizeUnit === '평', '292 84타입 34평형 환산');
  ok(classifyRequest('59타입 도배').patch.sizeValue === '24', '292 59타입');
  ok(classifyRequest('84A타입 도배 장판').patch.sizeValue === '34', '292 84A타입');
  ok(classifyRequest('84제곱 도배').patch.sizeValue === '84', '292 84제곱');
  ok(classifyRequest('폐기물 1타입 처리').trade === 'waste', '292 1타입은 면적 아님');
}

// ── 293 mm·센치 길이 ──
{
  const r = classifyRequest('싱크대 3200mm 교체');
  ok(r.trade === 'kitchen' && r.patch.sizeValue === '3.2' && r.patch.sizeUnit === 'm', '293 3200mm→3.2m');
  ok(classifyRequest('주방 2400mm 교체').patch.sizeValue === '2.4', '293 2400mm→2.4m');
  ok(classifyRequest('싱크대 320센치 교체').patch.sizeValue === '3.2', '293 320센치→3.2m');
  ok(classifyRequest('타일 600mm 시공 10㎡').patch.sizeValue === '10', '293 타일 600mm 규격 유지');
}

// ── 294 예산 범위 상한 ──
{
  ok(parseBudget('예산 500~1000만원') === 1000, '294 예산 범위 상한');
  ok(parseBudget('예산 500만원~1000만원') === 1000, '294 예산 범위 양쪽 단위');
  ok(parseBudget('500만원에서 1000만원 사이') === 1000, '294 사이 표기');
  ok(parseBudget('예산 1억~1억5천만원') === 15000, '294 억 범위');
  ok(parseBudget('공사비 500~1000만원 들었어요') === 0, '294 무관 범위 제외 유지');
  ok(parseBudget('예산 3000만원') === 3000, '294 단일 예산 유지');
}

// ── 295/300 케이스 0건 ──
{
  ok(POOL_META && JSON.stringify(POOL_META).includes('682'), '295/300 풀 682 유지');
}

// ── 296 한글 숫자 금액 ──
{
  ok(parseManwonInput('삼천만원').amount === 3000, '296 삼천만원');
  ok(parseManwonInput('오백만원').amount === 500 && parseManwonInput('일억').amount === 10000, '296 오백만원·일억');
  ok(parseManwonInput('십만원').amount === 10 && parseManwonInput('백만원').amount === 100, '296 십만원·백만원');
  ok(parseManwonInput('이천오백만원').amount === 2500 && parseManwonInput('이십오만원').amount === 25, '296 이천오백·이십오만원');
  ok(parseBudget('예산 삼천만원') === 3000 && parseBudget('희망가 이천오백만원') === 2500, '296 한글 숫자 예산');
  ok(parseManwonInput('일요일').ok === false, '296 일요일은 금액 아님');
}

// ── 297 지원금 내역서 없는 날짜 ──
{
  const c = mk(DEMO);
  c.startDate = '2026-02-30';
  ok(buildSubsidySheet(c, computeEstimate(c)).period === '날짜 확인 필요', '297 없는 날짜 제출 서류 차단');
  c.startDate = '2026-12-20';
  ok(buildSubsidySheet(c, computeEstimate(c)).period.startsWith('2026-12-20'), '297 정상 날짜 유지');
}

// ── 298 상호·지명 복사 차단 막다른 길 ──
{
  ok(copyGateForText('원가상사 견적서입니다').ok, '298 원가상사 상호 허용');
  ok(copyGateForText('하한동 123 공사 안내').ok && copyGateForText('마진인테리어 견적').ok, '298 지명·상호 허용');
  ok(!copyGateForText('원가 100만원').ok && !copyGateForText('마진 40만원').ok, '298 내부 금액은 여전히 차단');
  ok(!copyGateForText('원가상한 100만원').ok, '298 상한 표기 우회 차단 유지');
}

// ── 299 부정절단 캐시 성능·정합 ──
{
  const a = stripNegatedScope('장판은 안 해요 도배만 해주세요 24평');
  const b = stripNegatedScope('장판은 안 해요 도배만 해주세요 24평');
  ok(a.text === b.text && JSON.stringify(a.negated) === JSON.stringify(b.negated), '299 캐시 결과 동일');
  b.negated.push('오염');
  ok(!stripNegatedScope('장판은 안 해요 도배만 해주세요 24평').negated.includes('오염'), '299 캐시 오염 차단');
  const c = mk(DEMO);
  const price = computeEstimate(c).clientPrice;
  const t0 = Date.now();
  for (let i = 0; i < 50; i += 1) computeEstimate(c);
  const ms = Date.now() - t0;
  ok(computeEstimate(c).clientPrice === price && ms < 3000, `299 견적 50회 ${ms}ms·금액 동일`);
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `300 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 300 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `300 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `300 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `300 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `300 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round291-300 total ${n} checks passed`);
