// 라운드91~95 회귀: 실측 한 줄 기록·집계 정직화 · 부모님 막힘(실측 바로가기/
// 보관 전 기록/인쇄 안내) · 케이스 0건 정직 · 교차검수(금지어 우회·돈 사고·누출).
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { actualsSummary, actualsExportText, identifyAccuracy, sentPriceOf } from '../src/lib/actuals.js';
import { actualsMetricRows, buildMetricsReport } from '../src/lib/metricsReport.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];

// ── 91 실측 한 줄 기록·집계 정직화 ──
{
  // 최종 발송판 우선: 최종 뒤 가견적 수정본을 또 보내도 비교 기준은 최종판
  const c = {
    title: '완료', stage: 'closed', collection: 'settled',
    quoteVersions: [
      { sent: true, finalQuote: true, finalPrice: 443 },
      { sent: true, finalQuote: false, finalPrice: 999 },
    ],
    actuals: { contractMan: '443', settledMan: '443' },
  };
  ok(sentPriceOf(c).man === 443 && sentPriceOf(c).finalQuote === true, '91 발송 기준은 마지막 최종판');
  // 계약 자릿수 오입력 방어
  const typo = { ...c, actuals: { contractMan: '4' } };
  const ts = actualsSummary(typo);
  ok(ts.contractSuspicious && !ts.usable && ts.contractDiffPct === null, '91 계약 오입력 집계 제외');
  const typoSettled = { ...c, actuals: { contractMan: '440', settledMan: '4400' } };
  ok(actualsSummary(typoSettled).settledSuspicious && actualsSummary(typoSettled).usable,
    '91 정산 오입력만 제외, 계약은 사용 가능');
  // 진행 중 기록은 완료 표본에서 제외, 중앙값·표본수·20건 미만 경고
  const active = { title: '진행', stage: 'working', quoteVersions: [{ sent: true, finalPrice: 100 }], actuals: { contractMan: '200', settledMan: '200' } };
  const done2 = { title: '완료2', stage: 'closed', quoteVersions: [{ sent: true, finalPrice: 100 }], actuals: { contractMan: '110', settledMan: '120' } };
  const acc = identifyAccuracy([c, done2, active, typo]);
  ok(acc.completedCases === 3 && acc.completedUsableCases === 2 && acc.recordedNotCompleted === 1,
    `91 완료 표본만 집계 (완료 ${acc.completedCases}·사용 ${acc.completedUsableCases}·진행제외 ${acc.recordedNotCompleted})`);
  ok(acc.completedSettledDiff.n === 2 && acc.completedSettledDiff.medianPct === 10
    && acc.suspiciousCases === 1 && acc.sampleEnough === false,
    `91 정산 중앙값 ${acc.completedSettledDiff.medianPct}% 표본 ${acc.completedSettledDiff.n}·오입력 ${acc.suspiciousCases}·표본 부족 표시`);
  const text = actualsExportText([c, active]);
  ok(/완료 현장 사용 가능 1건/.test(text) && /진행 중 기록 1건은 집계 제외/.test(text)
    && /표본 20건 미만/.test(text) && /중앙값/.test(text), '91 내보내기 정직 표기');
  // 지표 행: 완료만, 식별 조건부는 답한 축 전부 기록·전부 맞힘만, 우회는 발송판 기록만
  const partial = {
    title: '부분', stage: 'closed', survey: { wasteIncluded: true, subsidyBasis: 'gross' },
    quoteVersions: [{ sent: true, finalPrice: 100 }], actuals: { settledMan: '110', identify: { waste: 'yes' } },
    gateBypass: { reason: '낡은 사유' },
  };
  const full = {
    title: '전부', stage: 'closed', survey: { wasteIncluded: true },
    quoteVersions: [{ sent: true, finalPrice: 100, gateBypass: { reason: '급함' } }],
    actuals: { settledMan: '90', identify: { waste: 'yes', subsidy: 'yes' } },
  };
  const rows = actualsMetricRows([partial, full, active]);
  ok(rows.length === 2 && rows[0].identifyComplete === false && rows[1].identifyComplete === true,
    '91 식별 조건부 오염 차단 (부분 기록 제외, 안 답한 축 기록 무시)');
  ok(rows[0].bypass === false && rows[1].bypass === true, '91 우회는 보낸 견적판 기록 기준');
  ok(/전부 기록·전부 맞힌 완료 현장만/.test(buildMetricsReport({ cases: [full], funnelRows: [] })),
    '91 지표 보고 조건부 정의 명시');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(build.includes('그대로 계약했어요') && build.includes('기록됐어요')
    && build.includes('amountSuspicious'), '91 한 번 눌러 기록·기록 확인·오입력 경고 배선');
}

// ── 92 부모님 막힘 ──
{
  const home = src('../src/components/HomeScreen.jsx');
  ok(/onOpen\?\.\(needsActualsCase\.id, 5\)/.test(home) && /완료 현장 기록/.test(home)
    && /표본 20건 미만이라 아직 정확도 판단 근거는 아닙니다/.test(home),
    '92 홈 실측 버튼이 시공 탭 실측 카드로 바로 감·집계 정직 표기');
  const app = src('../src/App.jsx');
  ok(/openCase = useCallback\(\(id, tab = 1\)/.test(app), '92 탭 지정 열기 배선');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(build.includes('id="actuals-card"') && /보관하기 전에 위쪽 실측 기록/.test(build)
    && /!Number\(c\.actuals\?\.contractMan\) && !Number\(c\.actuals\?\.settledMan\)/.test(build),
    '92 보관 전 실측 한 줄 유도 (금액만, 식별 강제 막다른 길 없음)');
  const doc = src('../src/components/tabs/DocTab.jsx');
  ok(/인쇄 창이 열립니다\. 안 열리면 위 복사 버튼/.test(doc), '92 인쇄 무반응 시 복사 폴백 안내');
  const ws = src('../src/components/Workspace.jsx');
  ok(/flex min-w-\[9\.5rem\] flex-1 items-center gap-1\.5 text-sm font-medium/.test(ws), '92 현장 요약 글자 확대 (라운드214 최소너비)');
}

// ── 93 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '93 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra12 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra12.json', import.meta.url), 'utf8'));
  ok(extra12.cases.length === 0 && extra12.meta.new === 0 && /중복/.test(extra12.meta.note) && /템플릿/.test(extra12.meta.note),
    '93 extra12 0건·제외 사유 기록');
}

// ── 94~95 교차검수·실사용 판정 (시뮬레이션) ──
{
  for (const t of ['원-가 100만원', '원.가', 'margin 40만원', '예비금 10만원', '청구25만/일']) {
    ok(!copyGateForText(t).ok, `94 금지어 우회 차단: ${t}`);
  }
  ok(copyGateForText('바닥 철거와 폐기물 처리 300만원, 최저가 보장').ok, '94 정상 손님 글 과차단 없음');
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const r = classifyRequest(text);
    const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
    c.calibrationVersion = 3;
    c.actuals = { ...c.actuals, contractMan: '777', settledMan: '666', costMan: '555' };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `95 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
      `95 ${name} 줄합·보여주기·실측 포함 문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `95 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
      `95 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round91-95 total ${n} checks passed`);
