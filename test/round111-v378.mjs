// 라운드111~115 회귀: 실측·부른 금액 억천 입력 오염 차단 · 케이스 0건 정직 ·
// 지표 발송비율 거짓말 제거 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { parseCalledPriceDraft } from '../src/lib/useCalledPrice.js';
import { buildMetricsReport } from '../src/lib/metricsReport.js';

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

// ── 111 실측 금액칸 억천 입력 ──
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 폐기물 포함입니다');
  c.actuals = { ...c.actuals, contractMan: '1억2천', settledMan: '1억1500만', sentMan: '320', costMan: '2천만원' };
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.actuals.contractMan === '12000' && restored.actuals.settledMan === '11500'
    && restored.actuals.sentMan === '320' && restored.actuals.costMan === '2000',
  `111 실측 억천 표기 만원 정규화 (계약 ${restored.actuals.contractMan} 정산 ${restored.actuals.settledMan}) — 12로 오염 안 됨`);
  const broken = sanitizeStoredCase({ ...c, actuals: { ...c.actuals, contractMan: '억천' } });
  ok(broken.actuals.contractMan === '', '111 읽을 수 없는 실측 금액은 비움(집계 오염 차단)');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(build.includes('예: 320 또는 1억2천') && build.includes('parseManwonInput(raw)'),
    '111 실측 칸 안내·blur 정규화 배선');
}

// ── 112 부른 금액 억천 입력 ──
{
  ok(parseCalledPriceDraft('1억2천').amount === 12000
    && parseCalledPriceDraft('320').amount === 320
    && parseCalledPriceDraft('12만5천').amount === 13
    && parseCalledPriceDraft('').amount === null
    && parseCalledPriceDraft('abc').amount === null,
  '112 부른 금액 1억2천→12000만 (12만 아님), 빈칸·글자는 저장값 안 건드림');
  const hook = src('../src/lib/useCalledPrice.js');
  ok(hook.includes('parseCalledPriceDraft(draft)') && hook.includes('억·천 표기를 만원 숫자로'),
    '112 칸을 떠날 때 만원 숫자로 바꿔 표시 배선');
}

// ── 113 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '113 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra16 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra16.json', import.meta.url), 'utf8'));
  ok(extra16.cases.length === 0 && extra16.meta.new === 0
    && /평균/.test(extra16.meta.note) && /금액대/.test(extra16.meta.note),
  '113 extra16 0건·제외 사유 기록 (평균 구간·금액대만)');
}

// ── 114 지표 정직화: 발송 비율 100% 거짓말 제거 ──
{
  const report = buildMetricsReport({ cases: [
    { stage: 'closed', actuals: { contractMan: '300' }, quoteVersions: [{ sent: true, finalPrice: 320, finalQuote: true }] },
    { stage: 'closed', actuals: {}, quoteVersions: [] },
    { stage: 'survey', actuals: { contractMan: '999' }, quoteVersions: [{ sent: true, finalPrice: 999 }] },
  ] });
  ok(report.includes('완료 현장 2건 중 실측 표본 1건 확보') && !report.includes('발송 비율'),
    '114 완료 중 표본 확보 건수로 보고 (늘 100%인 발송 비율 제거, 진행 중 제외)');
}

// ── 115 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  for (const t of ['마지노선 300', '원1가', '본전 280']) {
    ok(!copyGateForText(t).ok, `115 금지어 우회 차단 유지: ${t}`);
  }
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    c.actuals = { ...c.actuals, contractMan: '1억2천', settledMan: '666', costMan: '555' };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `115 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/12000|666|555/.test(txt) && copyGateForText(txt).ok,
    `115 ${name} 줄합·보여주기·실측 포함 문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.actuals.contractMan === '12000', `115 ${name} 저장·복구 금액·실측 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `115 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round111-115 total ${n} checks passed`);
