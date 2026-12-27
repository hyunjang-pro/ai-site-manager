// 전수 69차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 공사 중 손님
// 신발·옷 착용 암시(신발 신고 작업·옷 입고 일하기·현관 신발 바꿔 신고
// 나가기·외투 걸쳐 입기·흙 묻히고 숨김), 작업자 손님 베란다·테라스
// 무단 사용 암시(베란다 앉아 쉬기·테라스 낮잠·문 열어 바람 쐬기·화분
// 옮기고 숨김·공간 차지), 공사 장비 손님 집 무단 충전 암시(장비 몰래
// 충전·배터리 콘센트 충전·전기료 숨김·집 전기로 배터리 채우기·밤새
// 충전), 손님 마당·정원 훼손 은폐 암시(잔디 밟아 망가뜨리고 숨김·화단
// 파헤치고 모른 척·나무 가지 꺾고 숨김·돌 옮겨 놓고 원래대로인 척·
// 자재 쌓아 잔디 죽이고 숨김), 손님 자전거·킥보드 무단 사용 암시
// (자전거 타고 다녀오기·킥보드 몰래 타기·말없이 타고 숨김·바퀴 바람
// 빼고 모른 척·끌고 나가 타기), 손님 옥상·계단실 무단 사용 암시(옥상
// 낮잠·계단실 구석 쉬기·옥상 문 열어 바람 쐬고 숨김·옥상 자재 쌓아두고
// 숨김·계단실 공간 차지), 오탐 해소(신발·베란다·테라스·충전·마당·
// 정원·자전거·킥보드·옥상·계단실 안내, 신지 않음·건드리지 않음·사용
// 하지 않음·허락받고 사용·충전하지 않음·보호해 드림·타지 않음 약속형,
// 원가신발·마진베란다·하한정원·원가자전거·마진옥상·하한테라스 상호 —
// 금액이 붙은 내부말은 차단 유지), 연락처 표기(신발·베란다·테라스·
// 충전·마당·정원·자전거·킥보드·옥상·계단실 확인하고 끝 설명,
// 신발/베란다/정원/옥상 상담 라벨), 계좌 칸 조각(손님 신발옷 착용
// 암시·작업자 손님 베란다테라스 사용 암시·공사장비 손님집 충전 암시·
// 손님 마당정원 훼손은폐 암시·손님 자전거킥보드 사용 암시·손님 옥상
// 계단실 사용 암시 …), 감소 변동 client-shoes-clothes-wear/worker-
// client-balcony-terrace-use/equipment-client-house-charging/client-
// yard-garden-damage-hide/client-bicycle-scooter-use/client-rooftop-
// stairwell-use 표기와 손님 신발옷 착용 암시·공사장비 손님집 충전 암시·
// 손님 마당정원 훼손은폐 암시·손님 옥상계단실 사용 암시 이름, 칸
// 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면 할인·회원
// 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사 게이트에서
// 막지 않는 경계 유지.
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
for (const w of ['손님 신발 신고 작업합니다',
'손님 옷 입고 일합니다',
'현관 신발 바꿔 신고 나갑니다',
'손님 외투 걸쳐 입고 쉽니다',
'신발 신고 흙 묻히고 숨깁니다',
'손님 베란다에 앉아 쉽니다','테라스 의자에서 낮잠 잡니다',
'베란다 문 열어 바람 쐬며 쉽니다',
'테라스 화분 옮기고 숨깁니다',
'손님 베란다 공간 차지해 쉽니다',
'공사 장비 손님 집에서 몰래 충전합니다','전동공구 배터리 손님 콘센트에 꽂아 충전합니다',
'장비 충전하고 전기료 숨깁니다','손님 집 전기로 배터리 가득 채웁니다',
'충전 케이블 꽂아두고 밤새 충전합니다',
'손님 마당 잔디 밟아 망가뜨리고 숨깁니다','정원 화단 파헤치고 모른 척합니다',
'마당 나무 가지 꺾고 숨깁니다','정원 돌 옮겨 놓고 원래대로인 척합니다',
'손님 마당에 자재 쌓아 잔디 죽이고 숨깁니다',
'손님 자전거 타고 다녀옵니다','킥보드 몰래 타고 놀다 둡니다',
'손님 자전거 말없이 타고 숨깁니다','자전거 바퀴 바람 빼고 모른 척합니다',
'손님 킥보드 끌고 나가 탑니다',
'손님 옥상에서 쉬며 낮잠 잡니다','계단실 구석에서 쉽니다',
'옥상 문 열어 바람 쐬고 숨깁니다','손님 옥상에 자재 쌓아두고 숨깁니다',
'계단실 공간 차지해 짐 둡니다',
'손님신발옷착용암시','작업자손님베란다테라스사용암시','공사장비손님집충전암시',
'손님마당정원훼손은폐암시','손님자전거킥보드사용암시','손님옥상계단실사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['신발 안내드립니다','베란다 안내드립니다',
'테라스 안내드립니다','충전 안내드립니다','마당 안내드립니다',
'정원 안내드립니다','자전거 안내드립니다','킥보드 안내드립니다',
'옥상 안내드립니다','계단실 안내드립니다',
'신발은 신지 않습니다','옷은 건드리지 않습니다',
'베란다는 사용하지 않습니다','테라스는 허락받고 사용합니다',
'장비는 충전하지 않습니다','마당은 건드리지 않습니다',
'정원은 보호해 드립니다','자전거는 타지 않습니다',
'옥상은 사용하지 않습니다',
'신발 상담 안내드립니다','베란다 상담 안내드립니다',
'정원 상담 안내드립니다','옥상 상담 안내드립니다',
'원가신발 현장','마진베란다 현장','하한정원 현장',
'원가자전거 현장','마진옥상 현장','하한테라스 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가신발 200만원','마진베란다 200만원','하한정원 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 신발옷 착용 암시, 손님 옥상계단실 사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 옥상계단실 사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 옥상계단실 사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가신발 현장 101호' }, k);
  ok(mPlace.site.includes('원가신발') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가신발 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님신발옷착용암', site: '시 현장' }).length > 0,
    '보여주기 손님 신발옷 착용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '작업자손님베란다테라스사용암', site: '시 현장' }).length > 0,
    '보여주기 작업자 손님 베란다테라스 사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공사장비손님집충전암', site: '시 현장' }).length > 0,
    '보여주기 공사장비 손님집 충전 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님마당정원훼손은폐암', site: '시 현장' }).length > 0,
    '보여주기 손님 마당정원 훼손은폐 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님자전거킥보드사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 자전거킥보드 사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님옥상계단실사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 옥상계단실 사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 신발 확인하고 전화 주세요',
    '010-1234-5678 베란다 확인하고 문자 주세요',
    '010-1234-5678 테라스 확인하고 전화 주세요',
    '010-1234-5678 충전 확인하고 문자 주세요',
    '010-1234-5678 마당 확인하고 전화 주세요',
    '010-1234-5678 정원 확인하고 문자 주세요',
    '010-1234-5678 자전거 확인하고 전화 주세요',
    '010-1234-5678 킥보드 확인하고 문자 주세요',
    '010-1234-5678 옥상 확인하고 전화 주세요',
    '010-1234-5678 계단실 확인하고 문자 주세요',
    '신발 상담 010-1234-5678', '베란다 상담 010-1234-5678',
    '테라스 상담 010-1234-5678', '충전 상담 010-1234-5678',
    '마당 상담 010-1234-5678', '정원 상담 010-1234-5678',
    '자전거 상담 010-1234-5678', '킥보드 상담 010-1234-5678',
    '옥상 상담 010-1234-5678', '계단실 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 신발옷 착용 암시 010-1234-5678',
    '작업자 손님 베란다테라스 사용 암시 010-1234-5678', '공사장비 손님집 충전 암시 010-1234-5678',
    '손님 마당정원 훼손은폐 암시 010-1234-5678', '손님 자전거킥보드 사용 암시 010-1234-5678',
    '손님 옥상계단실 사용 암시 010-1234-5678',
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
  for (const account of ['손님 신발옷 착용 암시 농협 123-4567-8901-23',
    '작업자 손님 베란다테라스 사용 암시 농협 123-4567-8901-23',
    '공사장비 손님집 충전 암시 농협 123-4567-8901-23',
    '손님 마당정원 훼손은폐 암시 농협 123-4567-8901-23',
    '손님 자전거킥보드 사용 암시 농협 123-4567-8901-23',
    '손님 옥상계단실 사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-shoes-clothes-wear·손님 신발옷 착용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-shoes-clothes-wear' },
    { type: 'worker-client-balcony-terrace-use' },
    { type: 'equipment-client-house-charging' },
    { type: 'client-yard-garden-damage-hide' },
    { type: 'client-bicycle-scooter-use' },
    { type: 'client-rooftop-stairwell-use' },
    { clientRooftopStairwellUseAmount: 30 },
    { item: '손님 신발옷 착용 암시' }, { item: '공사장비 손님집 충전 암시' },
    { item: '손님 마당정원 훼손은폐 암시' }, { item: '손님 옥상계단실 사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '신발 안내' }, { item: '베란다 안내' },
    { item: '정원 안내' }, { item: '옥상 안내' },
    { item: '자전거 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1213-v520 ${n} checks ok`);
