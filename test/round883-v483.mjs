// 전수 36차 문서·게이트 축 회귀: 내부말 동의어 일반화(최소/최저 보장액·
// 할인/네고/양보 최대액·최대치·한계액·최대 할인액·업체/협력사/거래처
// 제시가·자재상 가격/금액·지급 합계액·지출 총합액·나간/지출한/지급한/쓴
// 비용·끼워/묻어 넣은 금액·소개인/중개인에게 드리는 돈·가격 조정은 안
// 된다는 하한 선언·절대 못 깎는다는 선언·최저로 해드리는 가격·가장 싸게
// 해드리는 금액·영문 concession limit/max concession/negotiation
// ceiling/reservation amount·로마자 susuryo·초성 ㅁㅈㄹ/ㅅㅇㄹ·인부당/
// 작업자당/기술자당/목수당 단가), 오탐 확인(김마진·박순익·이차익·김원가
// 이름·차익동/차익건설·손실동/손실건설 지명·상호·최소 보장/할인 최대/
// 업체 제시가 안내·끼워 넣은 자재·가격 조정 상담), 업체 연락처 라벨·괄호
// 설명·두 번호·0082/82 국제 표기와 깨진 번호 차단, 계좌 정산/후불 메모
// 오탐 해소, 감소 변동 어간(하향조정·에누리·writedown 등)과 종류/변동량
// 칸 이름 일반화(group·label·status·balance·increment 등)·칸 이름 자체가
// 빼는 변동인 칸(discountAmount 양수·isDiscount 참, refundable·꺼진
// 플래그는 통과).
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { buildQuote, quoteText, docGate, changeMessage } from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';

const makeBiz = (nine) => {
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(nine[i]) * w[i];
  sum += Math.floor((Number(nine[8]) * 5) / 10);
  return nine + String((10 - (sum % 10)) % 10);
};
const GOOD_BIZ = makeBiz('123456789');
const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const setSupplier = (patch) => {
  store['aiSiteManager.supplier'] = JSON.stringify({
    name: '우리업체', owner: '홍길동', bizNo: GOOD_BIZ,
    phone: '010-0000-0000', address: '안동시 테스트로 1', account: '', ...patch,
  });
};
setSupplier({});

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = () => {
  const r = classifyRequest('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3; c.stage = 'survey';
  c.survey = { ...c.survey, subsidyBasis: 'none', wasteIncluded: true };
  return c;
};
const fullCalc = (c) => ({
  ...computeEstimate(c), identifyComplete: true, identifyMissing: [],
  belowFloor: false, sizeUnknown: false, sizeUnconfirmed: false,
});

// A. 내부말 동의어 차단
for (const w of ['최소 보장액 300만원', '최저 보장금액 300만원',
  '최소 보장 가격 300만원', '최저 보장선 300만원',
  '할인 최대액 20만원', '네고 최대치 20만원', '양보 한계액 20만원',
  '협상 최대 금액 20만원', '최대 할인액 20만원', '최대 네고액 20만원',
  '업체 제시가 200만원', '협력사 제시가 200만원', '거래처 제시가 200만원',
  '하청 제시가 200만원', '자재상 가격 50만원', '자재상 금액 50만원',
  '지급 합계액 200만원', '지출 총합액 200만원', '지급 총액 200만원',
  '나간 비용 200만원', '지출한 금액 200만원', '지출한 비용 200만원',
  '지급한 비용 200만원', '쓴 비용 200만원',
  '끼워 넣은 금액 30만원', '끼워넣은 비용 30만원', '묻어 넣은 금액 30만원',
  '소개인에게 드리는 돈 10만원', '중개인에게 드리는 돈 10만원',
  '소개인께 드리는 금액 10만원',
  '가격 조정은 안 됩니다', '가격 조정 안 돼요', '절대 못 깎아요',
  '최저로 해드리는 가격 300만원', '가장 싸게 해드리는 금액 300만원',
  '제일 저렴하게 드리는 가격 300만원',
  'concession limit 20만원', 'max concession 20만원',
  'negotiation ceiling 20만원', 'reservation amount 300만원',
  'susuryo 10만원', 'ㅁㅈㄹ 15%', 'ㅅㅇㄹ 15%',
  '인부당 단가 25만원', '작업자당 금액 25만원', '기술자당 단가 25만원',
  '목수당 금액 25만원', '기공당 단가 25만원', '조공당 금액 20만원',
  '우리 마진 사장님 몫입니다', '마진 사장님 몫입니다',
  '김마진 사장님 몫 40만원', '원가로 200만원', '차익으로 40만원',
  '차익은 업체 몫입니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인 — 이름·지명·상호·안내 문구
for (const w of ['김마진 사장님', '박순익 대표님', '이차익 사장님',
  '김원가 사장님', '박하한 대표님', '김본전 사장님', '이적자 대표님',
  '김손해 사장님', '박이익 대표님', '김수익 사장님', '이이윤 대표님',
  '김 마진 사장님', '순익찬 대표님', '이익현 사장님',
  '차익동 101호 현장', '차익로 5길 현장', '차익마을 현장',
  '차익아파트 현장', '차익건설 현장', '손실동 101호', '손실건설 현장',
  '최소 보장 안내드립니다', '할인 최대 안내드립니다',
  '업체 제시가 안내드립니다', '끼워 넣은 자재 확인했습니다',
  '소개인 안내드립니다', '가격 조정 상담 가능합니다',
  '가장 싸게 해드리겠습니다', '인부당 안내드립니다',
  '작업자당 안내드립니다', '최대 할인 안내드립니다',
  '지출 총합 안내드립니다', '최종 가격 300만원입니다',
  '총금액 300만원입니다', '할인 가능합니다', '협상 가능합니다',
  '300만원 가벽 철거', '작업 일 당일 완료', '인건비 포함 300만원']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// C. 새 내부말·이름이 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '최소 보장액 300만원, 할인 최대액 20만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '할인 최대액 20만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('최대액') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '김마진 사장님' }, k);
  ok(mName.client.includes('김마진') && showModelLeaks(mName).length === 0,
    '보여주기 김마진 이름 오탐 없음');
  const mName2 = buildShowModel({ ...c, clientName: '이차익 사장님' }, k);
  ok(mName2.client.includes('이차익') && showModelLeaks(mName2).length === 0,
    '보여주기 이차익 이름 오탐 없음');
  const mPlace = buildShowModel({ ...c, location: '차익동 101호' }, k);
  ok(showModelLeaks(mPlace).length === 0, '보여주기 차익동 지명 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 업체 연락처 라벨·괄호 설명·두 번호·국제 표기, 계좌 메모
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['대표번호 1588-1234', '문의전화 010-1234-5678',
    '상담전화 010-1234-5678', '연락번호 010-1234-5678',
    '문의: 010-1234-5678', '상담: 010-1234-5678', 'Tel. 010-1234-5678',
    'T. 010-1234-5678', '010-1234-5678 (사무실)', '(본사) 010-1234-5678',
    '010-1234-5678 (대표)', '0082-10-1234-5678', '82 010-1234-5678',
    '+82 010-1234-5678', '010-1234-5678, 054-123-4567',
    '010-1234-5678 / 054-123-4567', '080-123-4567',
    '전화문의 010-1234-5678', '고객센터 1588-1234',
    '휴대폰번호 010-1234-5678', '010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `라벨·정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['02-12345-6789', '1588-123', '1234-5678',
    '010-1234-5678, abc', '대표번호 1588-12345', '문의 999-9999-9999',
    '010-1234-56789, 054-123-4567', '상담전화 010-123-456']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['입금은 완료 후 정산합니다',
    '잔금은 공사 후 받습니다', '결제는 후불입니다', '후불 결제 가능합니다',
    '입금처는 나중에 알려드립니다', '계좌는 계약 후 공유합니다',
    '송금은 계약 뒤에 해주세요', '정산은 완료 뒤에 합니다',
    '농협 123-4567-8901', '카카오뱅크 3333-01-1234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `계좌 메모·정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['abc', '농협 12-34', '계좌 1234567',
    '정산 123', '후불 12-34', '12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 어간·칸 이름 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '하향조정' }, { type: '하향' },
    { type: '낮춘 금액' }, { type: '낮춰준 금액' }, { type: '덜어낸 금액' },
    { type: '덜받음' }, { type: '적게받음' }, { type: '빼낸 금액' },
    { type: '상쇄' }, { type: '에누리' }, { type: '깎기' }, { type: '깎음' },
    { type: '줄여줌' }, { type: '내려줌' }, { type: '빼줌' },
    { type: '돌려줌' }, { type: '반납' }, { type: '감가' }, { type: '절하' },
    { type: 'writedown' }, { type: 'slashed' }, { type: 'cutback' },
    { type: 'rollback' }, { type: 'takeback' }, { type: 'clawback' },
    { type: 'netting' },
    { group: 'discount' }, { label: 'discount' }, { tag: 'minus' },
    { status: 'discount' }, { state: 'decrease' }, { method: 'refund' },
    { bucket: 'down' }, { marker: 'discount' },
    { balance: -30 }, { increment: -30 }, { shift: -30 }, { swing: -30 },
    { gain: -30 }, { offsetAmount: -30 }, { rebateAmount: -30 },
    { discountAmount: 30 }, { discountRate: 10 },
    { isDiscount: true }, { discounted: true }, { isDecrease: true },
    { negative: true }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { group: 'additional' }, { label: '추가' },
    { status: 'agreed' }, { balance: 30 }, { increment: 30 },
    { isDiscount: false }, { discounted: false }, { refundable: true },
    { discountable: true }, { discountAmount: 0 },
    { item: '에누리상회 가벽' }, { item: '하향마을 가벽' },
    { item: '할인매장 가벽' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round883-v483 ${n} checks ok`);
