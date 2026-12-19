// 전수 22차 회귀 (프로브 100개): 내부말 동의어·자모/영문 끼우기,
// 우회 서명 충돌·미바인딩 필드, 하한 자기참조(가격 흥정 동의어·costAmount
// 위장·지급비율 타입·진법 금액), 확정 문구(최종 제목·특약·보여주기·지원금
// 안내·확정 문자), 복사 경로(자재 수량·발주/배차 날짜·모르는 종류·추가작업
// 극단값·지원금 severe·계약 정합).
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, buildSubsidySheet, subsidySheetText,
  subsidyNotice, subsidyAgencyNotice, materialSpecText, orderMessage, dispatchMessage,
  changeMessage, clientQuoteMessage, estimateSms,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid, gateBypassSignature } from '../src/lib/gateBypass.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = (txt = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다') => {
  const r = classifyRequest(txt);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3; c.stage = 'survey';
  // 라운드803: 확정 판정이 식별 게이트(폐기물·지원금 답)까지 보게 되어
  // 정상 확정 케이스는 답이 채워진 상태로 만든다.
  c.survey = { ...c.survey, subsidyBasis: 'none', wasteIncluded: true };
  return c;
};
const fullCalc = (c) => ({ ...computeEstimate(c), identifyComplete: true, identifyMissing: [], belowFloor: false, sizeUnknown: false });
const ALL_CHECKS = { days: true, rent: true, usage: true, company: true, closed: true, once: true };

// A. 내부말 (28 차단 + 6 정상 통과 = 34)
for (const w of ['투입금액 200만원', '실행금액 200만원', '외주비 200만원', '업체단가 20만원',
  '구매가 100만원', '매입금액 200만원', '최저단가 20만원', '바닥단가 20만원',
  '안전가격 350만원', '최소한도 300만원', '양보선 300만원', '협상선 300만원',
  '남을금액 40만원', '챙길금액 40만원', '벌어야 할 돈 40만원', '사장몫 40만원',
  '회사몫 40만원', '흑자 40만원', '판관비 30만원', '제경비 30만원',
  '간접재료비 50만원', 'buffer 30만원', 'floorprice 300만원', 'ebitda 40만원',
  'cogs 200만원', '成本 200만원', 'ㅇㅝㄴㄱㅏ 100만원', '원x가 100만원']) {
  ok(copyGateForText(`추가 작업 ${w}`).ok === false, `내부말 차단: ${w}`);
}
for (const w of ['바닥 공사 포함입니다', '최저가로 맞춰 드립니다', '안전 가이드대로 시공합니다',
  '외주가 필요합니다', '구매가 필요합니다', '공급가액과 총공사비를 나눠 적었습니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// B. 우회 서명 (미바인딩 18 + 충돌 4 + 정확 금액 1 + 시각 2 + 종류 1 = 26)
{
  const c = mk(); const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '사유', new Date().toISOString(), 'quote');
  for (const [label, patch] of [
    ['손님명', { clientName: '다른손님' }], ['장소', { location: '다른곳' }],
    ['제목', { title: '다른제목' }], ['포함범위', { includedScopes: ['bathroom'] }],
    ['추가작업', { extraLines: [{ id: 'e', name: '새작업', amount: 10, clientDelta: 0, agreed: true }] }],
    ['변동', { changeLogs: [{ id: 'x', item: '새변동', amount: 10, type: 'increase', agreed: true }] }],
    ['줄편집', { lineEdits: { foo: { kind: 'amount', amount: 0 } } }],
    ['설문', { survey: { ...(c.survey || {}), wasteExcluded: true } }],
    ['철거범위', { demolition: { ...(c.demolition || {}), breaking: 'structural' } }],
    ['석면', { asbestos: { suspected: true } }], ['착공일', { startDate: '2027-01-01' }],
    ['공사기간', { workDays: 30 }], ['계약일', { contractDate: '2027-01-01' }],
    ['발행일', { quoteIssuedAt: '2020-01-01' }], ['세금계산서', { taxInvoice: true }],
    ['마진율', { marginRate: 5 }], ['지원금체크', { subsidyCheck: { ...ALL_CHECKS } }],
    ['공고', { bid: { title: '공고', bidPrice: 10000000 } }],
  ]) {
    ok(gateBypassValid({ ...c, ...patch }, k, 'quote') === false, `우회 무효: ${label}`);
  }
  const a = mk(); a.subScopes = ['a+b'];
  const b = mk(); b.subScopes = ['a', 'b'];
  ok(gateBypassSignature(a, k) !== gateBypassSignature(b, k), '서명 충돌 방지: subScopes');
  const a2 = mk(); a2.sizeValue = '2'; a2.sizeUnit = '4평';
  const b2 = mk(); b2.sizeValue = '24'; b2.sizeUnit = '평';
  ok(gateBypassSignature(a2, k) !== gateBypassSignature(b2, k), '서명 충돌 방지: 규모');
  ok(gateBypassSignature(mk(), { ...k, identifyMissing: ['a,b'] })
    !== gateBypassSignature(mk(), { ...k, identifyMissing: ['a', 'b'] }), '서명 충돌 방지: 식별목록');
  const a4 = mk(); a4.paymentPlan = { deposit: '1/2', mid: '3', balance: '4' };
  const b4 = mk(); b4.paymentPlan = { deposit: '1', mid: '2/3', balance: '4' };
  ok(gateBypassSignature(a4, k) !== gateBypassSignature(b4, k), '서명 충돌 방지: 지급계획');
  const cc = mk();
  cc.gateBypass = makeGateBypass(cc, { ...k, clientPrice: 300.1 }, '사유');
  ok(gateBypassValid(cc, { ...k, clientPrice: 300.4 }, 'quote') === false, '우회 금액 반올림 재사용 금지');
  const cf = mk();
  cf.gateBypass = makeGateBypass(cf, k, '사유', '2099-01-01T00:00:00.000Z');
  ok(gateBypassValid(cf, k, 'quote') === false, '미래 시각 우회 무효');
  cf.gateBypass = { reason: '사유', at: 'garbage', signature: gateBypassSignature(cf, k) };
  ok(gateBypassValid(cf, k, 'quote') === false, '깨진 시각 우회 무효');
  ok(gateBypassValid(c, k, 'estimate') === true && gateBypassValid(c, k, ' QUOTE ') === true, '우회 종류 표기 정규화');
}

// C. 하한 자기참조 (가격흥정 10 + costAmount 위장 1 + 지급타입 2 + 진법 2 + 음수추가 1 + 직접가 1 = 17)
{
  const base = computeEstimate(mk());
  for (const item of ['서비스로 빼주세요', '단가 조정', '총액 조정', '싸게 해주세요',
    '손님 예산에 맞춰', '무료로 해주세요', '부담 줄여주세요', '300만원에 해주세요',
    '견적 조정', '합계 조정']) {
    const c = mk();
    c.changeLogs = [{ id: 'x', item, reason: item, amount: 100, type: 'decrease', agreed: true }];
    c.calledPrice = String(base.effectiveFloorPrice - 5);
    const k = computeEstimate(c);
    ok(k.effectiveFloorPrice >= base.effectiveFloorPrice && k.belowFloor === true, `가격흥정 하한 유지: ${item}`);
  }
  const c = mk();
  c.changeLogs = [{ id: 'x', item: '협상 할인', reason: '협상', amount: 100, costAmount: 100, type: 'decrease', agreed: true }];
  c.calledPrice = String(base.effectiveFloorPrice - 5);
  ok(computeEstimate(c).belowFloor === true, '협상 costAmount 위장 하한 유지');
  for (const plan of [{ deposit: true, mid: 50, balance: 49 }, { deposit: [30], mid: 40, balance: 30 }]) {
    const c2 = mk(); c2.paymentPlan = plan;
    ok(computeEstimate(c2).planInvalid === true, `지급비율 깨진 타입 표시: ${JSON.stringify(plan)}`);
  }
  for (const called of ['0x10', '1e2']) {
    const c3 = mk(); c3.calledPrice = called;
    const k = computeEstimate(c3);
    ok(k.calledPrice === null && k.clientPrice === k.appClientPrice, `진법·지수 부른금액 거부: ${called}`);
  }
  const c4 = mk();
  c4.extraLines = [{ id: 'e', name: '작업', amount: -500, clientDelta: -500, agreed: true }];
  c4.calledPrice = String(base.effectiveFloorPrice - 5);
  ok(computeEstimate(c4).belowFloor === true, '음수 추가작업 하한 유지');
  const c5 = mk(); c5.customClientPrice = String(base.effectiveFloorPrice - 10);
  ok(computeEstimate(c5).belowFloor === true, '직접 지정가 하한 아래 판정');
}

// D. 확정 문구 (차단 8 + 지원금 3 + 확정문자 1 + 정상확정 1 = 13)
for (const [label, mut, kmut] of [
  ['최종표시 없음', (c) => { c.finalQuote = false; }, null],
  ['규모 추정', (c) => { c.finalQuote = true; c.sizeEstimated = true; }, null],
  ['공종 미정', (c) => { c.finalQuote = true; c.trade = 'unclassified'; }, (k) => { k.trade = 'unclassified'; }],
  ['노무 제외', (c) => { c.finalQuote = true; },
    (k) => { k.items = k.items.map((i, idx) => (idx === 0 ? { ...i, excluded: true, category: '노무', axis: 'labor' } : i)); }],
  ['가격 정합 미확인', (c) => { c.finalQuote = true; c.calledPrice = '99999'; }, null],
  ['공사기간 999일', (c) => { c.finalQuote = true; c.workDays = 999; }, null],
  ['착공일 무효', (c) => { c.finalQuote = true; c.startDate = '2099-99-99'; }, null],
  ['석면 조사 전', (c) => {
    c.finalQuote = true;
    c.asbestos = { builtYear: '1990', usage: 'nonhouse', ceiling: 'tex', areaSqm: '80' };
  }, null],
]) {
  const c = mk(); mut(c);
  const k = fullCalc(c); if (kmut) kmut(k);
  const doc = buildQuote(c, k, null, null);
  const show = buildShowModel(c, k, null, null);
  ok(!doc.title.includes('최종') && !doc.clauses.some((x) => x.includes('확정 견적입니다'))
    && show.isPrelim === true && showModelLeaks(show).length === 0, `확정 문구 금지: ${label}`);
}
{
  const c = mk(); c.subsidyCheck = { ...ALL_CHECKS }; c.scopeCheck = { question: '범위 확인' };
  ok(!subsidyNotice(c).includes('받으실 수 있습니다'), '지원금 범위질문 확정 안내 금지');
  const c2 = mk(); c2.subsidyCheck = { ...ALL_CHECKS }; c2.sizeValue = ''; c2.sizeUnit = '모름';
  ok(!subsidyNotice(c2).includes('받으실 수 있습니다'), '지원금 규모미정 확정 안내 금지');
  ok(subsidyAgencyNotice(c).includes('대상인지 먼저 확인'), '대행 안내 범위질문 조건부 문구');
  const c3 = mk(); c3.finalQuote = true;
  const k3 = fullCalc(c3);
  ok(clientQuoteMessage(c3, k3).includes('확정해 드린 금액') && !clientQuoteMessage(c3, k3).includes('가견적이라')
    && estimateSms(c3, k3).includes('확정해 드린 금액'), '확정 상태 안내 문자 가견적 문구 금지');
  const doc = buildQuote(c3, k3, null, null);
  const show = buildShowModel(c3, k3, null, null);
  ok(doc.title.includes('최종') && doc.clauses.some((x) => x.includes('확정 견적입니다'))
    && show.isPrelim === false, '정상 확정 제목·특약·보여주기 유지');
}

// E. 복사 경로 (자재수량 2 + 발주날짜 2 + 배차과거 1 + 모르는종류 1 + 추가극단 2 + 지원금severe 1 + 계약정합 1 = 10)
{
  const c = mk('안동 아파트 도배 장판 견적 부탁드립니다'); c.sizeEstimated = true;
  const txt = materialSpecText(c, computeEstimate(c), '광폭 표준', ['합지 20롤', '장판 24평']);
  ok(!txt.includes('20롤'), '자재 복사 규모미정 롤 수량 제거');
  ok(!txt.includes('24평'), '자재 복사 규모미정 평수 제거');
  const c2 = mk(); c2.startDate = '2099-99-99';
  const k2 = computeEstimate(c2);
  ok(docGate(c2, k2, 'order', orderMessage(c2, k2)).missing.some((m) => m.includes('납기')), '발주 납기 무효 날짜 차단');
  ok(!orderMessage(c2, k2).includes('2099-99-99'), '발주 본문 무효 날짜 정화');
  const c3 = mk(); c3.startDate = '2020-01-01'; c3.location = '안동시 테스트로 1';
  c3.lifting = { floor: 2, elevator: 'no' };
  const k3 = computeEstimate(c3);
  ok(docGate(c3, k3, 'dispatch', dispatchMessage(c3, k3)).missing.some((m) => m.includes('지난 날짜')), '배차 과거 날짜 차단');
  const c4 = mk(); const k4 = computeEstimate(c4);
  ok(docGate(c4, k4, 'unknownKind', '안녕하세요').ok === false, '모르는 문서 종류 fail-closed');
  const log = { id: 'x', item: '배관 교체', reason: '현장 상태', amount: 99999, days: 1, agreed: true, type: 'increase' };
  c4.changeLogs = [log];
  ok(docGate(c4, computeEstimate(c4), 'change', changeMessage(c4, log)).missing.some((m) => m.includes('극단적으로')), '추가작업 극단 금액 차단');
  const log2 = { ...log, amount: 30, days: 999 };
  c4.changeLogs = [log2];
  ok(docGate(c4, computeEstimate(c4), 'change', changeMessage(c4, log2)).missing.some((m) => m.includes('365일')), '추가작업 극단 기간 차단');
  const c5 = mk();
  Object.assign(c5, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c5.subsidyApplicant = { shopName: '가게', owner: '홍길동', bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  const k5 = { ...computeEstimate(c5), lineEditSevereWarnings: ["'x' 줄을 0원으로 고쳤습니다"] };
  ok(docGate(c5, k5, 'subsidy', subsidySheetText(buildSubsidySheet(c5, k5))).missing.some((m) => m.includes('0원')), '지원금 줄 0원 severe 차단');
  const c6 = mk();
  Object.assign(c6, { clientName: '홍길동', contractDate: '2026-12-01', businessName: '우리집', title: '12평 철거', rawInput: '24평 전체 철거 견적 부탁드립니다' });
  const k6 = computeEstimate(c6);
  ok(docGate(c6, k6, 'contract', contractText(c6, k6, null, null)).missing.some((m) => m.includes('입력 평수')), '계약서 제목-규모 정합 차단');
}

console.log(`round743-v461 ${n} checks ok`);
