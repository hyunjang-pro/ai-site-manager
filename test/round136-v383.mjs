// 라운드136~140 회귀: 지표 정답률 오염 · 보여주기 문서 일관성(지원금·특약·음수 줄) ·
// 답사 사진 실패 정직화 · 상태 전이(정산 복귀) · 단가 적용 범위/예비비 동기화 ·
// 공고 지역 복원 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, applyRatesToCases } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { identifyAccuracy, stageTransitionPatch, collectionAfterBalanceUncheck, isCompletedCase } from '../src/lib/actuals.js';
import { usableThumbs, photoAttachToast } from '../src/lib/image.js';
import { BIDS, bidRegionLabel, bidToCase } from '../src/lib/bids.js';
import { DEFAULT_RATES, cloneRates } from '../src/lib/rates.js';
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

// ── 136 지표 오염: 식별 정답률은 완료 현장만 ──
{
  const base = mk('안동 24평 상가 전체 철거 폐기물 포함');
  const answered = { ...base, survey: { ...base.survey, wasteIncluded: true }, actuals: { ...base.actuals, identify: { waste: 'yes' } } };
  const inProgress = { ...answered, id: 'p1', stage: 'working', collection: 'mid_paid' };
  const done = { ...answered, id: 'd1', stage: 'closed', collection: 'settled' };
  const onlyProgress = identifyAccuracy([inProgress]);
  ok(onlyProgress.axes.waste.n === 0 && onlyProgress.axes.waste.rate === null,
    '136 진행 중 현장의 맞음 기록은 정답률 표본에 안 들어감');
  const mixed = identifyAccuracy([inProgress, done]);
  ok(mixed.axes.waste.n === 1 && mixed.axes.waste.correct === 1 && mixed.completedCases === 1,
    '136 완료 현장만 정답률에 집계');
}

// ── 137 보여주기 문서 일관성 ──
{
  const c = mk('안동 20평 카페 원상복구 폐업 폐기물 포함 1층');
  c.survey = { ...c.survey, subsidyBasis: 'gross' };
  const calc = computeEstimate(c);
  const doc = buildQuote(c, calc, null, null);
  const model = buildShowModel(c, calc, null, null);
  ok(JSON.stringify(model.subsidyLines) === JSON.stringify(doc.subsidyLines || []),
    '137 보여주기 지원금 줄이 견적서와 동일');
  ok(JSON.stringify(model.clauses) === JSON.stringify(doc.clauses || []) && model.clauses.length > 0,
    '137 보여주기 특약이 견적서와 동일');
  ok(model.total === doc.total && model.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal),
    '137 보여주기 합계·줄합이 문서와 일치');
  ok(showModelLeaks(model).length === 0, '137 지원금·특약 추가 후에도 내부 금지어 누출 0');
  const show = src('../src/components/CustomerShowMode.jsx');
  ok(/subsidyLines/.test(show) && /clauses/.test(show) && /l\.amount !== 0/.test(show) && /-.*won\(-l\.amount\)/.test(show),
    '137 화면이 지원금·특약·음수 줄을 실제로 표시');
}

// ── 138 답사 사진 실패 정직화 ──
{
  const thumbs = [{ name: 'a.jpg', dataUrl: 'data:image/jpeg;base64,xx' }, { name: 'b.heic', dataUrl: '' }, null, { name: 'c.jpg' }];
  ok(usableThumbs(thumbs).length === 1, '138 못 읽은 사진은 붙인 것으로 세지 않음');
  ok(/읽지 못했습니다/.test(photoAttachToast(0, 2)), '138 전부 실패하면 붙였다고 말하지 않음');
  ok(/1장을 붙였습니다 \(1장은 읽지 못해 뺐어요\)/.test(photoAttachToast(1, 1)), '138 일부 실패 건수까지 안내');
  for (const f of ['SurveyTab', 'ChangeBlock', 'EstimateTab', 'InfoTab']) {
    ok(/usableThumbs\(await/.test(src(`../src/components/tabs/${f}.jsx`)), `138 ${f} 사진 실패 필터 배선`);
  }
  ok(/사진이 6장 가득 찼습니다/.test(src('../src/components/tabs/SurveyTab.jsx')),
    '138 사진 가득 찬 뒤 되돌리기가 다른 사진을 밀어내지 않음');
}

// ── 139 상태 전이 경계 ──
{
  const closed = { stage: 'closed', collection: 'settled' };
  const reopened = { ...closed, ...stageTransitionPatch(closed, 'working') };
  ok(reopened.stage === 'working' && reopened.collection === 'balance_wait' && !isCompletedCase(reopened),
    '139 정산 완료를 진행으로 되돌리면 수금·완료 판정도 함께 복귀');
  ok(stageTransitionPatch({ stage: 'working', collection: 'mid_paid' }, 'closed').collection === 'settled',
    '139 완료로 바꾸면 정산 완료로 함께 전이');
  ok(Object.keys(stageTransitionPatch(closed, 'closed')).length === 0, '139 같은 상태 재선택은 무변경');
  ok(collectionAfterBalanceUncheck({ stage: 'working', collection: 'settled' }) === 'balance_wait'
    && collectionAfterBalanceUncheck({ stage: 'closed', collection: 'settled' }) === 'settled',
  '139 잔금 체크 해제 시 정산 완료 해제(완료 현장은 유지)');
  ok(/stageTransitionPatch\(activeCase, s\.id\)/.test(src('../src/components/Workspace.jsx'))
    && /collectionAfterBalanceUncheck\(c\)/.test(src('../src/components/tabs/BuildTab.jsx')),
  '139 상태 시트·잔금 체크 배선');
}

// ── 140 단가 적용 범위·예비비 동기화 + 공고 지역 ──
{
  const rates = cloneRates(DEFAULT_RATES);
  rates.buffer = 8; rates.labor.demolition = 25;
  const cases = [
    { id: 'a', stage: 'working', collection: 'mid_paid', bufferRate: 6, unitPriceSnapshot: cloneRates(DEFAULT_RATES) },
    { id: 'b', stage: 'working', collection: 'settled', bufferRate: 6, unitPriceSnapshot: cloneRates(DEFAULT_RATES) },
    { id: 'c', stage: 'closed', collection: 'settled', bufferRate: 6, unitPriceSnapshot: cloneRates(DEFAULT_RATES) },
  ];
  const { cases: next, applied } = applyRatesToCases(cases, rates);
  ok(applied === 1 && next[0].bufferRate === 8 && next[0].unitPriceSnapshot.labor.demolition === 25,
    '140 새 단가 적용 시 예비비까지 동기화');
  ok(next[1] === cases[1] && next[2] === cases[2],
    '140 정산 완료(수금 settled 포함) 현장은 단가 적용 제외 — 금액 불변');

  const gumi = BIDS.find((b) => b.region === '경상북도구');
  ok(!!gumi && bidRegionLabel(gumi) === '구미시', '140 잘린 지역 경상북도구 → 구미시 복원');
  const generic = BIDS.find((b) => b.region === '경북' && /경상북도포항교육/.test(`${b.org} ${b.site}`));
  ok(!generic || bidRegionLabel(generic) === '포항시', '140 뭉뚱그린 경북 → 발주처에서 포항시 복원');
  ok(BIDS.every((b) => !bidRegionLabel(b).startsWith('경상북도')), '140 모든 공고 지역 표시가 정상 지명');
  ok(gumi && bidToCase(gumi).region === '구미' && /지역: 구미시/.test(bidToCase(gumi).rawInput),
    '140 장부로 가져온 공고 지역도 구미로 정합');
  ok(/bidRegionLabel\(bid\)/.test(src('../src/components/BidsScreen.jsx')), '140 공고 화면 지역 표시 배선');

  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '140 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra21 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra21.json', import.meta.url), 'utf8'));
  ok(extra21.cases.length === 0 && extra21.meta.new === 0
    && /템플릿/.test(extra21.meta.note) && /구간표/.test(extra21.meta.note),
  '140 extra21 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 140 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.subsidyApplicant = { ...c.subsidyApplicant, bizNo: '123-45-67890' };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
    `140 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555|123-45/.test(txt) && copyGateForText(txt).ok,
    `140 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `140 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `140 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round136-140 total ${n} checks passed`);
