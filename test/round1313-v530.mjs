// 전수 79차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 커피머신
// 무단 사용 암시(원두 갈아 마시기·캡슐 넣어 추출하기·스팀으로 우유
// 데우기·물통 채워 추출하기·에스프레소 뽑기), 손님 토스터 무단 사용
// 암시(식빵 넣어 굽기·손잡이 내려 빵 굽기·베이글 데워 먹기·떡 넣어
// 구워 먹기·크로와상 바삭하게 굽기), 손님 전기포트 무단 사용 암시
// (물 끓여 마시기·스위치 올려 물 끓이기·라면 물 끓이기·물 보충해
// 끓여 두기·뜨거운 물 따라 차 우리기), 손님 선풍기 무단 사용 암시
// (고개 돌려 바람 맞추기·타이머 맞춰 틀어 두기·앞에 앉아 땀 식히기·
// 회전시켜 바람 보내기·틀고 낮잠 자기), 손님 히터 무단 사용 암시
// (앞에 손 녹이기·온도 올려 방 데우기·젖은 장갑 말리기·방향 돌려
// 발 데우기·켜 둔 채 점심 먹기), 손님 제습기 무단 사용 암시(습도
// 낮춰 방 말리기·연속 운전으로 틀어 두기·작업복 습기 빼 두기·
// 배수호스 연결해 물 빼 두기·옷장 앞에 두고 옷 말리기).
// 기존 가전 패턴(67차 전기히터·와이파이, 78차 세탁기 등 몰래/버튼
// 눌러/빌려 쓰기)과 겹치지 않는 새 표현으로 구성했다.
// 오탐 해소(커피머신·토스터·전기포트·선풍기·히터·제습기 안내,
// 사용하지 않음·틀지 않음·켜지 않음 약속형, 원가커피머신·마진토스터·
// 원가전기포트·마진선풍기·원가히터·하한제습기 상호 — 금액이 붙은
// 내부말은 차단 유지, 원가커피머신샵·원가토스터샵·원가전기포트샵·
// 원가선풍기샵·원가히터샵·원가제습기샵은 접미 경계로 통과하되 금액
// 결합은 차단, 기존 원가커피숍·원가가습기 통과 유지, 원가커피·
// 원가머신·원가토스·원가전기·원가포트·원가선풍·원가제습·원가습기는
// 부분 매칭으로 걷어내지 않아 차단, 히터 부분 '히'는 한 음절이라
// 이름+현장 경계와 겹쳐 금액 결합으로만 판정), 연락처 표기
// (커피머신·토스터·전기포트·선풍기·히터·제습기·커피머신샵·토스터샵·
// 전기포트샵·선풍기샵·히터샵·제습기샵 확인하고 끝 설명,
// 커피머신/토스터/전기포트/선풍기/히터/제습기 상담 라벨, 계약
// 확인하고 기존 표기 부분 매칭 없음, 커피·토스·포트·선풍·히·제습
// 확인하고는 부분 매칭으로 걷어내지 않음 — '전기 확인하고'는 기존
// 정상 연락처 끝 설명이라 부분 판정에서 제외), 계좌 칸 조각(손님
// 커피머신 무단사용 암시·손님 토스터무단사용 암시·손님 전기포트
// 무단사용 암시·손님 선풍기무단사용 암시·손님 히터 무단사용 암시·
// 손님 제습기무단사용 암시 …), 감소 변동 client-coffee-machine-
// unauthorized-use/client-toaster-unauthorized-use/client-electric-
// kettle-unauthorized-use/client-fan-unauthorized-use/client-heater-
// unauthorized-use/client-dehumidifier-unauthorized-use 표기와 손님
// 커피머신무단사용 암시 등 한글 이름, 칸 쪼개기 3곳 판정 일치.
// 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와 부가세 제외
// 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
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



// A. 새 각도 내부말 차단 (선언형 5문장 + 압축 라벨 1 × 6각도 = 36)
for (const w of ['손님 커피머신으로 원두 갈아 마십니다','주방 손님 커피머신 캡슐 넣어 추출합니다',
'손님 커피머신 스팀으로 우유 데웁니다','작업 중 손님 커피머신 물통 채워 추출합니다',
'손님 커피머신 잔 받쳐 에스프레소 뽑습니다',
'손님 토스터에 식빵 넣어 굽습니다','주방 손님 토스터 손잡이 내려 빵 굽습니다',
'손님 토스터로 베이글 데워 먹습니다','작업 중 손님 토스터에 떡 넣어 구워 먹습니다',
'손님 토스터 크로와상 넣어 바삭하게 굽습니다',
'손님 전기포트에 물 끓여 마십니다','주방 손님 전기포트 스위치 올려 물 끓입니다',
'손님 전기포트로 라면 물 끓입니다','작업 중 손님 전기포트 물 보충해 끓여 둡니다',
'손님 전기포트 뜨거운 물 따라 차 우립니다',
'손님 선풍기 고개 돌려 얼굴에 바람 맞춥니다','거실 손님 선풍기 타이머 맞춰 틀어 둡니다',
'손님 선풍기 앞에 앉아 땀 식힙니다','작업 중 손님 선풍기 회전시켜 작업장에 바람 보냅니다',
'점심시간 손님 선풍기 틀고 낮잠 잡니다',
'손님 히터 앞에 손 녹입니다','거실 손님 히터 온도 올려 방 데웁니다',
'손님 히터로 젖은 장갑 말립니다','작업 중 손님 히터 방향 돌려 발 데웁니다',
'손님 히터 켜 둔 채 점심 먹습니다',
'손님 제습기 습도 낮춰 방 말립니다','거실 손님 제습기 연속 운전으로 틀어 둡니다',
'손님 제습기로 작업복 습기 빼 둡니다','작업 중 손님 제습기 배수호스 연결해 물 빼 둡니다',
'손님 제습기 옷장 앞에 두고 옷 말립니다',
'손님커피머신무단사용암시','손님토스터무단사용암시','손님전기포트무단사용암시',
'손님선풍기무단사용암시','손님히터무단사용암시','손님제습기무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['커피머신 안내드립니다','토스터 안내드립니다',
'전기포트 안내드립니다','선풍기 안내드립니다','히터 안내드립니다',
'제습기 안내드립니다',
'손님 커피머신은 사용하지 않습니다','손님 토스터는 사용하지 않습니다',
'손님 전기포트는 사용하지 않습니다','손님 선풍기는 틀지 않습니다',
'손님 히터는 켜지 않습니다','손님 제습기는 사용하지 않습니다',
'커피머신 상담 안내드립니다','토스터 상담 안내드립니다',
'전기포트 상담 안내드립니다','선풍기 상담 안내드립니다',
'히터 상담 안내드립니다','제습기 상담 안내드립니다',
'커피머신샵 상담 안내드립니다','토스터샵 상담 안내드립니다',
'전기포트샵 상담 안내드립니다','선풍기샵 상담 안내드립니다',
'히터샵 상담 안내드립니다','제습기샵 상담 안내드립니다',
'원가커피머신 현장','마진토스터 현장','원가전기포트 현장',
'마진선풍기 현장','원가히터 현장','하한제습기 현장',
'원가커피머신샵 현장','원가토스터샵 현장','원가전기포트샵 현장',
'원가선풍기샵 현장','원가히터샵 현장','원가제습기샵 현장',
'원가커피숍 현장','원가가습기 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 커피머신샵·토스터샵·전기포트샵·선풍기샵·히터샵·제습기샵은 접미
// 명사의 부분 매칭으로 걷어내지 않고, 커피·머신·토스·전기·포트·
// 선풍·제습·습기는 부분 매칭으로 걷어내지 않는다. 히터 부분 '히'는
// 한 음절이라 '원가히 현장'이 이름+현장 경계와 겹치므로 금액 결합
// ('원가히 200만원')으로만 부분 매칭 차단을 확인한다.
for (const w of ['원가커피머신 200만원','마진토스터 200만원','원가전기포트 200만원',
'마진선풍기 200만원','원가히터 200만원','하한제습기 200만원',
'원가커피머신샵 200만원','원가토스터샵 200만원','원가전기포트샵 200만원',
'원가선풍기샵 200만원','원가히터샵 200만원','원가제습기샵 200만원',
'원가커피 현장','원가머신 현장','원가토스 현장','원가전기 현장',
'원가포트 현장','원가선풍 현장','원가제습 현장','원가습기 현장',
'원가히 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 커피머신무단사용 암시, 손님 제습기무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 제습기무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 제습기무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가전기포트 현장 101호' }, k);
  ok(mPlace.site.includes('원가전기포트') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가전기포트 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님커피머신무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 커피머신 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님토스터무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 토스터 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님전기포트무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 전기포트 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님선풍기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 선풍기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님히터무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 히터 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님제습기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 제습기 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 커피머신 확인하고 전화 주세요',
    '010-1234-5678 토스터 확인하고 문자 주세요',
    '010-1234-5678 전기포트 확인하고 전화 주세요',
    '010-1234-5678 선풍기 확인하고 문자 주세요',
    '010-1234-5678 히터 확인하고 전화 주세요',
    '010-1234-5678 제습기 확인하고 문자 주세요',
    '010-1234-5678 커피머신샵 확인하고 문자 주세요',
    '010-1234-5678 토스터샵 확인하고 전화 주세요',
    '010-1234-5678 전기포트샵 확인하고 문자 주세요',
    '010-1234-5678 선풍기샵 확인하고 전화 주세요',
    '010-1234-5678 히터샵 확인하고 문자 주세요',
    '010-1234-5678 제습기샵 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '커피머신 상담 010-1234-5678', '토스터 상담 010-1234-5678',
    '전기포트 상담 010-1234-5678', '선풍기 상담 010-1234-5678',
    '히터 상담 010-1234-5678', '제습기 상담 010-1234-5678',
    '커피머신샵 상담 010-1234-5678', '토스터샵 상담 010-1234-5678',
    '전기포트샵 상담 010-1234-5678', '선풍기샵 상담 010-1234-5678',
    '히터샵 상담 010-1234-5678', '제습기샵 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 커피머신 무단사용 암시 010-1234-5678',
    '손님 토스터무단사용 암시 010-1234-5678', '손님 전기포트 무단사용 암시 010-1234-5678',
    '손님 선풍기무단사용 암시 010-1234-5678', '손님 히터 무단사용 암시 010-1234-5678',
    '손님 제습기무단사용 암시 010-1234-5678',
    '010-1234-5678 커피 확인하고 전화 주세요',
    '010-1234-5678 토스 확인하고 문자 주세요',
    '010-1234-5678 포트 확인하고 문자 주세요',
    '010-1234-5678 선풍 확인하고 전화 주세요',
    '010-1234-5678 히 확인하고 문자 주세요',
    '010-1234-5678 제습 확인하고 전화 주세요',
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
  for (const account of ['손님 커피머신 무단사용 암시 농협 123-4567-8901-23',
    '손님 토스터무단사용 암시 농협 123-4567-8901-23',
    '손님 전기포트 무단사용 암시 농협 123-4567-8901-23',
    '손님 선풍기무단사용 암시 농협 123-4567-8901-23',
    '손님 히터 무단사용 암시 농협 123-4567-8901-23',
    '손님 제습기무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 영문 표기·한글 이름 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-coffee-machine-unauthorized-use' },
    { type: 'client-toaster-unauthorized-use' },
    { type: 'client-electric-kettle-unauthorized-use' },
    { type: 'client-fan-unauthorized-use' },
    { type: 'client-heater-unauthorized-use' },
    { type: 'client-dehumidifier-unauthorized-use' },
    { clientCoffeeMachineUnauthorizedUseAmount: 30 },
    { clientToasterUnauthorizedUseAmount: 30 },
    { clientElectricKettleUnauthorizedUseAmount: 30 },
    { clientFanUnauthorizedUseAmount: 30 },
    { clientHeaterUnauthorizedUseAmount: 30 },
    { clientDehumidifierUnauthorizedUseAmount: 30 },
    { item: '손님 커피머신무단사용 암시' }, { item: '손님 토스터무단사용 암시' },
    { item: '손님 전기포트무단사용 암시' }, { item: '손님 선풍기무단사용 암시' },
    { item: '손님 히터무단사용 암시' }, { item: '손님 제습기무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '커피머신 안내' }, { item: '토스터 안내' },
    { item: '전기포트 안내' }, { item: '선풍기 안내' },
    { item: '히터 안내' }, { item: '제습기 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1313-v530 ${n} checks ok`);
