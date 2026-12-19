// 라운드281~290 회귀: 예산 억 표기 · 복제 최종 표시 · 홈 검색/정렬 ·
// 없는 날짜 · 공고 금액 · 인부 문자 시각/층수 · 입금 표기 · 정산 합계 ·
// 케이스 0건 2회 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { parseBudget, quoteSignal } from '../src/lib/budget.js';
import { caseMatchesQuery, sortHomeCases, monthlySummary, settlementReportText } from '../src/lib/homeList.js';
import { isISODate, korDateLabel, korMonthDay } from '../src/lib/date.js';
import { wonText, bidPreview } from '../src/lib/bids.js';
import { dispatchMessage, buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { parseManwonInput } from '../src/lib/payments.js';
import { yearlyTaxSummary } from '../src/lib/taxYear.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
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

// ── 281 예산 억·천만 표기 ──
{
  ok(parseBudget('예산 1억') === 10000 && parseBudget('예산 1억 5000만원 이내') === 15000, '281 예산 억 표기');
  ok(parseBudget('예산 최대 3000만원') === 3000 && parseBudget('예산: 5천만원') === 5000, '281 예산 최대·천만원 표기');
  ok(parseBudget('희망가 3000만원') === 3000 && parseBudget('예산은 3000만원 정도') === 3000, '281 희망가·예산은 표기');
  ok(parseBudget('3000만원 이하로') === 3000 && parseBudget('공사비 5000만원 들었어요') === 0, '281 이하 표기·무관 금액 제외 유지');
  const c = mk(`${DEMO} 예산 100만원`);
  const sig = quoteSignal(computeEstimate(c), c);
  ok(sig.budget === 100 && sig.level === 'red', '281 예산 초과 신호 빨강');
}

// ── 282 복제본 전 손님 조건 비움 ──
{
  const c = mk(DEMO);
  Object.assign(c, {
    finalQuote: true, gateBypass: { reason: 'r' }, expertAudit: { x: 1 },
    surveyPlan: { x: 1 }, aiSurveySignal: { level: 'green' }, coherenceAck: true,
    paymentPlan: { deposit: 0, mid: 0, balance: 100 },
  });
  const d = duplicateCase(c);
  ok(d.finalQuote === false && d.gateBypass === null && d.expertAudit === null, '282 복제 최종 표시·우회·감사 비움');
  ok(d.surveyPlan === null && d.aiSurveySignal === null && d.coherenceAck === false, '282 복제 답사 계획·AI 신호 비움');
  ok(d.paymentPlan.deposit === 30 && d.paymentPlan.balance === 30, '282 복제 입금 비율 기본값');
  ok(d.title.includes('복제') && d.trade === c.trade, '282 복제 틀 유지');
}

// ── 283 홈 검색·정렬 ──
{
  ok(caseMatchesQuery({ clientPhone: '010-1234-5678' }, '010 1234 5678'), '283 띄어 친 전화번호 검색');
  ok(!caseMatchesQuery({ clientPhone: '010-1234-5678' }, '010 9999 8888'), '283 다른 번호는 안 찾음');
  const sorted = sortHomeCases([
    { id: 'morning', createdAt: '2026-12-17', updatedAt: '2026-12-18T09:00:00.000Z' },
    { id: 'evening', createdAt: '2026-12-01', updatedAt: '2026-12-18T18:00:00.000Z' },
  ]);
  ok(sorted[0].id === 'evening', '283 같은 날 저녁 수정이 맨 위');
  ok(src('../src/App.jsx').includes('updatedAt: new Date().toISOString()'), '283 수정 시각 기록');
}

// ── 284 없는 날짜 ──
{
  ok(isISODate('2026-02-30') === false && isISODate('2026-02-28') === true, '284 2월 30일 거부');
  ok(korDateLabel('2026-02-30') === '날짜 확인 필요' && korMonthDay('2026-13-01') === '날짜 확인 필요', '284 없는 날짜 정직 표시');
  ok(korDateLabel('2026-12-20') === '12/20(일)', '284 정상 날짜 유지');
}

// ── 285/290 케이스 0건 ──
{
  ok(POOL_META && JSON.stringify(POOL_META).includes('685'), '285/290 풀 685 유지');
}

// ── 286 공고 금액 ──
{
  ok(wonText(-50000000) === '-5,000만' && wonText(-150000000) === '-1.50억', '286 음수 금액 단위 표시');
  const bad = bidPreview({ price: Infinity, costRatio: 2 });
  ok(bad.est === 0 && bad.profit === 0 && Number.isFinite(bad.margin), '286 깨진 공고 값 방어');
  ok(bidPreview({ price: 100000000, costRatio: 2 }).costRatio === 1.5, '286 원가율 상한');
  ok(src('../src/components/BidsScreen.jsx').includes("p.profit > 0 ? '+' : ''"), '286 손해에 + 안 붙임');
}

// ── 287 인부 문자 시각·층수 ──
{
  const c = mk(DEMO);
  c.startDate = '2026-12-20';
  c.dispatch = { time: '25:70', endTime: '99:99' };
  c.lifting = { floor: -3, elevator: 'no' };
  const msg = dispatchMessage(c, computeEstimate(c));
  ok(!msg.includes('25:70') && !msg.includes('99:99') && msg.includes('08:00'), '287 깨진 시각 문자에서 제거');
  ok(!msg.includes('-3층') && msg.includes('층수 확인 필요'), '287 음수 층수 정직 표시');
  const clean = sanitizeStoredCase(c);
  ok(clean.dispatch.time === '08:00' && clean.dispatch.endTime === '', '287 저장본 시각 정화');
}

// ── 288 입금 표기 ──
{
  ok(parseManwonInput('2천5백만원').amount === 2500, '288 2천5백만원');
  ok(parseManwonInput('1억2천5백만원').amount === 12500, '288 1억2천5백만원');
  ok(parseManwonInput('100만5000원').amount === 100.5, '288 100만5000원');
  ok(parseManwonInput('1억2천').amount === 12000 && parseManwonInput('50만원').amount === 50, '288 기존 표기 유지');
  ok(parseBudget('예산 2천5백만원') === 2500, '288 예산 표기 연동');
}

// ── 289 정산·세무 합계 비유한 방어 ──
{
  const s = monthlySummary([{ _calc: { finalPrice: Infinity, paid: Infinity, remaining: NaN } }]);
  ok(s.total === 0 && s.paid === 0 && s.overpaid === 0, '289 월 합계 비유한 방어');
  ok(!settlementReportText([{ _calc: { finalPrice: Infinity, paid: 10, remaining: Infinity } }]).includes('∞'), '289 정산 보고서 ∞ 없음');
  ok(yearlyTaxSummary([{ taxInvoice: true, completedDate: '2026-01-01', _calc: { finalPrice: Infinity } }], '2026').total === 0, '289 세무 합계 비유한 방어');
  ok(monthlySummary([{ _calc: { finalPrice: 500, paid: 200, remaining: 300 } }]).total === 500, '289 정상 합계 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `290 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 290 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `290 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `290 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `290 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `290 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round281-290 total ${n} checks passed`);
