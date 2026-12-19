// 전수 21차 회귀: docGate 없는 복사 경로(자재·지원금 안내)·확정 특약 범위질문/
// 유효기간 만료 보여주기·내부말 추가 변형·계약/지원금 게이트 잔여·하한 자기참조
// 잔여(예비비·부가세·지급비율 조작).
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, buildSubsidySheet, subsidySheetText,
  subsidyNotice, subsidyAgencyNotice, materialSpecText, estimateSms, clientQuoteMessage,
  dispatchMessage, neighborMessage, constructionNoticeText, orderMessage,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid } from '../src/lib/gateBypass.js';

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

// 1. 내부말 추가 변형 — 동의어·한자·그리스 동형문자·구두점 쪼개기
for (const w of ['방어금액 300만원', '바닥선 300만원', '최저한도 300만원', '간접비 50만원',
  '일반관리비 30만원', '공과잡비 20만원', '하청가 200만원', '하청금액 200만원', '하청단가 20만원',
  '도급금액 300만원', '외주단가 20만원', '페이백 20만원', '뒷거래 20만원',
  'contingency 30만원', 'overhead 30만원', 'costs 100만원', 'BEP는 300만원',
  '下限 300만원', '安全線 350만원', '最低線 300만원', '利潤 40만원',
  'mαrgin 40', 'prοfit 40', 'cοst 100', '원,가 100만원', '마,진 40만원',
  '떼어가는 돈 40만원', '가져갈 돈 40만원', '챙겨갈 돈 40만원']) {
  ok(copyGateForText(`추가 작업 ${w}`).ok === false, `내부말 차단: ${w}`);
}
for (const w of ['바닥 공사 포함입니다', '최저가로 맞춰 드립니다', '예비 자재를 준비합니다',
  '하청 업체와 일정 조율합니다', '외주 일정 확인 부탁드립니다', '재료비와 인건비가 포함된 금액입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// 2. 확정 특약·최종 제목·보여주기 — 범위질문/만료/하한/지급합계/severe
for (const [label, mut, calcMut] of [
  ['범위질문', (c) => { c.scopeCheck = { question: '범위 확인 질문' }; }, null],
  ['유효기간 만료', (c) => { c.quoteIssuedAt = '2020-01-01'; }, null],
  ['하한 아래', null, (k) => { k.belowFloor = true; }],
  ['지급합계 80', null, (k) => { k.planSum = 80; }],
  ['줄 0원 severe', null, (k) => { k.lineEditSevereWarnings = ["'x' 줄을 0원으로 고쳤습니다"]; }],
]) {
  const c = mk(); c.finalQuote = true; if (mut) mut(c);
  const k = fullCalc(c); if (calcMut) calcMut(k);
  const doc = buildQuote(c, k, null, null);
  ok(!doc.clauses.some((x) => x.includes('확정 견적입니다')), `확정특약 금지: ${label}`);
  ok(!doc.title.includes('최종'), `최종제목 금지: ${label}`);
  const show = buildShowModel(c, k, null, null);
  ok(show.isPrelim === true, `보여주기 가견적 표시: ${label}`);
  ok(!show.title.includes('최종'), `보여주기 최종제목 금지: ${label}`);
}
{
  const c = mk(); c.quoteIssuedAt = '2020-01-01';
  const show = buildShowModel(c, fullCalc(c), null, null);
  ok(show.prelimReasons.some((x) => x.includes('유효기간')), '만료 보여주기 사유 표시');
  const c2 = mk(); c2.finalQuote = true;
  const doc2 = buildQuote(c2, fullCalc(c2), null, null);
  ok(doc2.clauses.some((x) => x.includes('확정 견적입니다')) && doc2.title.includes('최종'), '정상 확정 특약·제목 유지');
}

// 3. 지원금 안내 — 대상 체크 0/6·규모 추정·주거는 확정 안내 금지 + 게이트 차단
{
  const c = mk(); c.subsidyCheck = {};
  ok(!subsidyNotice(c).includes('받으실 수 있습니다'), '체크 0/6 확정 안내 금지');
  ok(!subsidyNotice(c).includes('이 현장(전용면적'), '체크 0/6 현장 금액 금지');
  ok(docGate(c, computeEstimate(c), 'subsidyNotice', subsidyNotice(c)).missing.some((m) => m.includes('0/6')), 'subsidyNotice 게이트 체크 차단');
  ok(docGate(c, computeEstimate(c), 'subsidyAgency', subsidyAgencyNotice(c)).ok === false, '대행 안내 게이트 체크 차단');
  ok(subsidyAgencyNotice(c).includes('대상인지 먼저 확인'), '대행 안내 조건부 문구');
  const c2 = mk(); c2.sizeEstimated = true; c2.subsidyCheck = { ...ALL_CHECKS };
  ok(!subsidyNotice(c2).includes('이 현장(전용면적'), '규모 추정 현장 금액 금지');
  ok(docGate(c2, computeEstimate(c2), 'subsidyNotice', subsidyNotice(c2)).ok === false, 'subsidyNotice 규모 추정 차단');
  const c3 = mk('안동 24평 아파트 전체 철거 견적 부탁드립니다'); c3.subsidyCheck = { ...ALL_CHECKS };
  ok(docGate(c3, computeEstimate(c3), 'subsidyNotice', subsidyNotice(c3)).ok === false, '주거 subsidyNotice 차단');
  const c4 = mk(); c4.subsidyCheck = { ...ALL_CHECKS };
  ok(subsidyNotice(c4).includes('받으실 수 있습니다'), '체크 6/6 확정 안내 유지');
  ok(docGate(c4, computeEstimate(c4), 'subsidyNotice', subsidyNotice(c4)).ok === true, '체크 6/6 게이트 통과');
}

// 4. 자재 복사 — material 게이트 + 규모 미정 문구
{
  const c = mk('안동 아파트 도배 장판 견적 부탁드립니다'); c.sizeEstimated = true;
  const k = computeEstimate(c);
  ok(docGate(c, k, 'material').missing.some((m) => m.includes('자재 수량')), 'material 게이트 규모 미정 차단');
  const txt = materialSpecText(c, k, '광폭 표준 (도배·장판)', ['광폭 합지 화이트', '하청가 200', '2.0T 장판']);
  ok(txt.includes('수량은 아직 정하지 않았습니다'), '자재 복사 규모 미정 문구');
  ok(!txt.includes('하청가'), '자재 복사 내부말 줄 제거');
  const c2 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  ok(!materialSpecText(c2, computeEstimate(c2), '광폭 표준', ['광폭 합지']).includes('수량은 아직'), '규모 확정 자재 문구 없음');
}

// 5. 계약서 게이트 잔여 — 미래 계약일·연락처/당사자 내부말·착공 무효·기간 초과
for (const [label, patch, needle] of [
  ['미래 계약일', { contractDate: '2099-01-01' }, '미래'],
  ['연락처 내부말', { clientPhone: '하청가 200' }, '내부 말'],
  ['손님명 내부말', { clientName: '하청가 200' }, '내부 말'],
  ['상호 내부말', { businessName: '하청가상사' }, '내부 말'],
  ['착공 무효', { startDate: '2099-99-99' }, '착공 날짜'],
  ['기간 999일', { workDays: 999 }, '365일'],
]) {
  const c = mk();
  Object.assign(c, { clientName: '홍길동', contractDate: '2026-12-01', businessName: '우리집', startDate: '2026-12-20' }, patch);
  const k = computeEstimate(c);
  ok(docGate(c, k, 'contract', contractText(c, k, null, null)).missing.some((m) => m.includes(needle)), `계약 게이트: ${label}`);
}
for (const w of ['하청가 200', '원,가 100', '下限 300', '방어금액 300']) {
  const c = mk();
  Object.assign(c, { clientName: w, contractDate: '2026-12-01', businessName: '우리집', clientPhone: w });
  ok(!contractText(c, computeEstimate(c), null, null).includes(w), `계약서 본문 정화: ${w}`);
}

// 6. 지원금 서류 게이트 잔여 — 대표자 내부말·전용면적 0(숫자)
{
  const c = mk();
  Object.assign(c, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c.subsidyApplicant = { shopName: '가게', owner: '하청가 200', bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  const k = computeEstimate(c);
  ok(docGate(c, k, 'subsidy', subsidySheetText(buildSubsidySheet(c, k))).missing.some((m) => m.includes('내부 말')), '지원금 대표자 내부말 차단');
  ok(!subsidySheetText(buildSubsidySheet(c, k)).includes('하청가'), '지원금 서류 본문 정화');
  c.subsidyApplicant = { ...c.subsidyApplicant, owner: '홍길동', areaSqm: 0 };
  ok(docGate(c, k, 'subsidy', subsidySheetText(buildSubsidySheet(c, k))).missing.some((m) => m.includes('전용면적')), '지원금 전용면적 숫자 0 차단');
}

// 7. 하한 자기참조 잔여 — 예비비 조작·부가세·지급비율 위장
{
  const base = computeEstimate(mk());
  for (const [label, patch] of [
    ['예비비 0', { bufferRate: 0 }], ['예비비 문자열 0', { bufferRate: '0' }],
    ['예비비 음수', { bufferRate: -5 }], ['마진율 5', { marginRate: 5 }],
  ]) {
    const c = mk(); Object.assign(c, patch);
    c.calledPrice = String(base.effectiveFloorPrice - 5);
    const k = computeEstimate(c);
    ok(k.effectiveFloorPrice >= base.effectiveFloorPrice && k.belowFloor === true, `하한 유지: ${label}`);
  }
  const c = mk(); c.calledPrice = String(base.effectiveFloorPrice - 5);
  ok(computeEstimate(c).belowFloor === true, '부가세 별도 하한 아래');
  c.includeVat = true;
  const kv = computeEstimate(c);
  ok(kv.finalPrice > kv.effectiveFloorPrice && kv.belowFloor === true, '부가세 포함 총액으로 하한 우회 금지');
  for (const plan of [{ deposit: 60, mid: 60, balance: -20 }, { deposit: 120, mid: 0, balance: -20 }, { deposit: -20, mid: 60, balance: 60 }]) {
    const c2 = mk(); c2.paymentPlan = plan;
    const k = computeEstimate(c2);
    ok(k.planInvalid === true, `지급비율 위장 표시: ${JSON.stringify(plan)}`);
    ok(docGate(c2, k, 'quote', quoteText(buildQuote(c2, k, null, null), k)).missing.some((m) => m.includes('음수나 100%')), '지급비율 위장 게이트 차단');
    const sum = k.payments.deposit.amount + k.payments.mid.amount + k.payments.balance.amount;
    ok(Math.abs(sum - Math.round(k.finalPrice)) <= 1, '지급 금액 합계 = 최종가 유지');
  }
  const c3 = mk(); c3.paymentPlan = { deposit: 30, mid: 40, balance: 30 };
  ok(computeEstimate(c3).planInvalid === false, '정상 지급비율 planInvalid 아님');
}

// 8. 우회 서명 — 범위질문·규모 추정·예비비·단계 변경 시 무효
{
  const c = mk(); const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '사유', new Date().toISOString(), 'quote');
  ok(gateBypassValid(c, k, 'quote') === true, '우회 기본 유효');
  for (const [label, patch] of [
    ['범위질문', { scopeCheck: { question: 'q' } }], ['규모 추정', { sizeEstimated: true }],
    ['예비비', { bufferRate: 0 }], ['단계', { stage: 'prelim' }],
    ['지급비율', { paymentPlan: { deposit: 0, mid: 0, balance: 100 } }],
  ]) {
    const c2 = { ...c, ...patch };
    ok(gateBypassValid(c2, computeEstimate(c2), 'quote') === false, `우회 무효: ${label}`);
  }
}

// 9. 다른 복사 경로 필드 정화 — 문자·안내·발주·보여주기·견적서
{
  const w = '하청가 200';
  const c = mk();
  Object.assign(c, { clientName: w, location: w, businessName: w, clientPhone: w });
  c.extraLines = [{ id: 'e1', name: w, amount: 1, clientDelta: 50, agreed: true }];
  const k = computeEstimate(c);
  for (const [label, t] of [
    ['estimateSms', estimateSms(c, k)], ['clientQuote', clientQuoteMessage(c, k)],
    ['dispatch', dispatchMessage(c, k)], ['neighbor', neighborMessage(c)],
    ['notice', constructionNoticeText(c, k)], ['order', orderMessage(c, k)],
    ['quote', quoteText(buildQuote(c, k, null, null), k)],
  ]) {
    ok(!t.includes(w), `${label} 내부말 정화`);
  }
  const show = buildShowModel(c, k, null, null);
  ok(!JSON.stringify(show).includes(w) && showModelLeaks(show).length === 0, '보여주기 내부말 정화·누출 0');
}

console.log(`round733-v458 ${n} checks ok`);
