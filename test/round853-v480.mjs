// 전수 33차 문서·게이트 축 회귀: 내부말 동의어 일반화(남는액·최저수령액·
// 할인폭 금액·깎아드릴 수 있는 한도·협력사에서 받은/업체 제시 금액·매입처
// 단가·인건비/재료비 합산·계·나갈/빠지는/지출할 금액·숨겨둔/감춰둔 비용·
// 여유분으로/비상용으로 넣어둔 금액·소개해주신 분께 사례·상납금·내려드릴
// 수 없다는 하한 선언·할인/네고 어렵다는 선언·이 가격이 최선·최저로 맞춘
// 가격·남겨야 할 금액·영문 discount limit/maximum discount/minimum
// acceptable/bottom dollar/final offer/take it or leave it·로마자
// iik/suik/iyun/jeokja/sonhae·초성 ㅊㅈㄱ/ㅊㅅㄱ), 표기 우회 일반화
// (원a1가·원Ж가·원中가 같은 영문+숫자+타문자 섞어 끼우기, 결합 부호·
// 변이 선택자·한글 필러), 오탐 확인(할인폭이 큽니다·협상 여지 있습니다·
// 아파트 관리비 총액·나갈 금액 상담 안내·이름·주소·작업일 당일·목표가벽),
// 한 자리 금액(업체견적2만원) 금액 조건 보존, 감소 변동 어간·부호 칸
// 확장(양보·절감·반환·rebate·down-adjustment·adjustment 음수 등),
// 계좌 안내 메모(상담 후 안내·계약서에 적어드립니다) 오탐 해소.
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
for (const w of ['남는액 40만원', '남긴액 40만원', '남길액 40만원',
  '최저수령액 300만원', '최소수령금액 300만원',
  '할인폭 20만원', '네고폭 20만원', '양보폭 20만원', '최대할인폭 20만원',
  '깎아줄수있는최대치 20만원', '할인해줄수있는한도 20만원',
  '깎아드릴수있는한도 20만원', '내려드릴수있는최대금액 20만원',
  '협력사에서받은금액 200만원', '외주업체에서받은금액 200만원',
  '하청에서받은금액 200만원', '납품업체에서받은금액 200만원',
  '업체에서제시한금액 200만원', '업체제시금액 200만원',
  '매입처단가 50만원', '구매처가격 50만원', '거래선단가 50만원',
  '인건비합산 100만원', '자재비합산 50만원', '노무비합산 100만원',
  '인건비계 100만원', '자재비계 50만원', '인건비총계 100만원',
  '재료비총액 50만원', '재료비합계 50만원', '재료비총합 50만원',
  '재료비소계 50만원', '관리비총액 30만원',
  '나갈금액 200만원', '빠지는금액 200만원', '빠져나갈금액 200만원',
  '지출할금액 200만원', '지출예정금액 200만원',
  '숨겨둔비용 30만원', '숨긴비용 30만원', '감춰둔금액 30만원',
  '감춘금액 30만원', '비상용으로넣어둔금액 30만원',
  '여유분으로잡아둔금액 30만원',
  '소개해주신분께사례 10만원', '중개한사람사례 10만원',
  '브로커에게주는돈 10만원', '상납금 10만원', '상납액 10만원',
  '더이상내려드릴수없습니다', '할인은어렵습니다', '네고는어렵습니다',
  '가격조정은어렵습니다', '이가격이최선입니다',
  '최대한내려드린가격입니다', '최저로맞춘가격 300만원',
  '최소로맞춘금액 300만원', '남겨야할금액 40만원',
  'discount limit 20만원', 'maximum discount 20만원',
  'max discount 20만원', 'no discount possible',
  'minimum acceptable price 300만원', 'lowest acceptable price 300만원',
  'bottom dollar 300만원', 'final offer 300만원',
  'take it or leave it 300만원',
  'iik 40만원', 'suik 40만원', 'iyun 40만원', 'jeokja 40만원',
  'sonhae 40만원', 'ㅊㅈㄱ 300만원', 'ㅊㅅㄱ 300만원']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 표기 우회 일반화 — 섞어 끼우기·결합 부호·필러, 한 자리 금액 보존
for (const w of ['원a1가 200만원', '원1a가 200만원', '원a-가 200만원',
  '원Ж가 200만원', '원中가 200만원', '원あ가 200만원',
  '원́가 200만원', '원️가 200만원', '원ᅟ가 200만원',
  '마a1진 40만원', '하a1한 300만원', '원/a/가 200만원',
  '업체견적2만원', '할인폭2만원', '목표가로 300만원']) {
  ok(copyGateForText(w).ok === false, `표기 우회 차단: ${w}`);
}
// C. 정상 말 오탐 확인 — 이름·주소·안내 문구·경계 단어
for (const w of ['원가영 사장님 현장', '마진혁 대표님', '하한별 고객님',
  '이익준 사장님', '수익민 사장님', '이윤서 고객님', '적자현 사장님',
  '손해준 사장님', '손실민 사장님',
  '이익로 12 현장', '수익동 101호', '이윤리 45-6 마을회관',
  '마진길 3 현장', '하한로 45 현장', '원가로101동202호 현장',
  '마진로5길 현장', '하한동123-45 공사 안내', '원룸101동 현장',
  '할인폭이 큽니다', '협상 여지 있습니다', '추가 할인 가능합니다',
  '최저 가격으로 해드리겠습니다', '사례비 안내드립니다',
  '숨은 비용 안내드립니다', '재료비 포함 금액입니다',
  '아파트 관리비 총액 30만원', '나갈 금액은 상담 후 안내드립니다',
  '숨겨둔 비용 없습니다',
  'net price 300만원', 'best price 300만원', 'final price 300만원',
  '300만원 가벽 철거', '300만원. 가벽 철거', '작업일 당일 완료',
  '작업 일. 당일 완료', '목표가벽 설치', '목표. 가벽 설치',
  '안전.선반 설치', '소개.비용 없습니다', '현장A동 공사',
  '24평 도배 장판 215만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·이름·주소가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '남는액 40만원, 할인폭 20만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '남는액 40만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('남는액') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '마진아 사장님', location: '하한동 123-45' }, k);
  ok(showModelLeaks(mName).length === 0, '보여주기 이름·주소 오탐 없음');
  ok(mName.lines.some((l) => l.name !== '공사 항목'), '보여주기 줄 이름 주소 때문에 안 지워짐');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 계좌 안내 메모 오탐 해소·깨진 계좌 차단 유지
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const account of ['계좌는 상담 후 안내드립니다', '추후 안내드립니다',
    '계약 시 안내드립니다', '입금 계좌는 계약서에 적어드립니다',
    '농협 123-4567-8901', '계좌 없음']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `계좌 메모 견적 유지: ${account}`);
  }
  for (const account of ['abc', '123-456', '12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 어간·부호 칸 확장
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '양보' }, { type: '절감' }, { type: '경감' },
    { type: '반환' }, { type: '상계' }, { type: 'rebate' },
    { type: 'concession' }, { type: 'down-adjustment' },
    { type: 'adjustment-down' }, { type: '내려준금액' },
    { type: '깎아준금액' }, { type: '줄여준금액' }, { type: '빼준금액' },
    { type: '덜받는금액' }, { adjustment: -30 }, { diff: -30 },
    { changeAmount: -30 }, { variance: -30 }, { amountDelta: -30 },
    { deltaAmount: -30 }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { type: '증가' }, { adjustment: 30 }, { diff: 30 }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round853-v480 ${n} checks ok`);
