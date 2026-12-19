// 전수 31차 문서·게이트 축 회귀: 지명 접미(동·로·길·리·네)와 조사 충돌
// (원가로 200만원·소개비로 드립니다가 지명으로 걷어져 새던 경로), 내부말
// 동의어(실투입액·실지출·우리쪽 몫·떼어먹는 금액·최선 가격·넣어둔 여유
// 금액·거래처 견적서·인건비 합계·secret charge), 오탐 확인(원가동 현장·
// 하한동 123·최선 다하겠습니다·인건비 포함), 업체 연락처·사업자번호·
// 계좌 사용 가능 검사 일반화(견적서·안내·계약·추가 문자, 발주·자재는
// 오탐 방지), 감소 변동 어간 일반화, 합의 추가 줄 소수·상한 정합.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, changeMessage, allocateClientLines,
} from '../src/lib/docs.js';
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

// A. 지명 접미와 조사 충돌 — 금액·동사와 함께 나가는 내부말 차단
for (const w of ['원가로 200만원', '소개비로 10만원 드립니다', '소개비로 드립니다',
  '예비비로 30만원 넣어놨습니다', '적자로 30만원', '손해로 30만원',
  '목표가로 300만원', '흑자로 40만원', '도매가로 50만원', '납품가로 50만원',
  '현금가로 300만원', '수수료로 10만원', '로스로 10%', '원가로 계산했습니다',
  '원가네 200만원', '하한동 200만원입니다']) {
  ok(copyGateForText(w).ok === false, `조사 충돌 내부말 차단: ${w}`);
}
// B. 지명·상호 오탐 해소 유지
for (const w of ['원가동 현장', '원가동 101호', '하한동 123 공사 안내',
  '하한리 현장입니다', '원가로 현장', '원가로 12번지', '원가시장 앞 현장입니다',
  '마진시장 앞', '원가상사 견적서입니다', '원가네 사장님', '원가네 집',
  '원가길 현장', '하한리 마을 회관', '원가네 식당 앞입니다',
  '마진네 가게 공사', '하한네 마을 현장', '본전시장 앞', '신호등 앞 현장']) {
  ok(copyGateForText(w).ok === true, `지명·상호 통과: ${w}`);
}
// C. 내부말 동의어 차단
for (const w of ['실투입액 200만원', '투입총액 200만원', '공사 투입 총액 200만원',
  '실지출 200만원', '총지출 200만원', '지출액 합계 200만원',
  '우리 쪽 몫 40만원', '이쪽 몫 40만원', '떼어 먹는 금액 40만원',
  '빼먹는 금액 40만원', '챙겨먹는 금액 40만원',
  '더 이상은 못 내려드립니다', '추가 할인은 어렵습니다', '할인 여지가 없습니다',
  '네고 여지 없습니다', '가격 협상은 어렵습니다', '깎을 여지가 없습니다',
  '줄일 수 있는 금액이 없습니다', '300만원 밑으로는 거래가 어렵습니다',
  '이 금액이 최선입니다', '최선 가격입니다', '최선 금액 300만원',
  '최선의 가격 300만원', '더 좋은 가격은 없습니다',
  '여유를 넣어둔 금액 30만원', '여유 있게 넣어둔 돈 30만원',
  '안전하게 넣어둔 금액 30만원', '넉넉하게 넣어둔 금액 30만원',
  '변동 대비로 넣어둔 금액 30만원', '리스크 대비로 30만원 넣어놨습니다',
  '소개하신 분께 10만원 드립니다', '중개한 분 몫 10만원',
  '업체에서 받은 금액 200만원', '하청업체 견적서 200만원',
  '자재상에서 받은 금액 50만원', '거래처 견적 200만원',
  '인건비 합계 100만원', '노무비 합계 100만원', '자재비 합계 50만원',
  'secret charge 10만원', 'internal fee 10만원',
  '남는 게 별로 없습니다', '남는 게 거의 없습니다', '거의 안 남습니다',
  '별로 안 남습니다', '밑지고 하는 겁니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// D. 정상 말 오탐 확인
for (const w of ['최선 다하겠습니다', '인건비 포함 금액입니다', '자재비 포함입니다',
  '업체 견적을 받아 비교해 보세요', '추가 할인 상담 가능합니다',
  '가격 조정 상담 가능합니다', '총비용 300만원입니다', '최종 금액 300만원입니다',
  '받은 금액 확인했습니다', '예약금 넣어둔 금액 확인했습니다',
  '300만원 가벽 철거', '안전 선반 설치', '소개 비용 없습니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// E. 조사 충돌·새 내부말이 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '원가로 200만원, 최선 가격입니다').ok === false,
    '견적 글 조사 충돌·최선 가격 차단');
  const m = buildShowModel({ ...c, clientName: '원가로 200만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('원가로') && showModelLeaks(m).length === 0,
    '보여주기 조사 충돌 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가동 101호' }, k);
  ok(showModelLeaks(mPlace).length === 0, '보여주기 지명 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// F. 업체 정보 사용 가능 검사 일반화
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
  for (const kind of ['quote', 'estimate', 'contract', 'order', 'material']) {
    ok(docGate(c, k, kind).ok === true, `정상 ${kind} 유지`);
  }
  ok(docGate(c, k, 'change', changeText).ok === true, '정상 change 유지');

  setSupplier({ phone: 'abc' });
  for (const kind of ['quote', 'estimate', 'contract']) {
    ok(docGate(c, k, kind).ok === false, `깨진 연락처 ${kind} 차단`);
  }
  ok(docGate(c, k, 'change', changeText).ok === false, '깨진 연락처 change 차단');
  for (const kind of ['order', 'material']) {
    ok(docGate(c, k, kind).ok === true, `업체 정보 안 찍히는 ${kind} 오탐 없음`);
  }
  setSupplier({ bizNo: '1234567890' });
  ok(docGate(c, k, 'quote').ok === false, '체크섬 어긋난 사업자번호 견적 차단');
  ok(docGate(c, k, 'estimate').ok === true, '사업자번호 안 찍히는 안내 문자 오탐 없음');
  setSupplier({ account: 'abc' });
  for (const kind of ['quote', 'estimate', 'contract']) {
    ok(docGate(c, k, kind).ok === false, `깨진 계좌 ${kind} 차단`);
  }
  ok(docGate(c, k, 'change', changeText).ok === false, '깨진 계좌 change 차단');
  setSupplier({ account: '농협 123-4567-8901' });
  ok(docGate(c, k, 'quote').ok === true, '은행명 붙은 계좌 견적 유지');
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// G. 감소 변동 어간 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const type of ['subtraction', 'less', 'refund', 'cancel', 'reduction',
    'reduced', 'lower', 'drop', 'discount', 'credit', 'void', 'reversal',
    '마이너스', '감액됨', '차감됨', '빼는', '줄임', '인하됨', '감소됨',
    '환불', '취소', '공제', '제외', '삭감']) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${type}`);
  }
  for (const type of ['increase', 'additional', '추가', '증가']) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${type}`);
  }
}

// H. 합의 추가 줄 소수·상한 정합
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  const extra = (delta) => ({
    ...k,
    items: [...k.items, {
      id: 'x', category: '추가', name: '가벽 추가', clientName: '가벽 추가',
      amount: 20, clientDelta: delta, agreed: true, isExtraLine: true,
    }],
  });
  for (const delta of [30.5, 10001]) {
    const kk = extra(delta);
    ok(docGate(c, kk, 'quote').ok === false, `추가 줄 금액 어긋남 견적 차단: ${delta}`);
    const lines = allocateClientLines(kk.trade, kk, c);
    ok(lines.reduce((s, l) => s + l.amount, 0) === Math.round(kk.clientPrice),
      `내역 줄합 합계 일치: ${delta}`);
  }
  // 원가(amount)와 합의금(clientDelta)이 다른 정상 추가 줄은 열린다.
  ok(docGate(c, extra(30), 'quote').ok === true, '정상 추가 줄 견적 유지');
}

console.log(`round833-v478 ${n} checks ok`);
