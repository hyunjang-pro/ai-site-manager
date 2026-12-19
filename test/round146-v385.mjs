// 라운드146~150 회귀: 저장 용량 사전 안내·사진 비움 재알림 · AI 실패 사유 안내 ·
// 발주 완료 지문 · 현장 복제 초기화 · 공휴일 작업일 경고 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase, prunePhotosForStorage } from '../src/lib/storage.js';
import { storageUsage } from '../src/lib/storageSync.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { buildDayPlans, holidayWorkDays, weekendWorkDays } from '../src/lib/dayPlan.js';
import { holidayName } from '../src/lib/date.js';
import { orderFingerprint, makeOrderCheck, orderCheckState } from '../src/lib/orders.js';
import { aiFailureHint } from '../src/lib/gemini.js';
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

// ── 146 저장 용량 사전 안내 · 사진 비움 재알림 ──
{
  const big = { cases: [{ id: 'a', photos: [{ dataUrl: 'x'.repeat(900) }] }] };
  ok(storageUsage(big, 1000).nearLimit === true && storageUsage({ cases: [] }, 1000).nearLimit === false,
    '146 용량 80% 초과 사전 감지');
  const state = { cases: [
    { id: 'old', stage: 'closed', updatedAt: '2026-01-01', photos: [{ dataUrl: 'x'.repeat(500) }] },
    { id: 'new', stage: 'prelim', updatedAt: '2026-12-01', photos: [{ dataUrl: 'y'.repeat(500) }] },
  ] };
  const pruned = prunePhotosForStorage(state, 600);
  ok(pruned.stripped === 1 && pruned.strippedKeys.join() === '0:old:0',
    '146 비워진 사진 키 반환 (새 비움 재알림용)');
  ok(prunePhotosForStorage(state, 5000).strippedKeys.length === 0, '146 예산 안이면 비움 없음');
  const app = src('../src/App.jsx');
  ok(/usage\.nearLimit/.test(app) && /저장 공간이 거의 찼어요/.test(app) && /strippedKeysRef/.test(app),
    '146 앱 사전 배너·재알림 배선');
}

// ── 147 AI 실패 사유 안내 ──
{
  ok(/한도/.test(aiFailureHint('gemini_http_429', 429)), '147 429는 한도 안내 (기다리면 됨)');
  ok(/키/.test(aiFailureHint('gemini_http_400', 400)), '147 400은 키 확인 안내 (고쳐야 함)');
  ok(/다시 눌러/.test(aiFailureHint('timeout', 0)), '147 timeout은 재시도 안내');
  ok(/한 번 더/.test(aiFailureHint('no_json', 0)), '147 빈 답은 재시도 안내');
  ok(aiFailureHint('no_key', 0) === '', '147 키 없음은 조용히 (로컬 분류)');
  const info = src('../src/components/tabs/InfoTab.jsx');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  const modal = src('../src/components/NewCaseModal.jsx');
  ok(/ai\.hint/.test(info) && /ai\.hint/.test(survey) && /ai\.hint/.test(modal),
    '147 세 화면 모두 실패 사유 표시 배선');
}

// ── 148 발주 완료 지문 ──
{
  const g1 = { id: 'ai-order-0', vendor: '벽지 도매상', items: [{ name: '실크벽지', spec: '롤', qty: '5롤' }] };
  const g2 = { id: 'ai-order-0', vendor: '골재상', items: [{ name: '쇄석', spec: '', qty: '2㎥' }] };
  const check = makeOrderCheck(g1, '2026-12-18');
  ok(orderCheckState(check, g1) === 'done' && check.at === '2026-12-18', '148 같은 내용이면 완료+날짜');
  ok(orderCheckState(check, g2) === 'stale', '148 AI 재분석으로 업체 바뀌면 다시 확인 (id 충돌 차단)');
  const gQty = { ...g1, items: [{ name: '실크벽지', spec: '롤', qty: '8롤' }] };
  ok(orderCheckState(check, gQty) === 'stale', '148 수량 바뀌면 다시 확인');
  ok(orderCheckState(true, g2) === 'done', '148 옛 boolean 완료는 존중');
  ok(orderCheckState(undefined, g1) === 'todo' && orderCheckState(false, g1) === 'todo', '148 미완료는 발주 전');
  ok(orderFingerprint(g1) !== orderFingerprint(gQty), '148 지문이 수량 차이를 구분');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/orderCheckState/.test(build) && /내용 바뀜/.test(build) && /makeOrderCheck/.test(build),
    '148 시공 탭 발주 지문 배선');
}

// ── 149 현장 복제 초기화 ──
{
  const c = mk('안동 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  Object.assign(c, {
    clientName: '김 사장님', clientPhone: '010-0000-0000', location: '안동 어딘가',
    photos: [{ dataUrl: 'x' }], startDate: '2026-12-20', orderChecks: { a: true },
    customClientPrice: '500', calledPrice: '480', stage: 'working', collection: 'settled',
    paidAmount: 300, paymentsLog: [{ date: '2026-12-01', amount: 300 }],
    changeLogs: [{ id: 1 }], quoteVersions: [{ id: 2 }], extraLines: [{ id: 3, agreed: true }],
    survey: { a: 'yes' }, aiAnalysis: { summary: 'x' },
  });
  c.actuals = { ...c.actuals, contractMan: '500', settledMan: '500' };
  c.bathroom = { ...c.bathroom, methodAnswered: true, includeAnswered: true };
  const copy = duplicateCase(c);
  ok(copy.id !== c.id && /복제/.test(copy.title) && copy.trade === c.trade
    && String(copy.sizeValue) === String(c.sizeValue), '149 복제: 새 id·제목 표시·공종·규모 유지');
  ok(!copy.clientName && !copy.clientPhone && !copy.location && copy.photos.length === 0
    && !copy.startDate && Object.keys(copy.orderChecks).length === 0, '149 고객·사진·날짜·발주 초기화');
  ok(!copy.customClientPrice && !copy.calledPrice && copy.stage === 'prelim'
    && copy.collection === 'deposit_wait' && copy.paymentsLog.length === 0
    && copy.quoteVersions.length === 0 && copy.changeLogs.length === 0
    && !copy.actuals.contractMan, '149 돈 기록·합의가·실측 초기화 (지표 오염 차단)');
  ok(Object.keys(copy.survey).length === 0 && copy.bathroom.methodAnswered === false
    && copy.aiAnalysis === null, '149 식별 답 초기화 (답사 없이 최종 차단 유지)');
  ok(duplicateCase(null) === null, '149 빈 입력은 null');
  const calc = computeEstimate(copy);
  ok(calc.clientPrice > 0
    && docGate({ ...copy, finalQuote: true }, calc, 'quote', quoteText(buildQuote(copy, calc, null, null), calc)).ok === false,
  '149 복제본 가견적 완주+식별 전 최종 차단');
  const home = src('../src/components/HomeScreen.jsx');
  ok(/onDuplicate/.test(home) && /이 현장 복제/.test(home), '149 홈 복제 버튼 배선');
}

// ── 150 공휴일 작업일 경고 · 케이스 0건 ──
{
  ok(holidayName('2027-02-07') === '설날' && holidayName('2027-02-09') === '대체공휴일(설날)'
    && holidayName('2026-09-25') === '추석' && holidayName('2026-12-18') === '',
  '150 공휴일 표 (설·추석·대체공휴일, 평일은 빈 값)');
  const plans = buildDayPlans({
    c: { trade: 'demolition' }, calc: { trade: 'demolition', workDays: 4 },
    workDays: 4, startDate: '2027-02-05', crew: [{ role: '철거공', count: 2 }], trade: 'demolition',
  });
  const hol = holidayWorkDays(plans);
  ok(hol.length === 3 && hol[0].holiday === '설날 연휴' && hol[1].holiday === '설날',
    '150 설 연휴 작업일 3일 감지');
  const bath = buildDayPlans({
    c: { trade: 'bathroom' }, calc: { trade: 'bathroom', workDays: 5, cureDays: 2 },
    workDays: 5, startDate: '2026-09-23', crew: [{ role: '타일공', count: 1 }], trade: 'bathroom',
  });
  ok(holidayWorkDays(bath).every((p) => !p.wait), '150 대기일은 공휴일 경고에서 제외');
  ok(weekendWorkDays(plans).length >= 1, '150 주말 경고와 병행');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/holidayWorkDays\(dayPlans\)/.test(build) && /공휴일 작업일/.test(build), '150 시공 탭 공휴일 경고 배선');
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '150 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra23 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra23.json', import.meta.url), 'utf8'));
  ok(extra23.cases.length === 0 && extra23.meta.new === 0
    && /템플릿/.test(extra23.meta.note) && /구간표/.test(extra23.meta.note),
  '150 extra23 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 150 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
    `150 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `150 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `150 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `150 ${name} 하한 아래 최종 차단`);
    const copy = duplicateCase(c);
    ok(computeEstimate(copy).clientPrice > 0 && !copy.actuals.contractMan,
      `150 ${name} 복제본 금액 산출·실측 비움`);
  }
}

console.log(`round146-150 total ${n} checks passed`);
