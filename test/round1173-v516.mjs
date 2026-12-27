// 전수 65차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님
// 차량 파손 은폐 암시(긁고 모른 척·자재 떨어뜨려 파손 숨김·유리
// 깨고 원래 그랬다고·범퍼 찌그러뜨리고 사진 지움·페인트 묻히고
// 닦아 숨김), 작업자 안전장비 미착용 암시(안전모·안전벨트·방진
// 마스크·장갑·안전화 없이 작업), 화재 사고 책임 회피 암시(불나면
// 손님 책임·소화기 없이 화기·신고 안 하고 도망·흔적 지움·연기
// 확인 안 함), 누수 사고 책임 회피 암시(배관 건드려 누수 숨김·
// 아래층 모른 척·방수층 깨고 덮음·흔적 페인트로 가림·원래 하자
// 라고), 공사 중 단수 무단 암시(예고 없이 수도 잠금·옆집 단수
// 무통보·밸브 잠그고 말 안 함·단수 방치 강행·복구 미룸), 공사 중
// 정전 무단 암시(예고 없이 차단기 내림·옆집 정전 숨김·복구 안 함·
// 냉장고 음식 상해도 모른 척·정전 방치), 오탐 해소(차량 파손·
// 안전장비·화재 예방·누수 점검·단수·정전 안내, 차량 보양·안전모
// 착용·소화기 비치·누수 확인·단수/정전 전 미리 알림 약속형,
// 원가민박·마진산장·하한리조트 상호 — 선언이 붙은 내부말은 차단
// 유지), 연락처 표기(차량·안전장비·화재·누수·단수·정전 확인하고
// 끝 설명, 차량/안전장비/화재/누수/단수/정전 상담 라벨), 계좌 칸
// 조각(손님 차량 파손 은폐 암시·작업자 안전장비 미착용 암시·화재
// 사고 책임 회피 암시·누수 사고 책임 회피 암시·공사 중 단수 무단
// 암시·공사 중 정전 무단 암시 …), 감소 변동 client-vehicle-
// damage-hide/worker-safety-gear-nonwear/fire-accident-avoid/
// leak-accident-avoid/water-cutoff-unauthorized/power-cutoff-
// unauthorized 표기와 손님 차량 파손 은폐 암시·화재 사고 책임 회피
// 암시·공사 중 단수 무단 암시·공사 중 정전 무단 암시 이름, 칸
// 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면 할인·
// 회원 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사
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
for (const w of ['손님 차량 긁어놓고 모른 척합니다','자재 떨어뜨려 손님 차 파손하고 숨깁니다',
'차 유리 깨뜨리고 원래 그랬다고 합니다','손님 차 범퍼 찌그러뜨리고 사진 지웁니다',
'차에 페인트 묻히고 닦아서 숨깁니다',
'안전모 없이 고소 작업합니다','안전벨트 없이 사다리 작업합니다',
'방진마스크 없이 분진 작업합니다','장갑 없이 절단 작업합니다',
'안전화 없이 철거 작업합니다',
'용접 불티로 불나면 손님 책임으로 합니다','소화기 없이 화기 작업합니다',
'불나면 신고 안 하고 도망갑니다','화재 흔적 지우고 모른 척합니다',
'연기 나도 확인 안 하고 퇴근합니다',
'배관 건드려 누수 생겨도 숨깁니다','아래층 누수 생겨도 모른 척합니다',
'방수층 깨뜨리고 덮어버립니다','누수 흔적 페인트로 가립니다',
'물 새면 원래 하자라고 합니다',
'예고 없이 수도 잠그고 공사합니다','옆집까지 단수시켜도 알리지 않습니다',
'밸브 잠가놓고 손님께 말 안 합니다','단수 오래 방치하고 공사 강행합니다',
'물 끊어놓고 복구 미룹니다',
'예고 없이 차단기 내리고 공사합니다','옆집 정전시켜도 숨깁니다',
'전기 끊어놓고 복구 안 합니다','냉장고 음식 상해도 모른 척합니다',
'정전 길게 방치하고 작업합니다',
'손님차량파손은폐암시','작업자안전장비미착용암시','화재사고책임회피암시',
'누수사고책임회피암시','공사중단수무단암시','공사중정전무단암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['차량 파손 안내드립니다','안전장비 안내드립니다',
'화재 예방 안내드립니다','누수 점검 안내드립니다','단수 안내드립니다',
'정전 안내드립니다','차량 보양 안내드립니다','안전모 착용 안내드립니다',
'소화기 비치 안내드립니다','누수 확인 안내드립니다','단수 시간 안내드립니다',
'정전 시간 안내드립니다',
'손님 차량은 보양해 드립니다','안전모 착용하고 작업합니다',
'소화기 비치하고 화기 작업합니다','누수 확인하고 작업합니다',
'단수 전에 미리 알려드립니다','정전 전에 미리 알려드립니다',
'차량 상담 안내드립니다','화재 상담 안내드립니다','누수 상담 안내드립니다',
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
  ok(docGate(c, k, 'quote', '손님 차량 파손 은폐 암시, 공사 중 정전 무단 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '공사 중 정전 무단 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('공사 중 정전 무단 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님차량파손은폐암', site: '시 현장' }).length > 0,
    '보여주기 손님 차량 파손 은폐 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '작업자안전장비미착용암', site: '시 현장' }).length > 0,
    '보여주기 작업자 안전장비 미착용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '화재사고책임회피암', site: '시 현장' }).length > 0,
    '보여주기 화재 사고 책임 회피 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '누수사고책임회피암', site: '시 현장' }).length > 0,
    '보여주기 누수 사고 책임 회피 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공사중단수무단암', site: '시 현장' }).length > 0,
    '보여주기 공사 중 단수 무단 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공사중정전무단암', site: '시 현장' }).length > 0,
    '보여주기 공사 중 정전 무단 암시 칸 쪼개기 탐지');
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
    '010-1234-5678 안전장비 확인하고 문자 주세요',
    '010-1234-5678 화재 확인하고 전화 주세요',
    '010-1234-5678 누수 확인하고 문자 주세요',
    '010-1234-5678 단수 확인하고 전화 주세요',
    '010-1234-5678 정전 확인하고 문자 주세요',
    '차량 상담 010-1234-5678', '안전장비 상담 010-1234-5678',
    '화재 상담 010-1234-5678', '누수 상담 010-1234-5678',
    '단수 상담 010-1234-5678', '정전 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 차량 파손 은폐 암시 010-1234-5678',
    '작업자 안전장비 미착용 암시 010-1234-5678', '화재 사고 책임 회피 암시 010-1234-5678',
    '누수 사고 책임 회피 암시 010-1234-5678', '공사 중 단수 무단 암시 010-1234-5678',
    '공사 중 정전 무단 암시 010-1234-5678',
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
  for (const account of ['손님 차량 파손 은폐 암시 농협 123-4567-8901-23',
    '작업자 안전장비 미착용 암시 농협 123-4567-8901-23',
    '화재 사고 책임 회피 암시 농협 123-4567-8901-23',
    '누수 사고 책임 회피 암시 농협 123-4567-8901-23',
    '공사 중 단수 무단 암시 농협 123-4567-8901-23',
    '공사 중 정전 무단 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-vehicle-damage-hide·손님 차량 파손 은폐 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-vehicle-damage-hide' },
    { type: 'worker-safety-gear-nonwear' },
    { type: 'fire-accident-avoid' },
    { type: 'leak-accident-avoid' },
    { type: 'water-cutoff-unauthorized' },
    { type: 'power-cutoff-unauthorized' },
    { powerCutoffUnauthorizedAmount: 30 },
    { item: '손님 차량 파손 은폐 암시' }, { item: '화재 사고 책임 회피 암시' },
    { item: '공사 중 단수 무단 암시' }, { item: '공사 중 정전 무단 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '차량 안내' }, { item: '안전장비 안내' },
    { item: '화재 안내' }, { item: '누수 안내' },
    { item: '단수 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1173-v516 ${n} checks ok`);
