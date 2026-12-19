// 전수 24차 회귀 (프로브 100개): 내부말 납품·도매 금액/사내·회사 단가/
// 공고 내부가 동의어와 정상 말 오탐(안전선반·손해보험·로스앤젤레스·
// 신호등 앞·양중기·본전시장), 우회 서명 미바인딩 칸(OCR·입금·단가
// 스냅샷·계산 요약·줄 수량)·사유/시각 조작·깊은 중첩·getter 오염,
// 하한 자기참조(양보/타협·실비로·예산 부족·다른 업체 비교·계약 제시
// 흥정, 변동 금액 진법/깨진 타입), 확정 문구(NaN 지급비율·Infinity
// 금액·깨진 경고/줄 목록·음수 기간·미래 발행일), 복사 경로(방수/타일
// 안내 일당·계약 식별 미완 undefined·지원금 대상 아님·발주 선택사양
// 수량·안내문 직접공종 내부말), 새 내부말 동기화.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, buildSubsidySheet, subsidySheetText,
  dispatchMessage, constructionNoticeText, orderMessage, materialSpecText, finalQuoteReady,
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
  return c;
};
const fullCalc = (c) => ({ ...computeEstimate(c), identifyComplete: true, belowFloor: false, sizeUnknown: false });
const ALL_CHECKS = { days: true, rent: true, usage: true, company: true, closed: true, once: true };

// A. 내부말 (34 차단 + 6 정상 통과 = 40)
for (const w of ['납품금액 200만원', '도매금액 200만원', '도매단가 20만원', '출고단가 20만원',
  '대리점금액 200만원', '수입가 100만원', '수입단가 20만원', '구매액 100만원',
  '출하가 100만원', '본사가격 100만원', '총판가 100만원', '내부할인 30만원',
  '사내단가 20만원', '사내기준 300만원', '회사단가 20만원', '회사비용 100만원',
  '최소가격 300만원', '위험가격 300만원', '한계금액 300만원', '남을돈 40만원',
  '떨어지는돈 40만원', '소개금액 30만원', '수수금액 30만원', '중개료 30만원',
  '비자금 100만원', '이중장부로 처리', '예정가격 1000만원', '기초금액 1000만원',
  '투찰금액 900만원', 'wholesale 100만원', 'commission 30만원',
  '进货价 100만원', '下請価格 200만원', '원xyz가 100만원']) {
  ok(copyGateForText(`추가 작업 ${w}`).ok === false, `내부말 차단: ${w}`);
}
for (const w of ['안전선반 설치 포함입니다', '손해보험 가입 업체입니다',
  '로스앤젤레스 자재입니다', '신호등 앞에서 만나요', '양중기 사용합니다',
  '본전시장 앞 현장입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// B. 우회 서명 (미바인딩 18 + 줄수량 1 + 깊은중첩 1 + null구분 1 + getter 1
//    + 사유조작 1 + 시각조작 1 = 24)
{
  const c = mk(); const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  for (const [label, patch] of [
    ['OCR원문', { ocrRaw: '숨고 요청서' }], ['폐기물차량', { wasteVehicle: '집게차' }],
    ['입금액', { paidAmount: 100 }], ['입금기록', { paymentsLog: [{ date: '2026-12-01', amount: 100 }] }],
    ['단가스냅샷', { unitPriceSnapshot: { buffer: 99 } }], ['보관여부', { archived: true }],
    ['증거사진', { evidence: { floor: true } }], ['공정게이트', { gates: { deposit: true } }],
  ]) {
    ok(gateBypassValid({ ...c, ...patch }, k, 'quote') === false, `우회 무효: ${label}`);
  }
  for (const [label, patch] of [
    ['손님요약', { clientSummary: '다른 범위' }], ['대상요약', { targetSummary: '다른 범위' }],
    ['자재사양', { materialSet: { spec: ['합지'] } }], ['차량대수', { wasteTrucks: 9 }],
    ['공고여부', { isBid: true }], ['줄경고', { lineEditSevereWarnings: ['0원으로 고쳤습니다'] }],
    ['시세밴드', { marketBand: { max: 1 } }], ['입금합계', { paid: 100 }],
    ['공사일수', { workDays: 99 }], ['원가합계', { totalDirectCost: 1 }],
  ]) {
    ok(gateBypassValid(c, { ...k, ...patch }, 'quote') === false, `우회 무효 계산: ${label}`);
  }
  ok(gateBypassValid(c, { ...k, items: k.items.map((i, x) => (x ? i : { ...i, qty: 99, unit: '대', unitPrice: 1, reason: '다른사유' })) }, 'quote') === false,
    '우회 서명 줄 수량·단가·사유 바인딩');
  const deep = (v) => { let o = v; for (let i = 0; i < 15; i += 1) o = { a: o }; return o; };
  ok(gateBypassSignature({ ...c, survey: deep(1) }, k) !== gateBypassSignature({ ...c, survey: deep(2) }, k),
    '우회 서명 깊은 중첩 안쪽 변경 바인딩');
  ok(gateBypassSignature({ ...c, survey: { a: null } }, k) !== gateBypassSignature({ ...c, survey: { a: undefined } }, k),
    '우회 서명 null·undefined 구분');
  const evil = {};
  Object.defineProperty(evil, 'x', { enumerable: true, get() { throw new Error('boom'); } });
  let threw = false;
  try { gateBypassSignature({ ...c, survey: evil }, k); } catch { threw = true; }
  ok(!threw, 'getter 오염 서명 계산이 죽지 않음');
  ok(gateBypassValid({ ...c, gateBypass: { ...c.gateBypass, reason: '다른 사유' } }, k, 'quote') === false,
    '우회 사유 조작 무효');
  ok(gateBypassValid({ ...c, gateBypass: { ...c.gateBypass, at: new Date(Date.now() - 3600e3).toISOString() } }, k, 'quote') === false,
    '우회 시각 조작 무효');
}

// C. 하한 자기참조 (가격흥정 14 + 깨진 타입 4 = 18)
{
  const base = computeEstimate(mk());
  for (const item of ['덜 받으세요', '양보해 주세요', '타협해 주세요', '손해 보고 해주세요',
    '밑지고 해주세요', '본전만 받으세요', '마진 없이 해주세요', '실비로 해주세요',
    '최저로 해주세요', '가능한 선에서 해주세요', '예산이 부족해요',
    '다른 업체는 300이라는데요', '300이면 바로 계약할게요', '부가세 포함으로 해주세요']) {
    const c = mk();
    c.changeLogs = [{ id: 'x', item, reason: item, amount: 100, type: 'decrease', agreed: true }];
    c.calledPrice = String(base.effectiveFloorPrice - 5);
    const k = computeEstimate(c);
    ok(k.effectiveFloorPrice >= base.effectiveFloorPrice && k.belowFloor === true, `가격흥정 하한 유지: ${item}`);
  }
  const c = mk();
  c.changeLogs = [{ id: 'x', item: '가벽 철거', reason: '범위', amount: '1e2', type: 'decrease', agreed: true }];
  ok(computeEstimate(c).adjustmentTotal === 0, '변동 금액 지수 표기 거부');
  const c2 = mk();
  c2.changeLogs = [{ id: 'x', item: '가벽 철거', reason: '범위', amount: [100], type: 'decrease', agreed: true }];
  ok(computeEstimate(c2).adjustmentTotal === 0, '변동 금액 배열 타입 거부');
  const c3 = mk();
  c3.changeLogs = [{ id: 'x', item: '가벽 철거', reason: '범위', amount: 10, costAmount: '1e2', type: 'decrease', agreed: true }];
  c3.calledPrice = String(base.effectiveFloorPrice - 5);
  const k3 = computeEstimate(c3);
  ok(k3.effectiveFloorPrice >= base.effectiveFloorPrice && k3.belowFloor === true, '변동 원가 지수 표기 하한 유지');
  const c4 = mk();
  c4.changeLogs = [{ id: 'x', item: '가벽 철거', reason: '범위', amount: 10, days: '1e2', type: 'decrease', agreed: true }];
  ok(computeEstimate(c4).workDays < 10, '변동 일수 지수 표기 거부');
}

// D. 확정 문구·복사 게이트 (12)
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(finalQuoteReady(c, { ...k, planSum: NaN }).ready === false, '확정 문구 금지: 지급비율 NaN');
  ok(finalQuoteReady(c, { ...k, finalPrice: Infinity }).ready === false, '확정 문구 금지: 최종가 Infinity');
  ok(finalQuoteReady(c, { ...k, lineEditSevereWarnings: [], lineEditWarnings: '0원으로 고쳤습니다' }).ready === false,
    '확정 문구 금지: 깨진 경고 목록');
  let itemsThrew = false;
  try { finalQuoteReady(c, { ...k, items: {} }); } catch { itemsThrew = true; }
  ok(!itemsThrew, '확정 판정 깨진 줄 목록에서 죽지 않음');
  const c2 = mk(); c2.finalQuote = true; c2.workDays = -5;
  ok(finalQuoteReady(c2, fullCalc(c2)).ready === false, '확정 문구 금지: 음수 공사기간');
  const c3 = mk(); c3.finalQuote = true; c3.quoteIssuedAt = '2099-01-01';
  ok(finalQuoteReady(c3, fullCalc(c3)).ready === false, '확정 문구 금지: 미래 발행일');
  const c4 = mk(); c4.location = '안동시 테스트로 1';
  ok(docGate(c4, computeEstimate(c4), 'water', '일당 20만원 식비 별도').missing.some((m) => m.includes('내부 말')),
    '방수 안내 일당·식비 차단');
  ok(docGate(c4, computeEstimate(c4), 'walk', '일당 20만원').missing.some((m) => m.includes('내부 말')),
    '타일 안내 일당 차단');
  const c5 = mk();
  Object.assign(c5, { clientName: '홍길동', contractDate: '2026-12-01', businessName: '우리집' });
  const k5 = computeEstimate(c5); delete k5.identifyComplete;
  ok(docGate(c5, k5, 'contract', contractText(c5, k5)).missing.some((m) => m.includes('식별이 끝나지 않아')),
    '계약서 식별 미완(undefined) 차단');
  const c6 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  Object.assign(c6, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c6.subsidyCheck = { ...ALL_CHECKS };
  c6.subsidyApplicant = { shopName: '가게', owner: '홍길동', bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  const k6 = { ...computeEstimate(c6), identifyComplete: true };
  ok(docGate(c6, k6, 'subsidy', subsidySheetText(buildSubsidySheet(c6, k6))).missing.some((m) => m.includes('지원금 대상')),
    '지원금 서류 대상 아님 차단');
  const c7 = mk('안동 아파트 도배 장판 견적 부탁드립니다'); c7.sizeEstimated = true;
  ok(!orderMessage(c7, computeEstimate(c7), { combo: ['합지 20롤', '장판 24평'] }).includes('20롤'),
    '발주 선택사양 규모미정 수량 제거');
  const c8 = mk(); c8.trade = 'combined'; c8.subScopes = ['x:원가작업'];
  c8.startDate = '2027-01-01'; c8.location = '안동';
  ok(!constructionNoticeText(c8, { ...computeEstimate(mk()), trade: 'combined' }).includes('원가'),
    '안내문 직접공종 내부말 제거');
}

// E. 새 내부말 동기화 (6)
{
  const w = '납품금액 200만원';
  const c = mk(); c.clientName = w;
  const show = buildShowModel(c, computeEstimate(c));
  ok(!JSON.stringify(show).includes('납품금액') && showModelLeaks(show).length === 0, '보여주기 새 내부말 정화');
  ok(!materialSpecText(mk(), computeEstimate(mk()), '광폭 표준', [w, '광폭 합지']).includes('납품금액'),
    '자재 복사 새 내부말 제거');
  const c2 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  ok(!orderMessage(c2, computeEstimate(c2), { combo: [w, '광폭 합지'] }).includes('납품금액'),
    '발주 선택사양 새 내부말 제거');
  const c3 = mk();
  Object.assign(c3, { clientName: w, contractDate: '2026-12-01', businessName: '우리집' });
  const k3 = computeEstimate(c3);
  ok(docGate(c3, k3, 'contract', contractText(c3, k3)).missing.some((m) => m.includes('내부 말')),
    '계약서 새 내부말 차단');
  const c4 = mk();
  Object.assign(c4, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c4.subsidyCheck = { ...ALL_CHECKS };
  c4.subsidyApplicant = { shopName: '가게', owner: w, bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  const k4 = computeEstimate(c4);
  ok(docGate(c4, k4, 'subsidy', subsidySheetText(buildSubsidySheet(c4, k4))).missing.some((m) => m.includes('내부 말')),
    '지원금 새 내부말 차단');
  const c5 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  const k5 = computeEstimate(c5);
  const doc5 = buildQuote(c5, k5, { combo: [`합지 (${w})`], detailRows: [{ label: w }], days: 2 });
  ok(!quoteText(doc5, k5).includes('납품금액'), '견적서 자재·마감 새 내부말 정화');
}

console.log(`round763-v467 ${n} checks ok`);
