// 라운드301~310 회귀: 창호 평수 창면적 · 곰팡이 도배 복합 확장 · 단열 방 개수 ·
// 방문 개수 · 담장/루베 규모 · 한글금액 생략 1 · 저장 정화 · 대표번호/내선 ·
// 없는 날짜 · 케이스 0건 2회(채널 확대) · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { parseBudget, quoteSignal } from '../src/lib/budget.js';
import { parseManwonInput } from '../src/lib/payments.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { telHrefFor } from '../src/lib/phone.js';
import { addDaysISO, korDateLabel } from '../src/lib/date.js';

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

// ── 301 창호 평수 = 집 면적, 창면적 추정 ──
{
  const p24 = priceOf('샷시 교체 24평');
  ok(p24 >= 600 && p24 <= 1100, `301 24평 창호 ${p24}만 (풀 실사례 800~900만 근방, 옛 3,181만 아님)`);
  const p34 = priceOf('샷시 교체 34평 아파트');
  ok(p34 >= 900 && p34 <= 1500, `301 34평 창호 ${p34}만 (풀 33평 1,100~1,200만 근방)`);
  ok(priceOf('샷시 전체 교체 84타입') <= 1300, '301 84타입 집면적 오독 없음');
  ok(priceOf('창호 20㎡ 교체') >= 600, '301 실제 창면적 ㎡는 그대로');
  const c = mk('샷시 교체 24평');
  const e = computeEstimate(c);
  ok(!quoteSignal(e, c).title.includes('시세보다 비쌈'), '301 시세 밴드와 신호 정합');
}

// ── 302 곰팡이 제거 도배 ──
{
  const r = classifyRequest('곰팡이 제거 도배 24평');
  ok(r.trade === 'wallpaper', '302 곰팡이 제거 도배는 도배 (복합 아님)');
  ok(priceOf('곰팡이 제거 도배 24평') < 300, '302 금액 413만→도배 수준');
  ok(!classifyRequest('도배 24평 곰팡이').patch.survey?.foodLiquid, '302 곰팡이는 음식물 폐기물 아님');
  ok(classifyRequest('음식점 철거 20평 음식물 폐기물').patch.survey?.foodLiquid, '302 음식물은 그대로 경고');
  ok(classifyRequest('칸막이 철거 후 도배 24평').trade === 'combined', '302 진짜 철거+도배는 복합 유지');
}

// ── 303 단열 방 개수 ──
{
  const r = classifyRequest('단열 시공 방 1개');
  ok(r.patch.sizeValue === '' && r.patch.needsCheck, '303 방 1개를 1m로 확정하지 않음');
  ok(classifyRequest('단열 시공 10m').patch.sizeValue === '10', '303 실제 m 표기는 유지');
}

// ── 304 방문·신발장 개수 ──
{
  ok(classifyRequest('방문 교체 3개').patch.sizeValue == 3, '304 방문 교체 3개 개수 읽음');
  ok(classifyRequest('신발장 교체 2개').patch.sizeValue == 2, '304 신발장 교체 2개 개수 읽음');
  ok(classifyRequest('방문 3개 교체').patch.sizeValue == 3, '304 기존 표기 유지');
}

// ── 305 담장 m·콘크리트 루베 ──
{
  const a = classifyRequest('담장 철거 10m');
  ok(a.patch.needsCheck && a.patch.parseHints.join(' ').includes('10m'), '305 담장 10m 규모 힌트 보존');
  const b = classifyRequest('콘크리트 깨기 5루베');
  ok(b.patch.needsCheck && b.patch.parseHints.join(' ').includes('5루베'), '305 5루베 규모 힌트 보존');
}

// ── 306 한글금액 생략 1 ──
{
  ok(parseManwonInput('천이백만원').amount === 1200, '306 천이백만원 1200');
  ok(parseManwonInput('천백만원').amount === 1100, '306 천백만원 1100');
  ok(parseManwonInput('억이천').amount === 12000, '306 억이천 12000');
  ok(parseManwonInput('삼천오백만원').amount === 3500, '306 기존 표기 유지');
  ok(parseBudget('예산 천이백만원') === 1200, '306 예산 문장 연동');
  ok(parseBudget('예산은 천백만원 이하') === 1100, '306 예산 상한 연동');
}

// ── 307 저장 정화 ──
{
  const base = mk(DEMO);
  ok(sanitizeStoredCase({ ...base, workDays: '-1' }).workDays === '', '307 음수 작업일 비움');
  ok(sanitizeStoredCase({ ...base, workDays: '0' }).workDays === '', '307 0 작업일 비움');
  ok(sanitizeStoredCase({ ...base, workDays: '3' }).workDays === '3', '307 정상 작업일 유지');
  ok(sanitizeStoredCase({ ...base, title: 'x'.repeat(500) }).title.length === 120, '307 거대 제목 절단');
  ok(Number(sanitizeStoredCase({ ...base, sizeValue: '999999' }).sizeValue) <= 10000, '307 규모 상한');
}

// ── 308 대표번호·내선 ──
{
  ok(telHrefFor('1588-1234') === 'tel:15881234', '308 대표번호 전화 링크');
  ok(telHrefFor('010 1234 5678 내선 3') === 'tel:01012345678', '308 내선 분리');
  ok(telHrefFor('010-1234') === '', '308 짧은 번호는 여전히 차단');
  ok(telHrefFor('12345678') === '', '308 대표번호 아닌 8자리 차단');
}

// ── 309 없는 날짜 ──
{
  ok(addDaysISO('2026-02-30', 0) === '', '309 없는 날짜는 빈 값');
  ok(addDaysISO('2026-12-31', 1) === '2027-01-01', '309 정상 날짜 유지');
  ok(korDateLabel(addDaysISO('2026-02-30', 14)) === '', '309 유효기간에 없는 날짜 없음');
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META && typeof POOL_META === 'object', '310 케이스 풀 메타 존재 (extra190·191 임베딩 후 풀 777)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `310 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 310 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `310 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `310 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `310 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `310 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round301-310 total ${n} checks passed`);
