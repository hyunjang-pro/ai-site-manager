// 전수 35차 문서·게이트 축 회귀: 내부말 동의어 일반화(최소/최저 청구액·
// 받을 수 있는 최저액·양보/할인/네고 상한·도매상 단가·업체가 내놓은
// 단가·협력사 제시 단가·지출/지급 합산액·나간/빠져나간/들어간 액·
// 떨어지는 액·숨겨/감춰 넣은 금액·소개인 몫·더 이상은 안 깎인다는
// 하한 선언·최저로 드리는 가격·가장 싸게 맞춘 가격·영문 discount cap/
// cannot go below/no room to move/final and firm/minimum fee/floor
// charge·로마자 majinyul/sonikbungijeom·초성 ㅊㅈㅅ/ㅊㅅㅅ/ㅂㄷㅅ/
// ㅂㅇㅅ·사람당/인원당/공수당 단가), 오탐 확인(손익찬·순익찬·차익현·
// 본전희 이름·bottom price guarantee·최소 청구/할인 상한 안내·업체
// 제시 견적 건수·지출 합계 안내), 업체 연락처 라벨·접두별 자릿수
// (02·지역·070·0507·대표번호), 계좌 전각 숫자·이체/무통장/공유 예정
// 메모 오탐 해소, 감소 변동 띄어쓴 표기·네고·write-off 어간과 종류/
// 변동량 칸 이름 일반화(changeType·code·effect·priceDelta·net 등).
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
for (const w of ['최소 청구액 300만원', '최저 청구금액 300만원',
  '최소청구 300만원', '받을 수 있는 최저액 300만원',
  '최저로 받을 수 있는 액 300만원',
  '양보 상한액 20만원', '할인 상한액 20만원', '네고 상한 20만원',
  '깎아줄 상한 20만원', '할인 상한선 20만원',
  '깎을 수 있는 상한 20만원', '내려줄 수 있는 상한 20만원',
  '도매상 단가 50만원', '자재상이 내놓은 단가 50만원',
  '업체가 내놓은 단가 50만원', '협력사가 내놓은 단가 50만원',
  '업체에서 제시한 단가 50만원', '협력사 제시 단가 50만원',
  '거래처 제시금액 200만원',
  '지출 합산액 200만원', '지급 합산액 200만원',
  '업체 지급합산액 200만원', '지출 합계액 200만원',
  '실제 지출 합계 200만원', '총 지출 합계 200만원',
  '나간 액 200만원', '나갈 액 200만원', '빠져나간 액 200만원',
  '들어간 액 200만원', '저희한테 떨어지는 액 40만원',
  '숨겨 넣은 금액 30만원', '감춰 넣은 비용 30만원',
  '소개인 몫 10만원', '소개인에게 주는 돈 10만원',
  '더 이상은 안 깎입니다', '최저로 드리는 가격 300만원',
  '가장 싸게 맞춘 가격 300만원', '제일 낮게 맞춘 금액 300만원',
  '가장 저렴하게 맞춘 가격 300만원',
  'discount cap 20만원', 'we cannot go below 300만원',
  "can't go below 300만원", 'no room to move',
  'final and firm 300만원', 'minimum fee 300만원',
  'floor charge 300만원', 'bottom price 300만원',
  'ㅊㅈㅅ 300만원', 'ㅊㅅㅅ 300만원', 'ㅂㄷㅅ 300만원', 'ㅂㅇㅅ 300만원',
  '사람당 단가 25만원', '인원당 금액 25만원', '공수당 단가 25만원',
  'sonikbungijeom 300만원', 'majin yul 15%',
  '손익은 사장님 몫입니다', '순익은 우리 몫입니다',
  '차익은 업체 몫입니다', '본전은 건져야 합니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인 — 이름·안내 문구·경계 단어
for (const w of ['손익찬 사장님', '순익찬 대표님', '차익현 사장님',
  '본전희 고객님', '원가현 사장님', '마진수 대표님',
  'bottom price guarantee', 'rock bottom prices',
  '최소 청구 안내드립니다', '할인 상한 안내드립니다',
  '네고 상한 상담 가능합니다', '가장 싸게 해드리겠습니다',
  '업체 견적서 2부', '업체 제시 견적 2건', '거래처 제시 일정 안내드립니다',
  '인건비 포함 300만원', '아파트 관리비 총액 30만원',
  '나갈 액은 상담 후 안내드립니다', '지출 합계 안내드립니다',
  '숨겨둔 비용 없습니다', '소개인 안내드립니다',
  '사람당 안내드립니다', '인원당 안내드립니다', '공수 기간 안내드립니다',
  '최종 가격 300만원입니다', '총금액 300만원입니다',
  '할인 가능합니다', '협상 가능합니다', '최저 가격 보장합니다',
  'best price 300만원', '300만원 가벽 철거', '작업 일 당일 완료',
  '본전시장 현장', '로스앤젤레스 현장', '안전선반 설치',
  'minimum fee 안내드립니다', 'discount cap 안내']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// C. 새 내부말·이름이 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '최소 청구액 300만원, discount cap 20만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '할인 상한액 20만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('상한') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '손익찬 사장님' }, k);
  ok(mName.client.includes('손익찬') && showModelLeaks(mName).length === 0,
    '보여주기 이름 오탐 없음');
  const mName2 = buildShowModel({ ...c, clientName: '순익찬 대표님' }, k);
  ok(mName2.client.includes('순익찬') && showModelLeaks(mName2).length === 0,
    '보여주기 순익찬 이름 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 업체 연락처 라벨·접두별 자릿수, 계좌 전각·메모
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010.1234.5678', '(010) 1234-5678',
    '010 1234 5678', '010-1234-5678 (내선 2)', '010-1234-5678 ext.2',
    '010-1234-5678번', '전화 010-1234-5678', '대표전화 054-123-4567',
    '연락처: 010-1234-5678', '010-123-4567', '02-1234-5678',
    '02-123-4567', '054-123-4567', '070-1234-5678',
    '0507-1234-5678', '+82 10-1234-5678', '82-10-1234-5678',
    '1588-1234', '1800-1234']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `라벨·정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['02-1234-56789', '1588-12345', '1800-12345',
    '1544-12345', '031-12345-6789', '054-12-3456',
    '070-1234-56789', '0507-1234-56789', '010-123-456',
    '999-9999-9999', '010-abcd-5678', '123-4567']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `접두 자릿수 깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['계좌 이체만 가능합니다', '무통장 입금 가능합니다',
    '입금은 계좌이체로 해주세요', '계좌번호 공유 예정입니다',
    '현금 영수증 발급 가능합니다', '카드/현금 모두 가능합니다',
    '농협 １２３-４５６７-８９０１', '농협 123.4567.8901',
    '토스뱅크 1000-1234-5678', '예금주 홍길동 농협 123-4567-8901',
    '카카오뱅크 3333-01-1234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `계좌 메모·전각·정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['abc', '농협 abc', '계좌 123', '농협 123-45',
    '12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 표기·칸 이름 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '네고' }, { type: '네고액' },
    { type: '덜 받는 금액' }, { type: '적게 받는 금액' },
    { type: '빼 주는 금액' }, { type: '돌려 주는 금액' },
    { type: 'write-off' }, { type: 'writeoff' },
    { type: 'allowance' }, { type: 'price-cut' }, { type: 'cut' },
    { type: 'down-adjustment' }, { type: 'adjustment-down' },
    { type: 'down' }, { type: '-' },
    { type: '반품' }, { type: '차감액' },
    { changeType: 'discount' }, { adjustmentType: 'minus' },
    { code: 'decrease' }, { effect: 'down' }, { action: 'refund' },
    { operation: 'deduct' }, { nature: 'negative' },
    { classification: 'discount' },
    { priceDelta: -30 }, { amountChange: -30 }, { net: -30 },
    { valueChange: -30 }, { deltaWon: -30 }, { changeWon: -30 },
    { signed: -30 }, { balanceChange: -30 }, { netAmount: -30 },
    { adjustmentAmount: -30 }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { changeType: 'increase' },
    { code: 'additional' }, { priceDelta: 30 }, { net: 30 },
    { item: '할인매장 가벽' }, { item: '환불 창구 철거' },
    { reason: '할인 행사장 현장' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round873-v482 ${n} checks ok`);
