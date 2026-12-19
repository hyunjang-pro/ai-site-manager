// 라운드116~120 회귀: 추가금·답사 금액 억천 오염 차단 · 병합 돈 판정 억천 ·
// 케이스 0건 정직 · 금지어 잔여 표현 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { analyzeMerge, caseMoneySummary } from '../src/lib/merge.js';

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

// ── 116 추가금·답사 금액 억천 ──
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 폐기물 포함입니다');
  c.surveyAmounts = { ...(c.surveyAmounts || {}), extra1: '2천만원', extra2: '40' };
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.surveyAmounts.extra1 === 2000 && restored.surveyAmounts.extra2 === 40,
    `116 답사 금액 2천만원→2000만 정규화 (got ${restored.surveyAmounts.extra1}) — 2로 오염 안 됨`);
  const change = src('../src/components/tabs/ChangeBlock.jsx');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(change.includes('예: 40 또는 2천만원') && change.includes('parseManwonInput(raw)')
    && survey.includes('parseManwonInput(raw)'),
  '116 추가금·답사 금액칸 억천 허용·blur 정규화 배선');
}

// ── 117 병합 돈 판정 억천 문자열 ──
{
  const c = { id: 'x', title: '현장', actuals: { contractMan: '1억2천' } };
  ok(caseMoneySummary(c).actualsMan === 12000, '117 실측 억천 문자열도 돈으로 셈');
  const analysis = analyzeMerge([c], [], { deletedThere: [{ id: 'x' }] });
  ok(analysis.removedByDelete.length === 0 && analysis.conflicts.some((x) => x.reasons[0].kind === 'deleted'),
    '117 실측만 있는 현장이 삭제 전파로 사라지지 않고 충돌로 올라감');
  const called = { id: 'y', title: '현장', calledPrice: '2천만원' };
  ok(caseMoneySummary(called).calledPrice === 2000, '117 부른 금액 억천 문자열도 돈으로 셈');
}

// ── 118 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '118 풀 685·범위확인 293·임베딩 482 유지 (신규 0건)');
  const extra17 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra17.json', import.meta.url), 'utf8'));
  ok(extra17.cases.length === 0 && extra17.meta.new === 0
    && /가격표/.test(extra17.meta.note) && /평균/.test(extra17.meta.note) && /미확인/.test(extra17.meta.note),
  '118 extra17 0건·제외 사유 기록 (가격표·평균·범위 미확인)');
}

// ── 119 금지어 잔여 표현 ──
{
  for (const t of ['챙기는 돈 40만원', '떼는 돈 포함', '가져가는 돈 100']) {
    ok(!copyGateForText(t).ok, `119 금지어 차단: ${t}`);
  }
  ok(copyGateForText('식사 챙겨 드립니다, 폐기물은 가져가서 처리합니다').ok,
    '119 정상 손님 글 과차단 없음');
}

// ── 120 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    c.actuals = { ...c.actuals, contractMan: '777', settledMan: '666', costMan: '555' };
    c.changeLogs = [{ id: 'cl1', item: '문틀 교체', reason: '부식', amount: 40, days: 0, agreed: true, type: 'increase' }];
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `120 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `120 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `120 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `120 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round116-120 total ${n} checks passed`);
