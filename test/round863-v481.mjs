// 전수 34차 문서·게이트 축 회귀: 내부말 동의어 일반화(벌어먹는 금액·
// 최소수령가·최저/최소 받을 금액·양보/협상 가능 금액·업체가/협력사가
// 부른·내놓은 금액·제조사/메이커 단가·인건비 합산액·지출액 총합·
// 나가는액·업체 지급총액·감춰놓은/묻어둔 비용·녹여넣은 금액·여윳돈/
// 비상자금으로 넣어둔 금액·중개인 몫·이 이상 깎을 수 없다는 하한 선언·
// 가장 낮게 맞춘 가격·남아야 할 금액·영문 negotiation limit/discount
// ceiling/minimum charge/lowest we can accept/best we can do/firm
// price/no further discount·로마자 majinnyul/sonikbungi/hahanseon/
// mokpyo·초성 ㅇㄱㅂㅇ/ㅁㅈㅇ/ㅎㅎㅅ·인당 단가·폐자재율), 오탐 확인
// (이름·주소·할인폭 안내·협상 가능·업체 견적서 수량·인건비 포함·
// 관리비 총액·나갈 금액 상담 안내·최저 가격 보장·금액 뒤 가벽),
// 업체 연락처 전각 숫자·내선 x/# 표기·휴대폰 자릿수 초과 차단, 계좌
// 안내 메모(문자로 보내드립니다·전화로 알려드립니다·현금으로 부탁·
// 카드 결제만 가능) 오탐 해소, 감소 변동 어간·칸 확장(환급·돌려주는·
// 깎아주는·markdown·giveback·offset·kind/category/mode/flag·
// netChange 등 음수 칸·단위 붙은 음수 문자열).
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
for (const w of ['벌어먹는 금액 40만원', '최소수령가 300만원',
  '최저 받을 금액 300만원', '최소 받을 금액 300만원',
  '손해 안 나는 가격 300만원', '양보 가능한 금액 20만원',
  '협상 가능한 금액 20만원', '업체에서 내놓은 금액 200만원',
  '업체가 내놓은 가격 200만원', '협력사가 부른 금액 200만원',
  '하청이 부른 금액 200만원', '외주가 부른 금액 200만원',
  '제조사 단가 50만원', '메이커 단가 50만원',
  '인건비 합산액 100만원', '자재비 합산액 50만원',
  '지출액 총합 200만원', '나가는액 200만원', '빠져나가는액 200만원',
  '지급액 합계 200만원', '업체 지급총액 200만원',
  '감춰놓은 비용 30만원', '숨겨놓은 비용 30만원',
  '묻어둔 비용 30만원', '묻어둔 금액 30만원', '녹여넣은 금액 30만원',
  '여윳돈으로 넣어둔 금액 30만원', '비상자금으로 잡아둔 금액 30만원',
  '중개인에게 주는 돈 10만원', '중개인 몫 10만원',
  '이 이상 깎을 수 없습니다', '가격을 더 낮출 수 없습니다',
  '최저로 내려드린 가격입니다', '가장 낮게 맞춘 가격 300만원',
  '바닥으로 맞춘 금액 300만원', '바닥 가격 300만원',
  '남아야 할 금액 40만원', '남아야 하는 돈 40만원',
  'negotiation limit 20만원', 'discount ceiling 20만원',
  'minimum charge 300만원', 'lowest we can accept 300만원',
  'best we can do 300만원', 'firm price 300만원',
  'no further discount', 'cannot reduce further',
  'majinnyul 15%', 'wongayul 70%', 'sonikbungi 300만원',
  'hahanseon 300만원', 'mokpyo 300만원',
  'ㅇㄱㅂㅇ 70%', 'ㅁㅈㅇ 40만원', 'ㅎㅎㅅ 300만원',
  '일인당 금액 25만원', '인당 단가 25만원', '한사람당 단가 25만원',
  '머리당 단가 25만원', '품당 단가 25만원', '폐자재율 10%']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인 — 이름·주소·안내 문구·경계 단어
for (const w of ['원가현 사장님', '마진수 대표님', '하한우 고객님',
  '이익수 사장님', '수익현 대표님', '이윤호 고객님',
  '원가로12길 현장', '마진로12길 현장', '하한로12길 현장',
  '할인폭 안내드립니다', '네고폭 상담 가능합니다', '협상 가능합니다',
  '가격 조정 가능합니다', '추가 할인 상담해 보세요',
  '최저 가격 보장합니다', '최종 가격 300만원입니다',
  '확정 금액 300만원입니다', '총금액 300만원입니다',
  '업체 견적서 2부', '업체 견적 2건', '협력사 견적 3곳',
  '받은 견적 2곳 비교 중입니다', '자재업체 일정 안내드립니다',
  '인건비 포함 300만원', '자재비 포함 금액입니다',
  '아파트 관리비 합계 30만원', '상가 관리비 총액 30만원',
  '나갈 금액은 상담 후 안내드립니다', '숨겨둔 비용 없습니다',
  '감춰둔 금액 없습니다', '사례비 안내드립니다', '소개비 없습니다',
  '카드 수수료 안내드립니다', '300만원 가벽 철거', '300만원 가구 철거',
  '작업 일 당일 완료', '목표 가벽 설치', '안전 선반 설치',
  'best price 300만원', 'final price 300만원', 'net price 300만원',
  'discount price 300만원', '24평 도배 215만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// C. 새 내부말·이름·주소가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '업체가 부른 금액 200만원, firm price입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '업체가 부른 금액 200만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('부른') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '마진수 사장님', location: '하한로12길 현장' }, k);
  ok(showModelLeaks(mName).length === 0, '보여주기 이름·주소 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 업체 연락처 전각·내선 표기·자릿수, 계좌 안내 메모
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['０１０-１２３４-５６７８', '010-1234-5678 x2',
    '010-1234-5678 #2', '010-1234-5678 내선번호 2', '1800-1234',
    '1661-1234', '0507-1234-5678', '+82-10-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `전각·내선·대표번호 견적 유지: ${phone}`);
  }
  for (const phone of ['010-1234-56789', '010-abcd-5678', '123-4567']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['계좌는 문자로 보내드립니다',
    '계좌는 전화로 알려드립니다', '입금 계좌는 현장에서 알려드립니다',
    '계좌번호는 계약 후 보내드립니다', '입금은 현금으로 부탁드립니다',
    '카드 결제만 가능합니다', '예금주 홍길동 농협 123-4567-8901',
    '카카오뱅크 3333-01-1234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `계좌 메모·정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['abc', '농협 abc', '계좌 123', '12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 어간·칸 확장
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '환급' }, { type: '되돌려줌' },
    { type: '돌려주는금액' }, { type: '깎아주는금액' },
    { type: '내려주는금액' }, { type: '줄여주는금액' },
    { type: '빼주는금액' }, { type: 'markdown' }, { type: 'giveback' },
    { type: 'payback' }, { type: 'offset' }, { type: '-30' },
    { kind: 'decrease' }, { category: 'discount' }, { mode: 'down' },
    { flag: 'minus' }, { netChange: -30 }, { priceChange: -30 },
    { change: -30 }, { signedAmount: -30 }, { diffAmount: -30 },
    { variation: -30 }, { movement: -30 }, { delta: '-30만원' },
    { sign: '-30' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { type: '증가' }, { type: '인상' },
    { netChange: 30 }, { change: 30 }, { kind: 'increase' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round863-v481 ${n} checks ok`);
