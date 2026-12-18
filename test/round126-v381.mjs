// 라운드126~130 회귀: 공정·양생 달력일 단일화 · 식별 거짓완료(도장·현관·직접공종) ·
// OCR 도메인 힌트 · 공고 오늘 마감 · 터치 영역 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, constructionNotice, clientQuoteMessage, buildSubsidySheet } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { buildDayPlans } from '../src/lib/dayPlan.js';
import { calendarSchedule, periodDaysLabel } from '../src/lib/schedule.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';
import { evaluateOcr } from '../src/lib/ocr.js';
import { daysLeft, dLabel, bidStatus, bidStats } from '../src/lib/bids.js';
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

// ── 126 공정·양생·달력일 단일화 ──
{
  const c = mk('안동 욕실 1칸 전체 리모델링 철거 방수 타일 도기 교체');
  c.startDate = '2026-12-21';
  const calc = computeEstimate(c);
  const sched = calendarSchedule(c, calc);
  ok(sched.workDays === 5 && sched.cureDays === 2 && sched.calendarDays === 7,
    `126 욕실 작업5·대기2·달력7 (${JSON.stringify(sched)})`);
  const q = buildQuote(c, calc, null, null);
  ok(q.periodText.includes('12/27') && q.periodText.includes('달력 7일'),
    `126 견적서 기간이 달력일 종료일 (${q.periodText})`);
  ok(constructionNotice(c, calc).period === q.periodText,
    '126 공사안내 기간 = 견적서 기간');
  ok(/기간은 7일/.test(clientQuoteMessage(c, calc)), '126 손님 문자 기간도 달력 7일');
  const plans = buildDayPlans({ c, calc, workDays: calc.workDays, startDate: c.startDate, crew: [{ role: '타일공', count: 1 }, { role: '보조', count: 1 }], trade: calc.trade });
  const waitIdx = plans.map((p, i) => (p.wait ? i : -1)).filter((i) => i >= 0);
  const tileIdx = plans.findIndex((p) => /담수 확인·타일/.test(p.phase));
  ok(plans.length === 7 && waitIdx.length === 2 && tileIdx > waitIdx[1],
    `126 일차 브리핑 7일·담수 대기 2일 뒤 타일 (${plans.map((p) => p.phase).join('/')})`);
  ok(plans.filter((p) => p.wait).every((p) => p.crew.length === 0 && /인원 투입 없음/.test(p.crewText) && /차량 없음/.test(p.vehicle)),
    '126 대기일 인원·차량 투입 없음 (돈 연결)');
  ok(plans[6].dateLabel.includes('12/27'), '126 브리핑 마지막 날 = 견적서 종료일');

  const pc = mk('미장 바닥 평탄 작업 20평');
  pc.startDate = '2026-12-21';
  const pcalc = computeEstimate(pc);
  const pplans = buildDayPlans({ c: pc, calc: pcalc, workDays: pcalc.workDays, startDate: pc.startDate, crew: [{ role: '미장공', count: 1 }], trade: pcalc.trade });
  ok(pplans.length === 7 && pplans.filter((p) => p.wait).length === 2
    && pplans.findIndex((p) => p.wait) === 4 && /검수/.test(pplans[6].phase),
  `126 미장 양생 대기 2일 뒤 검수 (${pplans.map((p) => p.phase).join('/')})`);

  // 사용자가 공사기간을 고치면 달력일도 같이 움직인다
  const edited = calendarSchedule({ ...c, workDays: 3 }, calc);
  ok(edited.workDays === 3 && edited.calendarDays === 5, '126 공사기간 수정 시 달력일 연동');
  // 대기 없는 공종은 기존 표기 유지, 소수 작업일은 종료일 올림
  const dc = mk('안동 24평 상가 전체 철거 폐기물 포함');
  dc.startDate = '2026-12-21';
  const dcalc = computeEstimate(dc);
  ok(buildQuote(dc, dcalc, null, null).periodText.includes('12/23')
    && constructionNotice(dc, dcalc).period === buildQuote(dc, dcalc, null, null).periodText,
  `126 철거 2.5일 종료일·문서 일치 (${buildQuote(dc, dcalc, null, null).periodText})`);
  ok(periodDaysLabel({ workDays: 3, cureDays: 0, calendarDays: 3 }) === '3일', '126 대기 없으면 단순 표기');
  // 지원금 내역서 기간도 같은 기준 (예전엔 공사기간 비면 1일)
  const sheet = buildSubsidySheet(dc, dcalc);
  ok(sheet.period.includes('2026-12-23'), `126 지원금 내역서 기간 단일화 (${sheet.period})`);
  const buildTab = src('../src/components/tabs/BuildTab.jsx');
  ok(buildTab.includes('calendarSchedule(c, calc') && buildTab.includes('대기일 — 사람 보내지 마세요'),
    '126 시공 탭 일정·대기일 배선');
}

// ── 127 식별 거짓완료 잔여 ──
{
  for (const scopes of [['paint'], ['entrance'], ['paint', 'entrance'], ['x:간판']]) {
    const missing = identifyMissingAxes(
      { trade: 'combined', subScopes: scopes, sizeValue: 24, sizeUnit: '평', notes: '24평' },
      { trade: 'combined', sizeVal: 24, sizeUnit: '평' },
    );
    ok(missing.includes('현장 조건'), `127 ${scopes.join('+')}만 켜도 현장 조건 확인 전 완료 아님`);
  }
  const answered = identifyMissingAxes(
    { trade: 'combined', subScopes: ['paint'], sizeValue: 24, sizeUnit: '평', notes: '24평', survey: { siteConditionAnswered: true } },
    { trade: 'combined', sizeVal: 24, sizeUnit: '평' },
  );
  ok(answered.length === 0, '127 현장 조건 확인하면 완료 가능 (막다른 길 없음)');
  ok(src('../src/components/tabs/SurveyTab.jsx').includes("startsWith('x:')"),
    '127 답사 화면에 현장 조건 질문 배선');
}

// ── 128 OCR·공고 마감 ──
{
  ok(evaluateOcr('욕실 타일', 80).isScenePhoto === false, '128 짧은 실제 요청(욕실 타일) 버려지지 않음');
  ok(evaluateOcr('욕실 타일 방수 철거', 30).isScenePhoto === false, '128 낮은 신뢰도여도 현장 낱말 2가지 이상이면 살림');
  ok(evaluateOcr('하늘 구름 산', 30).isScenePhoto === true, '128 현장 낱말 없는 사진은 여전히 현장 사진 판정');
  const now = new Date('2026-12-18T11:00:00+09:00');
  ok(daysLeft('2026-12-18T18:00:00+09:00', now) === 0
    && dLabel('2026-12-18T18:00:00+09:00', now) === '오늘 마감'
    && bidStatus({ deadline: '2026-12-18T18:00:00+09:00' }, now) === 'open',
  '128 오늘 마감 공고가 오늘 마감으로 표시');
  ok(daysLeft('2026-12-19T10:00:00+09:00', now) === 1
    && daysLeft('2026-12-17T18:00:00+09:00', now) === -1,
  '128 내일·어제 마감 달력일 계산');
  const stats = bidStats([{ deadline: '2026-12-18T18:00:00+09:00', regionKey: 'andong' }], now);
  ok(stats.open === 1 && stats.soon === 1, '128 오늘 마감은 접수 중·임박 집계 포함');
}

// ── 129 터치 영역 + 케이스 0건 ──
{
  const files = ['../src/components/tabs/EstimateTab.jsx', '../src/components/tabs/SurveyTab.jsx',
    '../src/components/tabs/ProfitTab.jsx', '../src/components/HomeScreen.jsx',
    '../src/components/SettingsModal.jsx', '../src/components/AfterPreview.jsx'];
  ok(files.every((f) => !/min-h-(8|9|10|11)\b/.test(src(f))),
    '129 작은 터치 영역(min-h-11 이하) 잔여 0');
  ok(POOL_META.collected === 681 && POOL_META.detail === 289 && POOL_META.embedded === 478,
    '129 풀 681·범위확인 289·임베딩 478 유지 (신규 0건)');
  const extra19 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra19.json', import.meta.url), 'utf8'));
  ok(extra19.cases.length === 0 && extra19.meta.new === 0
    && /템플릿/.test(extra19.meta.note) && /평균/.test(extra19.meta.note) && /구간표/.test(extra19.meta.note),
  '129 extra19 0건·제외 사유 기록 (템플릿·평균·구간표)');
}

// ── 130 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.startDate = '2026-12-21';
    c.actuals = { ...c.actuals, contractMan: '777', settledMan: '666', costMan: '555' };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    const plans = buildDayPlans({ c, calc, workDays: calc.workDays, startDate: c.startDate, crew: [{ role: '기공', count: 1 }], trade: calc.trade });
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false
      && plans.length === calendarSchedule(c, calc).calendarDays,
    `130 ${name} 가견적 완주+식별 전 최종 차단+일정 달력일 일치 (${calc.clientPrice}만·${plans.length}일)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `130 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `130 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `130 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round126-130 total ${n} checks passed`);
