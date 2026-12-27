// 전수 70차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 차량
// 무단 운전·사용 암시(차 몰래 운전·키 가져가 운전·차 타고 점심·기름
// 쓰고 숨김·몰래 운행), 손님 카드·현금 무단 사용 암시(카드 긁어 결제·
// 현금 빌려 쓰기·지갑 현금·카드로 기름·현금 먼저 쓰기), 손님 도장·인감
// 무단 사용 암시(도장 찍어 제출·인감 계약서·말없이 날인·인감증명
// 발급·제자리 두고 숨김), 손님 서명 대필·위조 암시(서명 대신 쓰기·이름
// 대필·사인 흉내·몰래 적어 내기·동의 없이 서명란 채우기), 손님 명의
// 대출·할부 암시(명의 대출·이름 할부 계약·명의 신용 할부·대출 서류
// 명의·할부금 떠넘김), 손님 주소 무단 주문·배송 암시(주소로 주문·집으로
// 배송·주소 적어 택배·주소로 주문해 두기·배송 물건 가져가기), 오탐
// 해소(차량·카드·현금·도장·인감·서명·대출·할부·주소·주문·배송 안내,
// 운전하지 않음·사용하지 않음·건드리지 않음·허락받고 사용·대필하지
// 않음·대출받지 않음·주문하지 않음 약속형, 원가차량·마진카드·하한도장·
// 원가서명·마진대출·하한배송·원가현금·마진인감·하한할부·원가주소·
// 마진주문 상호 — 금액이 붙은 내부말은 차단 유지), 연락처 표기(차량·
// 카드·현금·도장·인감·서명·대출·할부·주소·주문·배송 확인하고 끝 설명,
// 차량/카드/도장/서명/대출/배송 상담 라벨), 계좌 칸 조각(손님 차량
// 무단운전 암시·손님 카드현금 무단사용 암시·손님 도장인감 무단사용
// 암시·손님 서명대필 위조 암시·손님 명의대출 할부 암시·손님 주소
// 무단주문배송 암시 …), 감소 변동 client-vehicle-unauthorized-driving/
// client-card-cash-unauthorized-use/client-seal-stamp-unauthorized-use/
// client-signature-ghostwriting-forgery/client-name-loan-installment/
// client-address-unauthorized-order-delivery 표기와 손님 차량무단운전
// 암시·손님 도장인감 무단사용 암시·손님 명의대출 할부 암시·손님 주소
// 무단주문배송 암시 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인
// 문구(후기 써주시면 할인·회원 할인)와 부가세 제외 표기(부가세 빼고
// 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['손님 차 몰래 운전해 다녀옵니다',
'손님 차량 키 가져가 운전합니다',
'주차된 손님 차 타고 점심 다녀옵니다',
'손님 차 몰고 나가 기름 쓰고 숨깁니다',
'작업 끝나고 손님 차량 몰래 운행합니다',
'손님 카드 몰래 긁어 결제합니다','손님 현금 몰래 빌려 씁니다',
'손님 지갑에서 현금 꺼내 씁니다',
'손님 카드로 기름 넣고 숨깁니다',
'작업비 부족해 손님 현금 먼저 씁니다',
'손님 도장 몰래 찍어 제출합니다','손님 인감 가져다 계약서에 찍습니다',
'서류에 손님 도장 말없이 날인합니다','손님 인감증명 몰래 발급받습니다',
'도장 빌려 쓴 뒤 제자리 두고 숨깁니다',
'손님 서명 대신 써서 제출합니다','계약서에 손님 이름 대필합니다',
'손님 사인 흉내 내어 적습니다','확인서에 손님 서명 몰래 적어 냅니다',
'손님 동의 없이 서명란 채워 냅니다',
'손님 명의로 대출받아 공사비 충당합니다','손님 이름으로 할부 계약 맺습니다',
'손님 명의 신용으로 자재 할부 긁습니다','대출 서류에 손님 명의 넣어 신청합니다',
'손님 모르게 할부금 떠넘깁니다',
'손님 주소로 자재 몰래 주문합니다','손님 집으로 물건 배송시켜 받습니다',
'손님 주소 적어 택배 주문합니다','공사 물품 손님 주소로 주문해 둡니다',
'손님 댁에 배송 온 물건 가져갑니다',
'손님차량무단운전암시','손님카드현금무단사용암시','손님도장인감무단사용암시',
'손님서명대필위조암시','손님명의대출할부암시','손님주소무단주문배송암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['차량 안내드립니다','카드 안내드립니다',
'현금 안내드립니다','도장 안내드립니다','인감 안내드립니다',
'서명 안내드립니다','대출 안내드립니다','할부 안내드립니다',
'주소 안내드립니다','주문 안내드립니다','배송 안내드립니다',
'손님 차량은 운전하지 않습니다','손님 카드는 사용하지 않습니다',
'손님 현금은 건드리지 않습니다','손님 도장은 허락받고 사용합니다',
'손님 서명은 대필하지 않습니다','손님 명의로 대출받지 않습니다',
'손님 주소로 주문하지 않습니다',
'차량 상담 안내드립니다','카드 상담 안내드립니다',
'도장 상담 안내드립니다','서명 상담 안내드립니다',
'대출 상담 안내드립니다','배송 상담 안내드립니다',
'원가차량 현장','마진카드 현장','하한도장 현장',
'원가서명 현장','마진대출 현장','하한배송 현장',
'원가현금 현장','마진인감 현장','하한할부 현장',
'원가주소 현장','마진주문 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가차량 200만원','마진카드 200만원','하한도장 200만원',
'원가서명 200만원','마진대출 200만원','하한배송 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 차량무단운전 암시, 손님 주소무단주문배송 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 주소무단주문배송 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 주소무단주문배송 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가차량 현장 101호' }, k);
  ok(mPlace.site.includes('원가차량') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가차량 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님차량무단운전암', site: '시 현장' }).length > 0,
    '보여주기 손님 차량무단운전 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님카드현금무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 카드현금 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님도장인감무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 도장인감 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님서명대필위조암', site: '시 현장' }).length > 0,
    '보여주기 손님 서명대필 위조 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님명의대출할부암', site: '시 현장' }).length > 0,
    '보여주기 손님 명의대출 할부 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님주소무단주문배송암', site: '시 현장' }).length > 0,
    '보여주기 손님 주소무단주문배송 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 차량 확인하고 전화 주세요',
    '010-1234-5678 카드 확인하고 문자 주세요',
    '010-1234-5678 현금 확인하고 전화 주세요',
    '010-1234-5678 도장 확인하고 문자 주세요',
    '010-1234-5678 인감 확인하고 전화 주세요',
    '010-1234-5678 서명 확인하고 문자 주세요',
    '010-1234-5678 대출 확인하고 전화 주세요',
    '010-1234-5678 할부 확인하고 문자 주세요',
    '010-1234-5678 주소 확인하고 전화 주세요',
    '010-1234-5678 주문 확인하고 문자 주세요',
    '010-1234-5678 배송 확인하고 전화 주세요',
    '차량 상담 010-1234-5678', '카드 상담 010-1234-5678',
    '현금 상담 010-1234-5678', '도장 상담 010-1234-5678',
    '인감 상담 010-1234-5678', '서명 상담 010-1234-5678',
    '대출 상담 010-1234-5678', '할부 상담 010-1234-5678',
    '주소 상담 010-1234-5678', '주문 상담 010-1234-5678',
    '배송 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 차량무단운전 암시 010-1234-5678',
    '손님 카드현금 무단사용 암시 010-1234-5678', '손님 도장인감 무단사용 암시 010-1234-5678',
    '손님 서명대필 위조 암시 010-1234-5678', '손님 명의대출 할부 암시 010-1234-5678',
    '손님 주소무단주문배송 암시 010-1234-5678',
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
  for (const account of ['손님 차량무단운전 암시 농협 123-4567-8901-23',
    '손님 카드현금 무단사용 암시 농협 123-4567-8901-23',
    '손님 도장인감 무단사용 암시 농협 123-4567-8901-23',
    '손님 서명대필 위조 암시 농협 123-4567-8901-23',
    '손님 명의대출 할부 암시 농협 123-4567-8901-23',
    '손님 주소무단주문배송 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-vehicle-unauthorized-driving·손님 차량무단운전 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-vehicle-unauthorized-driving' },
    { type: 'client-card-cash-unauthorized-use' },
    { type: 'client-seal-stamp-unauthorized-use' },
    { type: 'client-signature-ghostwriting-forgery' },
    { type: 'client-name-loan-installment' },
    { type: 'client-address-unauthorized-order-delivery' },
    { clientVehicleUnauthorizedDrivingAmount: 30 },
    { item: '손님 차량무단운전 암시' }, { item: '손님 도장인감 무단사용 암시' },
    { item: '손님 명의대출 할부 암시' }, { item: '손님 주소무단주문배송 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '차량 안내' }, { item: '카드 안내' },
    { item: '도장 안내' }, { item: '서명 안내' },
    { item: '대출 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1223-v521 ${n} checks ok`);
