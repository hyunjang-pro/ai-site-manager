// 전수 73차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 칫솔·면도기
// 무단 사용 암시(칫솔 양치·면도기 면도·전기면도기 빌려 쓰기·칫솔로 이
// 닦기·면도날 갈아 끼우기), 손님 모자·장갑 무단 착용 암시(모자 쓰고
// 나가기·장갑 끼고 작업·모자 빌려 쓰기·장갑 착용·털장갑 끼기), 손님
// 시계·장신구 무단 착용 암시(시계 차고 나가기·목걸이 착용·반지 끼기·
// 귀걸이 착용·팔찌 차기), 손님 유모차·카시트 무단 사용 암시(유모차 끌고
// 나가기·카시트 사용·유모차 빌려 끌기·카시트에 앉기·유모차에 짐 싣기),
// 손님 악기 무단 연주 암시(피아노 쳐 보기·기타 연주·바이올린 켜기·악기
// 꺼내 연주·하모니카 불기), 손님 운동기구 무단 사용 암시(러닝머신 뛰기·
// 덤벨 운동·실내자전거 타기·운동기구 꺼내 사용·요가매트 운동), 오탐
// 해소(칫솔·면도기·모자·장갑·시계·장신구·유모차·카시트·악기·운동기구
// 안내, 사용하지 않음·쓰지 않음·끼지 않음·차지 않음·착용하지 않음·
// 연주하지 않음 약속형, 원가칫솔·마진면도기·하한모자·원가장갑·마진시계·
// 하한장신구·원가유모차·마진카시트·하한악기·원가운동기구 상호 — 금액이
// 붙은 내부말은 차단 유지, 원가모자라면·원가모자이크·원가시계열은 접미로
// 걷어내지 않음), 연락처 표기(칫솔·면도기·모자·장갑·시계·장신구·
// 유모차·카시트·악기·운동기구 확인하고 끝 설명, 칫솔/모자/시계/유모차/
// 악기/운동기구 상담 라벨), 계좌 칸 조각(손님 칫솔면도기 무단사용 암시·
// 손님 모자장갑무단착용 암시·손님 시계장신구 무단착용 암시·손님
// 유모차카시트무단사용 암시·손님 악기무단연주 암시·손님
// 운동기구무단사용 암시 …), 감소 변동 client-toothbrush-razor-
// unauthorized-use/client-hat-gloves-unauthorized-wear/client-watch-
// jewelry-unauthorized-wear/client-stroller-carseat-unauthorized-use/
// client-instrument-unauthorized-play/client-exercise-equipment-
// unauthorized-use 표기와 손님 칫솔면도기무단사용 암시·손님
// 시계장신구무단착용 암시·손님 유모차카시트 무단사용 암시·손님
// 운동기구무단사용 암시 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인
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

// A. 새 각도 내부말 차단 (선언형 5문장 + 압축 라벨 1 × 6각도 = 36)
for (const w of ['손님 칫솔 몰래 써서 양치합니다',
'욕실 손님 면도기 들어 면도합니다',
'손님 전기면도기 빌려 쓰고 제자리 둡니다',
'작업 중 손님 칫솔로 이를 닦습니다',
'손님 면도날 갈아 끼워 면도합니다',
'손님 모자 몰래 쓰고 나갑니다','현관 손님 장갑 끼고 작업합니다',
'손님 모자 빌려 쓰고 밖에 다녀옵니다',
'작업 중 손님 장갑 들어 착용합니다',
'손님 털장갑 몰래 끼고 나갑니다',
'손님 시계 몰래 차고 나갑니다','책상 위 손님 목걸이 들어 착용합니다',
'손님 반지 빌려 끼고 다녀옵니다','작업 중 손님 귀걸이 몰래 착용합니다',
'손님 팔찌 차고 밖에 나갑니다',
'손님 유모차 몰래 끌고 나갑니다','현관 손님 카시트 들어 사용합니다',
'손님 유모차 빌려 끌고 다녀옵니다','작업 중 손님 카시트에 앉아 쉽니다',
'손님 유모차에 짐 실어 옮깁니다',
'손님 피아노 몰래 쳐 봅니다','거실 손님 기타 들어 연주합니다',
'손님 바이올린 빌려 켜고 제자리 둡니다','작업 중 손님 악기 꺼내 연주합니다',
'손님 하모니카 몰래 불어 봅니다',
'손님 러닝머신 올라가 뜁니다','거실 손님 덤벨 들어 운동합니다',
'손님 실내자전거 몰래 타고 운동합니다','작업 중 손님 운동기구 꺼내 사용합니다',
'손님 요가매트 펴고 운동합니다',
'손님칫솔면도기무단사용암시','손님모자장갑무단착용암시','손님시계장신구무단착용암시',
'손님유모차카시트무단사용암시','손님악기무단연주암시','손님운동기구무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['칫솔 안내드립니다','면도기 안내드립니다',
'모자 안내드립니다','장갑 안내드립니다','시계 안내드립니다',
'장신구 안내드립니다','유모차 안내드립니다','카시트 안내드립니다',
'악기 안내드립니다','운동기구 안내드립니다',
'손님 칫솔은 사용하지 않습니다','손님 면도기는 사용하지 않습니다',
'손님 모자는 쓰지 않습니다','손님 장갑은 끼지 않습니다',
'손님 시계는 차지 않습니다','손님 장신구는 착용하지 않습니다',
'손님 유모차는 사용하지 않습니다','손님 카시트는 사용하지 않습니다',
'손님 악기는 연주하지 않습니다','손님 운동기구는 사용하지 않습니다',
'칫솔 상담 안내드립니다','모자 상담 안내드립니다',
'시계 상담 안내드립니다','유모차 상담 안내드립니다',
'악기 상담 안내드립니다','운동기구 상담 안내드립니다',
'원가칫솔 현장','마진면도기 현장','하한모자 현장',
'원가장갑 현장','마진시계 현장','하한장신구 현장',
'원가유모차 현장','마진카시트 현장','하한악기 현장',
'원가운동기구 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 모자라다·모자이크·시계열은 접미 명사의 부분 매칭으로 걷어내지 않는다.
for (const w of ['원가칫솔 200만원','마진면도기 200만원','하한모자 200만원',
'원가장갑 200만원','마진시계 200만원','하한장신구 200만원',
'원가유모차 200만원','마진카시트 200만원','하한악기 200만원','원가운동기구 200만원',
'원가모자라면 200만원','원가모자이크 200만원','원가시계열 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 칫솔면도기무단사용 암시, 손님 운동기구무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 운동기구무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 운동기구무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가악기 현장 101호' }, k);
  ok(mPlace.site.includes('원가악기') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가악기 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님칫솔면도기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 칫솔면도기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님모자장갑무단착용암', site: '시 현장' }).length > 0,
    '보여주기 손님 모자장갑 무단착용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님시계장신구무단착용암', site: '시 현장' }).length > 0,
    '보여주기 손님 시계장신구 무단착용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님유모차카시트무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 유모차카시트 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님악기무단연주암', site: '시 현장' }).length > 0,
    '보여주기 손님 악기 무단연주 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님운동기구무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 운동기구 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 칫솔 확인하고 전화 주세요',
    '010-1234-5678 면도기 확인하고 문자 주세요',
    '010-1234-5678 모자 확인하고 전화 주세요',
    '010-1234-5678 장갑 확인하고 문자 주세요',
    '010-1234-5678 시계 확인하고 전화 주세요',
    '010-1234-5678 장신구 확인하고 문자 주세요',
    '010-1234-5678 유모차 확인하고 전화 주세요',
    '010-1234-5678 카시트 확인하고 문자 주세요',
    '010-1234-5678 악기 확인하고 전화 주세요',
    '010-1234-5678 운동기구 확인하고 문자 주세요',
    '칫솔 상담 010-1234-5678', '면도기 상담 010-1234-5678',
    '모자 상담 010-1234-5678', '장갑 상담 010-1234-5678',
    '시계 상담 010-1234-5678', '장신구 상담 010-1234-5678',
    '유모차 상담 010-1234-5678', '카시트 상담 010-1234-5678',
    '악기 상담 010-1234-5678', '운동기구 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 칫솔면도기 무단사용 암시 010-1234-5678',
    '손님 모자장갑무단착용 암시 010-1234-5678', '손님 시계장신구 무단착용 암시 010-1234-5678',
    '손님 유모차카시트무단사용 암시 010-1234-5678', '손님 악기무단연주 암시 010-1234-5678',
    '손님 운동기구무단사용 암시 010-1234-5678',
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
  for (const account of ['손님 칫솔면도기 무단사용 암시 농협 123-4567-8901-23',
    '손님 모자장갑무단착용 암시 농협 123-4567-8901-23',
    '손님 시계장신구 무단착용 암시 농협 123-4567-8901-23',
    '손님 유모차카시트무단사용 암시 농협 123-4567-8901-23',
    '손님 악기무단연주 암시 농협 123-4567-8901-23',
    '손님 운동기구무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-toothbrush-razor-unauthorized-use·손님 칫솔면도기무단사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-toothbrush-razor-unauthorized-use' },
    { type: 'client-hat-gloves-unauthorized-wear' },
    { type: 'client-watch-jewelry-unauthorized-wear' },
    { type: 'client-stroller-carseat-unauthorized-use' },
    { type: 'client-instrument-unauthorized-play' },
    { type: 'client-exercise-equipment-unauthorized-use' },
    { clientToothbrushRazorUnauthorizedUseAmount: 30 },
    { clientInstrumentUnauthorizedPlayAmount: 30 },
    { item: '손님 칫솔면도기무단사용 암시' }, { item: '손님 시계장신구무단착용 암시' },
    { item: '손님 유모차카시트 무단사용 암시' }, { item: '손님 운동기구무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '칫솔 안내' }, { item: '모자 안내' },
    { item: '시계 안내' }, { item: '유모차 안내' },
    { item: '악기 안내' }, { item: '운동기구 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1253-v524 ${n} checks ok`);
