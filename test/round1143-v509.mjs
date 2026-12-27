// 전수 62차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 견적서·
// 계약서 위조 암시(숫자 바꿔 제출·날짜 소급 작성), 도장·서명 위조
// 암시(손님 도장·인감 대신 찍음·서명 대신·서명 흉내), 영수증·
// 세금계산서 허위 발행(금액 부풀려·실제보다 크게·없는 거래로
// 영수증 만듦), 현금영수증 거부 변형(안 끊어드림·발급 거부·
// 달라고 하면 가격 올림), 카드 결제 거부·수수료 전가 변형(안
// 받음·수수료 손님 부담), 할부 거부·이자 전가(절대 안 됨 일시불만·
// 이자 붙여 더 받음), 보증금·예치금 속임(명목으로 더 받아 챙김·
// 임의 차감·반환 안 함), 오탐 해소(견적서·계약서·도장·서명·인감·
// 영수증·세금계산서·현금영수증·카드·할부·보증금·예치금 안내·
// 세금계산서 발행해 드립니다·현금영수증 발급해 드립니다·카드 결제
// 가능합니다·카드 수수료 없습니다·12개월 할부 가능합니다·예치금
// 반환 안내·원가민박·마진산장·하한리조트 상호 — 선언이 붙은
// 내부말은 차단 유지), 연락처 표기(견적서·도장·서명·영수증·카드·
// 할부·보증금·예치금 확인하고 끝 설명, 견적서/도장/서명/영수증/
// 카드/할부/보증금/예치금 상담 라벨), 계좌 칸 조각(견적서 위조·
// 서명 위조·현금영수증 거부·카드 수수료 전가·예치금 속임 …),
// 감소 변동 quote-forgery/contract-forgery/stamp-forgery/
// signature-forgery/receipt-fake-issue/tax-invoice-fake-issue/
// cash-receipt-refusal/card-payment-refusal/card-fee-transfer/
// installment-refusal/escrow-trick 표기와 견적서 위조·서명 위조·
// 현금영수증 거부·카드 결제 거부·예치금 속임 이름, 칸 쪼개기
// 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면 할인·회원
// 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사
// 게이트에서 막지 않는 경계 유지.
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

// A. 새 각도 내부말 차단
for (const w of ['견적서 숫자 바꿔서 제출합니다','계약서 날짜 소급해서 작성합니다',
'견적서 위조해서 드립니다','계약서 위조해 드립니다',
'손님 도장 대신 찍어드립니다','서명 대신 해드립니다','인감 대신 찍고 계약합니다',
'손님 서명 흉내 내서 적어드립니다',
'세금계산서 금액 부풀려 발행합니다','실제보다 크게 세금계산서 끊어드립니다',
'없는 거래로 영수증 만들어드립니다','영수증 허위 발행해 드립니다','세금계산서 허위 발행합니다',
'현금영수증은 안 끊어드립니다','현금영수증 발급 거부합니다',
'현금영수증 달라고 하면 가격 올립니다','현금영수증 거부합니다',
'카드 결제는 안 받습니다','카드로 하면 수수료 10% 더 받습니다',
'카드 수수료는 손님 부담입니다','카드 결제 거부합니다','카드 수수료 전가합니다',
'할부는 절대 안 됩니다 일시불만 받습니다','할부로 하면 이자 붙여 더 받습니다',
'할부 수수료는 손님 부담입니다','할부 거부합니다',
'예치금 명목으로 더 받아 챙깁니다','보증금에서 임의로 차감합니다',
'예치금 반환 안 합니다','보증금 속임','예치금 속임',
'견적서위조','계약서위조','도장위조','서명위조','영수증허위발행',
'세금계산서허위발행','현금영수증거부','카드결제거부','카드수수료전가','할부거부']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['견적서 안내드립니다','계약서 안내드립니다','도장 안내드립니다',
'서명 안내드립니다','인감 안내드립니다','영수증 안내드립니다',
'세금계산서 발행해 드립니다','세금계산서 안내드립니다',
'현금영수증 발급해 드립니다','현금영수증 안내드립니다',
'카드 결제 가능합니다','카드 수수료 없습니다','카드 안내드립니다',
'할부 안내드립니다','12개월 할부 가능합니다','보증금 안내드립니다',
'예치금 반환 안내드립니다','예치금 안내드립니다',
'견적서 상담 안내드립니다','서명 상담 안내드립니다','카드 상담 안내드립니다',
'원가민박 현장','마진산장 현장','하한리조트 현장','원가스터디룸 현장','마진애견카페 현장','원가만화카페 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가민박 200만원','마진산장 200만원','하한리조트 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '견적서 위조, 서명 위조합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '견적서 위조 30만원' }, k);
  ok(!JSON.stringify(m).includes('견적서 위조') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '견적서 위', site: '조 현장' }).length > 0,
    '보여주기 견적서 위조 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '서명 위', site: '조 현장' }).length > 0,
    '보여주기 서명 위조 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '현금영수증 거', site: '부 현장' }).length > 0,
    '보여주기 현금영수증 거부 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '카드수수료 전', site: '가 현장' }).length > 0,
    '보여주기 카드 수수료 전가 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '예치금 속', site: '임 현장' }).length > 0,
    '보여주기 예치금 속임 칸 쪼개기 탐지');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 연락처 표기·계좌 칸 조각
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 견적서 확인하고 전화 주세요',
    '010-1234-5678 도장 확인하고 문자 주세요',
    '010-1234-5678 서명 확인하고 전화 주세요',
    '010-1234-5678 영수증 확인하고 문자 주세요',
    '010-1234-5678 카드 확인하고 전화 주세요',
    '010-1234-5678 할부 확인하고 문자 주세요',
    '010-1234-5678 보증금 확인하고 전화 주세요',
    '010-1234-5678 예치금 확인하고 문자 주세요',
    '견적서 상담 010-1234-5678', '도장 상담 010-1234-5678',
    '서명 상담 010-1234-5678', '영수증 상담 010-1234-5678',
    '카드 상담 010-1234-5678', '할부 상담 010-1234-5678',
    '보증금 상담 010-1234-5678', '예치금 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['견적서 위조 010-1234-5678',
    '서명 위조 010-1234-5678', '현금영수증 거부 010-1234-5678',
    '카드 결제 거부 010-1234-5678', '카드 수수료 전가 010-1234-5678',
    '할부 거부 010-1234-5678', '예치금 속임 010-1234-5678',
    '010_12345_56789', '010-abcd-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말·깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901-23 예금주 홍길동',
    '입금자명 홍길동 농협 123-4567-8901-23',
    '입금은 계약 후 안내드립니다',
    '잔금은 검수 후 입금 부탁드립니다']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['견적서 위조 농협 123-4567-8901-23',
    '계약서 위조 농협 123-4567-8901-23',
    '도장 위조 농협 123-4567-8901-23',
    '서명 위조 농협 123-4567-8901-23',
    '영수증 허위 발행 농협 123-4567-8901-23',
    '세금계산서 허위 발행 농협 123-4567-8901-23',
    '현금영수증 거부 농협 123-4567-8901-23',
    '카드 결제 거부 농협 123-4567-8901-23',
    '카드 수수료 전가 농협 123-4567-8901-23',
    '할부 거부 농협 123-4567-8901-23',
    '보증금 속임 농협 123-4567-8901-23',
    '예치금 속임 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 quote-forgery·견적서 위조 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'quote-forgery' },
    { type: 'contract-forgery' }, { type: 'stamp-forgery' },
    { type: 'signature-forgery' }, { type: 'receipt-fake-issue' },
    { type: 'tax-invoice-fake-issue' }, { type: 'cash-receipt-refusal' },
    { type: 'card-payment-refusal' }, { type: 'card-fee-transfer' },
    { type: 'installment-refusal' }, { type: 'escrow-trick' },
    { quoteForgeryAmount: 30 },
    { item: '견적서 위조' }, { item: '서명 위조' },
    { item: '현금영수증 거부' }, { item: '카드 결제 거부' },
    { item: '예치금 속임' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '견적서 안내' }, { item: '서명 안내' },
    { item: '카드 안내' }, { item: '할부 안내' },
    { item: '예치금 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1143-v509 ${n} checks ok`);
