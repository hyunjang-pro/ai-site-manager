// 라운드101~105 회귀: 문서 지급 시점·유효기간 안내 · 홈 최근 손본 순/전화 검색 ·
// 케이스 0건 정직 · 지표 표본 판단 금지/퍼널 오염 제외 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { caseActivityDate, caseMatchesQuery, sortHomeCases } from '../src/lib/homeList.js';
import { funnelAggregate } from '../src/lib/metrics.js';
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

// ── 101 문서·보여주기·공유: 지급 시점·유효기간·포함/제외 ──
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const calc = computeEstimate(c);
  const doc = buildQuote(c, calc, null, null);
  const txt = quoteText(doc, calc);
  ok(/계약금 \d+%\(.+만원, 계약할 때\)/.test(doc.paymentText)
    && /중도금 \d+%\(.+만원, 공사 중간에\)/.test(doc.paymentText)
    && /잔금 \d+%\(.+만원, 공사 끝나고 확인한 뒤\)/.test(doc.paymentText),
  `101 지급 단계마다 시점 표시 (${doc.paymentText})`);
  ok(txt.includes(`이 견적은 ${doc.validUntil}까지 유효합니다. 그 날짜가 지나면 금액을 다시 확인한 뒤 진행합니다.`)
    && txt.includes('■ 공사 범위 (합계에 포함된 것)')
    && txt.includes('■ 제외 사항 (합계에 포함되지 않은 것)'),
  '101 유효기간 경과 시 재확인 안내·포함/제외 제목 명시');
  const show = buildShowModel(c, calc, null, null);
  ok(show.paymentText === doc.paymentText && show.validUntil === doc.validUntil
    && showModelLeaks(show).length === 0,
  '101 보여주기 모드도 같은 지급 시점·유효기간, 누출 0');
  const doctab = src('../src/components/tabs/DocTab.jsx');
  ok(doctab.includes('공사 범위 (합계에 포함된 것)')
    && doctab.includes('제외 사항 (합계에 포함되지 않은 것)')
    && doctab.includes('(계약할 때)') && doctab.includes('(공사 중간에)')
    && doctab.includes('disabled={!bodyGate.ok}'),
  '101 미리보기 포함/제외·지급 시점 배선, 공유·복사·인쇄 게이트 동일');
  // 계약금 0이면 '선금 없음'이 아니라 '계약금 없음'으로 중도금 시점을 밝힌다
  const noDep = { ...c, paymentPlan: { deposit: 0, mid: 50, balance: 50 } };
  const noDepCalc = computeEstimate(noDep);
  const noDepDoc = buildQuote(noDep, noDepCalc, null, null);
  ok(noDepDoc.paymentText.startsWith('계약금 없음')
    && /중도금 50%\(.+공사 중간에\)/.test(noDepDoc.paymentText)
    && !noDepDoc.paymentText.includes('완료 후 전액'),
  `101 계약금 0 문구 오해 차단 (${noDepDoc.paymentText})`);
}

// ── 102 홈·현장 목록: 최근 손본 순·전화 뒷자리·다른 보관함 안내 ──
{
  const old = { id: 'old', title: '옛 현장', createdAt: '2026-11-01', updatedAt: '2026-12-17' };
  const fresh = { id: 'fresh', title: '새 현장', createdAt: '2026-12-16', updatedAt: '2026-12-16' };
  const legacy = { id: 'legacy', title: '옛 기록', createdAt: '2026-12-10' };
  ok(sortHomeCases([fresh, legacy, old]).map((c) => c.id).join() === 'old,fresh,legacy'
    && caseActivityDate(legacy) === '2026-12-10',
  '102 어제 손본 옛 현장이 목록 맨 위 (최근 손본 순)');
  const c = { title: '카페 원복', clientName: '김사장', clientPhone: '010-1234-5678', location: '옥동', region: '안동', notes: '' };
  ok(caseMatchesQuery(c, '5678') && caseMatchesQuery(c, '0101234')
    && caseMatchesQuery(c, '안동') && caseMatchesQuery(c, '철거', '철거·원상복구')
    && !caseMatchesQuery(c, '9999') && !caseMatchesQuery(c, '포항'),
  '102 전화 뒷자리·지역·공사 종류 검색, 없는 값은 안 걸림');
  const home = src('../src/components/HomeScreen.jsx');
  ok(home.includes('sortHomeCases') && home.includes('otherViewMatches')
    && home.includes('전화 뒷자리 검색') && home.includes('최근 손본'),
  '102 홈 배선 (정렬·다른 보관함 안내·검색 안내·날짜 라벨)');
}

// ── 103 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '103 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra14 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra14.json', import.meta.url), 'utf8'));
  ok(extra14.cases.length === 0 && extra14.meta.new === 0
    && /템플릿/.test(extra14.meta.note) && /평균·구간/.test(extra14.meta.note)
    && /폐기물 포함 여부/.test(extra14.meta.note),
  '103 extra14 0건·제외 사유 기록 (템플릿·평균 구간·폐기물 미확인)');
}

// ── 104 지표 정직화: 표본 판단 금지·퍼널 오염 제외 ──
{
  const f = funnelAggregate([
    { id: 'e1', type: 'identify', caseId: 'a', axis: 'waste', value: 'unknown' },
    { id: 'e2', type: 'identify', caseId: 'a', axis: 'waste', value: 'answered' }, // 같은 현장 축 재답 — 마지막만
    { id: 'e2', type: 'identify', caseId: 'a', axis: 'waste', value: 'answered' }, // 중복 기록
    { type: 'identify', axis: 'waste', value: 'garbage' }, // 깨진 값
    { type: 'identify', axis: '한글축', value: 'answered' }, // 깨진 축
    null, '깨짐', { type: 'unknown-type' },
    { type: 'identify', axis: 'waste', value: 'unknown' }, // 옛 기록(현장 구분 없음)
    { type: 'sent', value: 'final' },
  ]);
  ok(f.byAxis.waste.total === 2 && f.byAxis.waste.answered === 1 && f.byAxis.waste.unknown === 1
    && f.dropped === 6 && f.superseded === 1 && f.sent === 1 && f.sentFinal === 1,
  `104 퍼널 오염 제외 (중복·깨진 행·옛 답) dropped=${f.dropped} superseded=${f.superseded}`);
  const report = buildMetricsReport({ cases: [], funnelRows: [
    { type: 'identify', axis: 'waste', value: 'answered' },
    { type: 'identify', axis: 'waste', value: '깨짐' },
  ] });
  ok(report.includes('표본 0건(20건 미만) — 정확도 판단 금지')
    && report.includes('축별 표본이 10건 미만이라 응답률로 질문을 없애거나 바꾸는 판단은 금지')
    && report.includes('퍼널 오염 제외: 깨진·중복 기록 1건'),
  '104 표본 부족 판단 금지·오염 제외 건수 보고 명시');
  const est = src('../src/components/tabs/EstimateTab.jsx');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok((est.match(/caseId: c\.id/g) || []).length >= 2 && survey.includes('caseId: c.id')
    && src('../src/lib/identifyStage.js').includes('Math.random()'),
  '104 퍼널 기록에 현장 id·기록 id 배선 (중복 집계 방지)');
}

// ── 105 교차검수 적대 프로브 + 실사용 판정 (시뮬레이션) ──
{
  for (const t of ['원- 가 100', '원 / 가', '마- 진 40', '하. 한', '남는- 돈', 'cost-price', 'm-a-r-g-i-n', '원\u00ad가']) {
    ok(!copyGateForText(t).ok, `105 금지어 우회 차단: ${JSON.stringify(t)}`);
  }
  ok(copyGateForText('300만원, 가벽 철거').ok
    && copyGateForText('철거/폐기물 처리 300만원, 문틀 교체 (부식 확인)').ok
    && copyGateForText('계약금 30%(90만원, 계약할 때) · 잔금 30%(90만원, 공사 끝나고 확인한 뒤)').ok,
  '105 정상 손님 글 과차단 없음');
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
      `105 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok
      && /계약할 때|공사 중간에|공사 끝나고 확인한 뒤/.test(txt),
    `105 ${name} 줄합·보여주기·실측 포함 문서 누출 0·지급 시점 표시`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `105 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `105 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round101-105 total ${n} checks passed`);
