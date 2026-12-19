// 전수 23차 회귀 (프로브 100개): 내부말 도매·납품·업체금액·네고선 동의어,
// 우회 서명 미바인딩 칸·만료·순환 참조, 하한 자기참조(봐주세요·금액 제시·
// 현금·계산서 없이 흥정, 깨진 타입 금액), 확정 문구(범위 미확인·과거 착공·
// 깨진 발행일), 복사 경로(계약 공종 미정·지원금 체크/전용면적·규모 단위
// 누출·자재 사양·배차 층수/시간·감소 변동 문자·안내문 기간).
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, buildSubsidySheet, subsidySheetText,
  dispatchMessage, constructionNoticeText, orderMessage, changeMessage, materialSpecText,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate, sizeText } from '../src/lib/pricing.js';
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
for (const w of ['도매가 100만원', '납품가 100만원', '공급단가 20만원', '출고가 100만원',
  '공장도가 100만원', '대리점가 100만원', '외주가격 200만원', '업체금액 200만원',
  '업체가격 200만원', '협력사금액 200만원', '협력업체금액 200만원', '거래처금액 200만원',
  '구매비용 100만원', '투입단가 20만원', '내부기준 300만원', '내부가격 300만원',
  '네고선 300만원', '할인한도 30만원', '양보금액 30만원', '타협선 300만원',
  '사수금액 300만원', '한계선 300만원', '레드라인 300만원', 'redline 300만원',
  '이득금 40만원', '잉여금 40만원', '뒷장부로 처리', '다운계약으로 해요',
  '현금가 300만원', 'unit cost breakdown', 'costbasis 200만원', 'pnl 40만원',
  '原价 200만원', '仕入価格 100만원']) {
  ok(copyGateForText(`추가 작업 ${w}`).ok === false, `내부말 차단: ${w}`);
}
for (const w of ['도매시장에서 자재를 삽니다', '납품 일정 확인 부탁드립니다',
  '현금 결제 가능합니다', '할인 가능합니다', '공급가액과 총공사비를 나눠 적었습니다',
  '실비 정산으로 진행합니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// B. 우회 서명 (미바인딩 20 + 만료 1 + 순환 1 + 줄설명 1 + 최종가 1 = 24)
{
  const c = mk(); const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  for (const [label, patch] of [
    ['지역', { region: '포항' }], ['장소답', { placeAnswer: 'residential' }],
    ['보충', { supplement: '새 내용' }], ['자재등급', { materialSet: 'premium' }],
    ['층수', { lifting: { floor: 9, elevator: 'yes' } }], ['올수리', { fullInterior: true }],
    ['직접계획', { customPlan: { people: 9, days: 9, wage: 9 } }], ['인력일수', { laborDays: 9 }],
    ['욕실답', { bathroom: { mode: 'fixtureOnly' } }], ['주방답', { kitchen: { mode: 'counterOnly' } }],
    ['도배등급', { wallpaper: { baseTier: 'full' } }], ['추가공사', { extraWorks: ['새공사'] }],
    ['제외공사', { excludedWorks: ['새공사'] }], ['거리', { distanceKm: 200 }],
    ['인원', { crew: [{ role: '기공', count: 9 }] }], ['수수료율', { agencyFeeRate: 50 }],
    ['협상안', { negotiation: { proposal: '새안' } }], ['정합확인', { coherenceAck: 'x' }],
    ['사진', { photos: ['a'] }], ['칸막이', { partition: { meters: 9, rooms: 3, doors: 3 } }],
  ]) {
    ok(gateBypassValid({ ...c, ...patch }, k, 'quote') === false, `우회 무효: ${label}`);
  }
  const c2 = mk();
  c2.gateBypass = makeGateBypass(c2, k, '사유', '2020-01-01T00:00:00.000Z');
  ok(gateBypassValid(c2, k, 'quote') === false, '90일 넘은 우회 만료');
  const c3 = mk(); c3.survey = {}; c3.survey.self = c3.survey;
  let threw = false;
  try { gateBypassSignature(c3, k); } catch { threw = true; }
  ok(!threw, '순환 참조 서명 계산이 죽지 않음');
  ok(gateBypassSignature(mk(), { ...k, items: k.items.map((i, x) => (x ? i : { ...i, detail: '다른설명' })) })
    !== gateBypassSignature(mk(), k), '우회 서명 줄 설명 바인딩');
  ok(gateBypassSignature(mk(), { ...k, finalPrice: k.finalPrice + 100 })
    !== gateBypassSignature(mk(), k), '우회 서명 최종가 바인딩');
}

// C. 하한 자기참조 (가격흥정 15 + 깨진 타입 3 = 18)
{
  const base = computeEstimate(mk());
  for (const item of ['좀 봐주세요', '조정해 주세요', '맞춰주세요', '300으로 해주세요',
    '삼백만원에 해주세요', '300만 원에 해주세요', '300만원으로 해주세요',
    '300만원까지 해주세요', '예산이 300만원입니다', '최대 300만원입니다',
    '사정 봐주세요', '현금으로 드릴게요', '부가세 빼주세요', '계산서 없이 해주세요',
    '이 이상은 어렵습니다']) {
    const c = mk();
    c.changeLogs = [{ id: 'x', item, reason: item, amount: 100, type: 'decrease', agreed: true }];
    c.calledPrice = String(base.effectiveFloorPrice - 5);
    const k = computeEstimate(c);
    ok(k.effectiveFloorPrice >= base.effectiveFloorPrice && k.belowFloor === true, `가격흥정 하한 유지: ${item}`);
  }
  const c = mk(); c.calledPrice = [300];
  ok(computeEstimate(c).calledPrice === null, '부른금액 배열 타입 거부');
  const c2 = mk(); const k0 = computeEstimate(c2);
  const key = k0.items[0].key || k0.items[0].id;
  c2.lineEdits = { [key]: { kind: 'amount', amount: '0x10' } };
  ok(computeEstimate(c2).items[0].amount !== 16, '줄편집 진법 금액 거부');
  const c3 = mk();
  c3.extraLines = [{ id: 'e', name: '작업', amount: '1e2', clientDelta: '1e2', agreed: true }];
  ok(computeEstimate(c3).items.find((i) => i.isExtraLine)?.amount !== 100, '추가작업 지수 금액 거부');
}

// D. 확정 문구·복사 게이트 (12)
{
  const c = mk(); c.finalQuote = true; c.needsCheck = true;
  const k = fullCalc(c);
  ok(!buildQuote(c, k).title.includes('최종') && buildShowModel(c, k).isPrelim === true, '범위 미확인 확정 문구 금지');
  const c2 = mk(); c2.finalQuote = true; c2.startDate = '2020-01-01';
  ok(!buildQuote(c2, fullCalc(c2)).title.includes('최종'), '과거 착공일 확정 문구 금지');
  const c3 = mk(); c3.finalQuote = true; c3.quoteIssuedAt = 'garbage';
  const doc3 = buildQuote(c3, fullCalc(c3));
  ok(!doc3.title.includes('최종') && !quoteText(doc3, fullCalc(c3)).includes('garbage'), '깨진 발행일 확정·본문 금지');
  const c4 = mk();
  Object.assign(c4, { clientName: '홍길동', contractDate: '2026-12-01', businessName: '우리집' });
  c4.trade = 'unclassified';
  const k4 = { ...computeEstimate(mk()), trade: 'unclassified', identifyComplete: true };
  ok(docGate(c4, k4, 'contract', contractText(c4, k4)).missing.some((m) => m.includes('공종이 아직')), '계약서 공종 미정 차단');
  const c5 = mk();
  Object.assign(c5, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c5.subsidyApplicant = { shopName: '가게', owner: '홍길동', bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  c5.subsidyCheck = {};
  const k5 = computeEstimate(c5);
  ok(docGate(c5, k5, 'subsidy', subsidySheetText(buildSubsidySheet(c5, k5))).missing.some((m) => m.includes('대상 확인이 0/6')), '지원금 서류 대상 체크 차단');
  const c6 = mk();
  Object.assign(c6, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c6.subsidyCheck = { ...ALL_CHECKS };
  c6.subsidyApplicant = { shopName: '가게', owner: '홍길동', bizNo: '1234567891', closeDate: '2026-12-01', address: '안동' };
  const k6 = computeEstimate(c6);
  ok(docGate(c6, k6, 'subsidy', subsidySheetText(buildSubsidySheet(c6, k6))).missing.some((m) => m.includes('전용면적(㎡)이 비어')), '지원금 전용면적 빈칸 차단');
  const c7 = mk(); c7.sizeUnit = '도매가';
  ok(!sizeText(c7).includes('도매가') && showModelLeaks(buildShowModel(c7, computeEstimate(mk()))).length === 0, '규모 단위 내부말 누출 금지');
  const c8 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  const k8 = computeEstimate(c8);
  const doc8 = buildQuote(c8, k8, { combo: ['합지 (도매가 100만원)'], detailRows: [{ label: '도매가 100만원' }], days: 2 });
  ok(!quoteText(doc8, k8).includes('도매가'), '견적서 자재·마감 내부말 정화');
  const c9 = mk(); c9.location = '안동시 테스트로 1';
  c9.lifting = { floor: 999, elevator: 'no' }; c9.startDate = '2027-01-01';
  const k9 = computeEstimate(c9);
  ok(docGate(c9, k9, 'dispatch', dispatchMessage(c9, k9)).missing.some((m) => m.includes('100층')), '배차 층수 극단값 차단');
  const c10 = mk(); c10.location = '안동시 테스트로 1';
  c10.lifting = { floor: 2, elevator: 'no' }; c10.startDate = '2027-01-01';
  c10.dispatch = { ...(c10.dispatch || {}), time: '18:00', endTime: '09:00' };
  const k10 = computeEstimate(c10);
  ok(docGate(c10, k10, 'dispatch', dispatchMessage(c10, k10)).missing.some((m) => m.includes('종료 시간이 시작')), '배차 종료<시작 차단');
  const c11 = mk();
  const log = { id: 'x', item: '배관 교체', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'decrease' };
  c11.changeLogs = [log];
  ok(docGate(c11, computeEstimate(c11), 'change', changeMessage(c11, log)).missing.some((m) => m.includes('감소')), '감소 변동 추가작업 문자 차단');
  const c12 = mk(); c12.workDays = 999; c12.startDate = '2027-01-01'; c12.location = '안동';
  const k12 = computeEstimate(c12);
  ok(docGate(c12, k12, 'notice', constructionNoticeText(c12, k12)).missing.some((m) => m.includes('365일')), '안내문 공사기간 극단값 차단');
}

// E. 새 내부말 동기화 (6)
{
  const w = '도매가 100만원';
  const c = mk(); c.clientName = w;
  const show = buildShowModel(c, computeEstimate(c));
  ok(!JSON.stringify(show).includes('도매가') && showModelLeaks(show).length === 0, '보여주기 새 내부말 정화');
  ok(!materialSpecText(mk(), computeEstimate(mk()), '광폭 표준', [w, '광폭 합지']).includes('도매가'), '자재 복사 새 내부말 제거');
  const c2 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  ok(!orderMessage(c2, computeEstimate(c2), { combo: [w, '광폭 합지'] }).includes('도매가'), '발주 선택사양 새 내부말 제거');
  const c3 = mk();
  Object.assign(c3, { clientName: w, contractDate: '2026-12-01', businessName: '우리집' });
  const k3 = computeEstimate(c3);
  ok(docGate(c3, k3, 'contract', contractText(c3, k3)).missing.some((m) => m.includes('내부 말')), '계약서 새 내부말 차단');
  const c4 = mk();
  Object.assign(c4, { clientName: '홍길동', businessName: '우리집', startDate: '2026-12-20' });
  c4.subsidyCheck = { ...ALL_CHECKS };
  c4.subsidyApplicant = { shopName: '가게', owner: w, bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  const k4 = computeEstimate(c4);
  ok(docGate(c4, k4, 'subsidy', subsidySheetText(buildSubsidySheet(c4, k4))).missing.some((m) => m.includes('내부 말')), '지원금 새 내부말 차단');
  const c5 = mk('안동 아파트 도배 장판 견적 부탁드립니다'); c5.sizeEstimated = true;
  const k5 = { ...computeEstimate(c5), materialSet: { spec: ['합지 20롤'] } };
  ok(!quoteText(buildQuote(c5, k5), k5).includes('20롤'), '견적서 규모미정 자재 수량 제거');
}

console.log(`round753-v464 ${n} checks ok`);
