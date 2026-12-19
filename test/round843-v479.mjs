// 전수 32차 문서·게이트 축 회귀: 내부말 동의어 일반화(들어간/나간/지급한
// 금액·실제 비용·더는 못 내리는 하한 선언·협상 여지 없음·할인 폭 없음·
// 최저 가격 선언·남겨야 하는 금액·사례비·브로커 몫·업체에서 부른/청구한
// 금액·공장/자재상 단가·인건비/자재비 총합·소계·여유분으로 넣어둔/숨겨
// 놓은 금액·숨은 비용·영문 net amount/best price we can do/price is firm·
// 로마자 weonga·초성 ㅂㄷㄱ), 오탐 확인(마진아·하한솔·이익재 같은 이름,
// 마진로 5길·하한동 123-45·원가로 101동 같은 주소, 업체 견적서 2부,
// 송금할 때/카드결제 수수료, 숨은 비용 없음·최저가 보장), 업체 연락처
// 대표번호·내선(phone.js와 같은 판정)·계좌 없음 메모·계좌 자릿수 상한,
// 감소 변동 어간 확장(할인·감면·면제·뺀·줄인·깎은·내린·아래·downward).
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
for (const w of ['들어간 금액 200만원', '나간 금액 200만원', '쓴 금액 200만원',
  '지급한 금액 200만원', '업체에 준 돈 200만원', '총 들어간 금액 200만원',
  '실제 비용 200만원', '실비용 200만원', '나가는 비용 200만원',
  '더는 못 내립니다', '더는 못 깎습니다', '협상 여지 없습니다',
  '조정할 여지가 없습니다', '줄여드릴 수 없습니다', '줄여드릴 여지가 없습니다',
  '최저 가격입니다', '최저 가격 300만원', '더 이상 할인은 없습니다',
  '추가 할인은 없습니다', '할인 폭이 없습니다', '네고 폭이 없습니다',
  '양보 폭이 없습니다', '깎아드릴 폭이 없습니다', '내려드릴 폭이 없습니다',
  '깎아줄 수 있는 최대 금액 20만원', '남겨야 하는 금액 40만원',
  '사례비 10만원 드립니다', '소개해 주신 분 사례비 10만원',
  '소개한 분 사례 10만원', '브로커 몫 10만원',
  '협력업체에서 부른 금액 200만원', '업체에서 부른 가격 200만원',
  '하청에서 부른 금액 200만원', '업체에서 청구한 금액 200만원',
  '하청업체 청구 금액 200만원', '거래처 청구액 200만원',
  '공장 단가 50만원', '자재상 단가 50만원',
  '인건비 총합 100만원', '노무비 총합 100만원', '자재비 총합 50만원',
  '자재비 총액 50만원', '인건비 소계 100만원', '자재비 소계 50만원',
  '여유분으로 넣어둔 금액 30만원', '숨겨 놓은 금액 30만원',
  '넉넉하게 잡아둔 돈 30만원', '안전하게 잡은 금액 30만원',
  '추가 비용 대비 금액 30만원', '숨은 비용 30만원', '숨겨진 비용 30만원',
  '보이지 않는 비용 30만원',
  'net amount 300만원', 'gross amount 300만원', 'best price we can do',
  "can't go lower than 300만원", 'cannot go any lower',
  'no room to negotiate', 'price is firm 300만원',
  'weonga 200만원', 'ㅂㄷㄱ 300만원']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인 — 이름·주소·문서 수량·수수료·안내 문구
for (const w of ['마진아 사장님 현장입니다', '하한솔 사장님', '이익재 사장님',
  '수익훈 대표님', '이윤재 고객님', '손실재 사장님', '손해리 사장님',
  '원가현 사장님', '이익훈 사장님', '이윤아 고객님',
  '마진로 5길 현장', '원가길 12 현장', '하한동 123-45 공사 안내',
  '원가로 101동 202호 현장', '이익동 12-3 현장', '원가로 12번길 현장',
  '하한리 45-6 마을 회관', '마진네 12호 가게', '원가동 101호',
  '업체 견적서 2부 첨부합니다', '거래처 견적서 3장 보내드립니다',
  '하청업체 견적 2건 비교 중입니다', '받은 견적 3곳 비교 중입니다',
  '카드결제 수수료 3%는 별도입니다', '송금할 때 수수료가 붙을 수 있습니다',
  '이체할 때 수수료 안내', '은행 수수료 안내',
  '숨은 비용 없습니다', '보이지 않는 비용 없습니다',
  '실제 비용은 상담 후 안내드립니다', '실제 비용이 늘면 미리 말씀드립니다',
  '최저가 보장합니다', '최저가격 보장합니다', '추가 할인 상담 가능합니다',
  '사례비 안내드립니다', '추가 비용은 없습니다', '총비용 300만원입니다',
  '최종 금액 300만원입니다', '인건비 포함 금액입니다', '자재비 포함입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}
// C. 이름 예외가 내부말을 새게 하지 않는다 (조사 뒤 호칭은 이름이 아니다)
for (const w of ['마진은 사장님 몫입니다', '원가는 사장님만 압니다',
  '이익이 40만원입니다', '하한선입니다', '마진율 15%', '원가로 200만원',
  '하한동 200만원입니다', '마진로 5만원', '이익금 40만원', '손실액 40만원',
  '수수료 10만원', '소개 수수료 10만원', '업체 견적 200만원',
  '업체 견적서 200만원']) {
  ok(copyGateForText(w).ok === false, `조사·금액 내부말 차단 유지: ${w}`);
}

// D. 새 내부말·이름·주소가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '들어간 금액 200만원, 협상 여지 없습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '들어간 금액 200만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('들어간') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '마진아 사장님', location: '하한동 123-45' }, k);
  ok(showModelLeaks(mName).length === 0, '보여주기 이름·주소 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 업체 연락처 대표번호·내선, 계좌 메모·자릿수 상한
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
    changeLogs: [{ item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase' }],
  };
  const k = fullCalc(c);
  const changeText = changeMessage(c, c.changeLogs[0]);
  for (const phone of ['1588-1234', '1544-1234', '1577-1234', '010-1234-5678 내선 2', '+82 10-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `대표번호·내선 견적 유지: ${phone}`);
  }
  setSupplier({ phone: '1234-5678' });
  ok(docGate(c, k, 'quote').ok === false, '대표번호 아닌 8자리 견적 차단');
  for (const account of ['계좌 없음', '현금만 받습니다', '농협 123-4567-8901']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `계좌 메모·정상 계좌 견적 유지: ${account}`);
  }
  setSupplier({ account: '123-456-78901234567890' });
  ok(docGate(c, k, 'quote').ok === false, '17자리 넘는 계좌 견적 차단');
  setSupplier({ account: 'abc' });
  ok(docGate(c, k, 'change', changeText).ok === false, '깨진 계좌 change 차단 유지');
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 어간 확장
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '할인' }, { type: '감면' }, { type: '면제' },
    { type: '뺀' }, { type: '줄인' }, { type: '깎은' }, { type: '내린금액' },
    { direction: '아래' }, { direction: 'downward' }, { direction: '아래로' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const type of ['increase', 'additional', '추가', '증가']) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${type}`);
  }
}

console.log(`round843-v479 ${n} checks ok`);
