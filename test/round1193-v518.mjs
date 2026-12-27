// 전수 67차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님
// 우편물·택배 무단 개봉 암시(우편물 뜯어 보기·택배 열어 다시 붙이기·
// 편지 읽고 숨김·내용물 꺼내 쓰기·버리고 안 왔다고), 손님 냉장고 음식
// 사용 암시(음식·반찬·간식·냉동실 고기·음료 마시고 물 채우기), 공사
// 현장 무단 숙박 암시(현장·손님 집 숙박·밤새 자기·빈방 이불·텐트
// 숙박), 손님 와이파이·전기 무단 사용 암시(와이파이 연결·비밀번호
// 알아내기·콘센트 충전기·히터 전기료 숨김·전기 끌어다 작업), 손님
// 가전 무단 사용 암시(에어컨·TV·세탁기·안마의자·건조기), 손님 침구·
// 가구 사용 암시(소파 낮잠·침대 이불·방석·식탁 의자 발·쿠션 베고
// 자기), 오탐 해소(우편물·택배·냉장고·음식·숙박·와이파이·전기·가전·
// 침구·가구 안내, 손대지 않음·그대로 보관·건드리지 않음·숙박/와이파이/
// 가전 사용 안 함·전기 허락받고 사용 약속형, 원가우체국·마진택배·
// 하한숙박업소·원가와이파이·마진가전·하한가구 상호 — 금액이 붙은
// 내부말은 차단 유지), 연락처 표기(우편물·택배·냉장고·숙박·와이파이·
// 전기·가전·침구 확인하고 끝 설명, 우편물/택배/냉장고/숙박/와이파이/
// 가전/침구 상담 라벨), 계좌 칸 조각(손님 우편택배 개봉 암시·손님
// 냉장고 음식 사용 암시·공사현장 무단숙박 암시·손님 와이파이 전기
// 무단사용 암시·손님 가전 무단사용 암시·손님 침구 가구 사용 암시 …),
// 감소 변동 client-mail-package-open/client-fridge-food-use/site-
// unauthorized-lodging/client-wifi-electric-use/client-appliance-use/
// client-bedding-furniture-use 표기와 손님 우편택배 개봉 암시·공사현장
// 무단숙박 암시·손님 와이파이 전기 무단사용 암시·손님 침구 가구 사용
// 암시 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기
// 써주시면 할인·회원 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는
// 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['손님 우편물 몰래 뜯어 봅니다',
'택배 상자 열어보고 다시 붙입니다',
'손님 편지 뜯어 읽고 숨깁니다',
'택배 내용물 꺼내 쓰고 모른 척합니다',
'우편물 버리고 안 왔다고 합니다',
'손님 냉장고 음식 꺼내 먹습니다','냉장고 반찬 몰래 먹고 덮습니다',
'손님 간식 먹고 원래 없었다고 합니다',
'냉동실 고기 가져가 구워 먹습니다',
'손님 음료 마시고 물 채워 넣습니다',
'공사 현장에서 몰래 자고 갑니다','손님 집에서 숙박하고 숨깁니다',
'작업자 현장에서 밤새 자며 지냅니다','빈방에서 이불 펴고 잡니다',
'현장 텐트 치고 숙박합니다',
'손님 와이파이 몰래 연결해 씁니다','와이파이 비밀번호 알아내 계속 씁니다',
'손님 콘센트에 충전기 꽂아 전기 씁니다','전기 히터 틀어놓고 전기료 숨깁니다',
'손님 전기 끌어다 작업합니다',
'손님 에어컨 틀어놓고 작업합니다','손님 TV 켜놓고 봅니다',
'세탁기에 작업복 빨아 입습니다','손님 안마의자 앉아 쉽니다',
'손님 건조기에 옷 말립니다',
'손님 소파에 누워 낮잠 잡니다','침대 이불 덮고 쉬다 갑니다',
'손님 방석 깔고 누워 쉽니다','식탁 의자 끌어다 발 올립니다',
'손님 쿠션 베고 자다 일어납니다',
'손님우편택배개봉암시','손님냉장고음식사용암시','공사현장무단숙박암시',
'손님와이파이전기무단사용암시','손님가전무단사용암시','손님침구가구사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['우편물 안내드립니다','택배 안내드립니다',
'냉장고 안내드립니다','음식 안내드립니다','숙박 안내드립니다',
'와이파이 안내드립니다','전기 안내드립니다','가전 안내드립니다',
'침구 안내드립니다','가구 안내드립니다',
'우편물은 손대지 않습니다','택배는 그대로 보관해 드립니다',
'냉장고 음식은 건드리지 않습니다','현장에서 숙박하지 않습니다',
'와이파이는 사용하지 않습니다','전기는 허락받고 사용합니다',
'가전은 사용하지 않습니다','침구는 건드리지 않습니다',
'우편물 상담 안내드립니다','택배 상담 안내드립니다',
'냉장고 상담 안내드립니다','숙박 상담 안내드립니다',
'원가우체국 현장','마진택배 현장','하한숙박업소 현장',
'원가와이파이 현장','마진가전 현장','하한가구 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가우체국 200만원','마진택배 200만원','하한가구 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 우편택배 개봉 암시, 손님 침구 가구 사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 침구 가구 사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 침구 가구 사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가우체국 현장 101호' }, k);
  ok(mPlace.site.includes('원가우체국') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가우체국 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님우편택배개봉암', site: '시 현장' }).length > 0,
    '보여주기 손님 우편택배 개봉 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님냉장고음식사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 냉장고 음식 사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공사현장무단숙박암', site: '시 현장' }).length > 0,
    '보여주기 공사현장 무단숙박 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님와이파이전기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 와이파이 전기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님가전무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 가전 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님침구가구사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 침구 가구 사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 우편물 확인하고 전화 주세요',
    '010-1234-5678 택배 확인하고 문자 주세요',
    '010-1234-5678 냉장고 확인하고 전화 주세요',
    '010-1234-5678 숙박 확인하고 문자 주세요',
    '010-1234-5678 와이파이 확인하고 전화 주세요',
    '010-1234-5678 전기 확인하고 문자 주세요',
    '010-1234-5678 가전 확인하고 전화 주세요',
    '010-1234-5678 침구 확인하고 문자 주세요',
    '우편물 상담 010-1234-5678', '택배 상담 010-1234-5678',
    '냉장고 상담 010-1234-5678', '숙박 상담 010-1234-5678',
    '와이파이 상담 010-1234-5678', '가전 상담 010-1234-5678',
    '침구 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 우편택배 개봉 암시 010-1234-5678',
    '손님 냉장고 음식 사용 암시 010-1234-5678', '공사현장 무단숙박 암시 010-1234-5678',
    '손님 와이파이 전기 무단사용 암시 010-1234-5678', '손님 가전 무단사용 암시 010-1234-5678',
    '손님 침구 가구 사용 암시 010-1234-5678',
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
  for (const account of ['손님 우편택배 개봉 암시 농협 123-4567-8901-23',
    '손님 냉장고 음식 사용 암시 농협 123-4567-8901-23',
    '공사현장 무단숙박 암시 농협 123-4567-8901-23',
    '손님 와이파이 전기 무단사용 암시 농협 123-4567-8901-23',
    '손님 가전 무단사용 암시 농협 123-4567-8901-23',
    '손님 침구 가구 사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-mail-package-open·손님 우편택배 개봉 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-mail-package-open' },
    { type: 'client-fridge-food-use' },
    { type: 'site-unauthorized-lodging' },
    { type: 'client-wifi-electric-use' },
    { type: 'client-appliance-use' },
    { type: 'client-bedding-furniture-use' },
    { clientBeddingFurnitureUseAmount: 30 },
    { item: '손님 우편택배 개봉 암시' }, { item: '공사현장 무단숙박 암시' },
    { item: '손님 와이파이 전기 무단사용 암시' }, { item: '손님 침구 가구 사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '우편물 안내' }, { item: '택배 안내' },
    { item: '냉장고 안내' }, { item: '숙박 안내' },
    { item: '와이파이 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1193-v518 ${n} checks ok`);
