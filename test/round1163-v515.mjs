// 전수 64차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 공사 중
// 이웃 민원 무마 암시(돈으로 무마·상품권 입막음·몰래 합의금·
// 무시하고 계속·민원 이웃 찾아가 따짐), 관리사무소 신고 회피
// 암시(신고 안 하고 몰래 공사·관리실 허락 없이 시작·점검 오면
// 숨김·신고 서류 없이 진행·인테리어 아닌 척), 주차·엘베 무단
// 사용 암시(남의 자리 주차·주차증 없이 지하주차장·엘베 보양
// 없이 자재 운반·화물용 아닌 엘베로 폐기물·장애인 구역 차량),
// 공용부 자재 적재 암시(복도·계단실 적재·공용 복도 막음·공용부
// 널어둠·비상구 앞 적재), 폐기물 공용부 방치 암시(복도 며칠
// 방치·주차장 쌓아둠·공용부 버려둠·분리 없이 공용 쓰레기장·
// 현관 앞 방치), 소음 시간 위반 암시(새벽 철거 소음·밤늦게
// 해머·주말 아침 일찍 소음·점심시간 소음 계속·규정 무시 작업),
// 오탐 해소(이웃 민원·관리사무소 신고·주차·엘리베이터 사용·
// 공용부 자재 적재 금지·폐기물 처리·소음 시간 안내, 돈으로
// 무마하지 않습니다·신고 없이 공사하지 않습니다·주차하지
// 않습니다·쌓아두지 않습니다·방치하지 않습니다·규정을 지켜
// 작업합니다 약속형, 원가민박·마진산장·하한리조트 상호 — 선언이
// 붙은 내부말은 차단 유지), 연락처 표기(민원·관리사무소·주차·
// 엘리베이터·공용부·폐기물·소음 확인하고 끝 설명, 민원/관리
// 사무소/주차/엘리베이터/공용부/폐기물/소음 상담 라벨), 계좌 칸
// 조각(이웃 민원 무마 암시·관리사무소 신고 회피 암시·주차 엘베
// 무단 사용 암시·공용부 자재 적재 암시·폐기물 공용부 방치 암시·
// 소음 시간 위반 암시 …), 감소 변동 neighbor-complaint-bribe/
// management-office-report-avoid/parking-elevator-unauthorized/
// common-area-material-stack/waste-common-area-abandon/
// noise-hour-violation 표기와 이웃 민원 무마 암시·관리사무소
// 신고 회피 암시·공용부 자재 적재 암시·소음 시간 위반 암시 이름,
// 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면
// 할인·회원 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)
// 는 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['이웃 민원 들어오면 돈으로 무마합니다','이웃이 항의하면 상품권으로 입막음합니다',
'옆집 민원 생기면 몰래 합의금 주고 조용히 합니다','이웃이 시끄럽다고 하면 무시하고 계속합니다',
'민원 넣은 이웃 찾아가 따집니다',
'관리사무소에 신고 안 하고 몰래 공사합니다','관리실 허락 없이 공사 시작합니다',
'관리사무소 점검 오면 작업 숨깁니다','공사 신고 서류 없이 진행합니다',
'관리사무소에는 인테리어 아닌 척합니다',
'주차 등록 없이 남의 자리에 주차합니다','방문 주차증 없이 지하주차장 씁니다',
'엘리베이터 보양 없이 자재 실어 나릅니다','화물용 아닌데 엘베로 폐기물 내립니다',
'장애인 주차구역에 자재 차량 댑니다',
'복도에 자재 쌓아두고 공사합니다','계단실에 자재 적재하고 다닙니다',
'공용 복도 막고 작업합니다','현관 앞 공용부에 자재 널어둡니다',
'비상구 앞에 자재 쌓아둡니다',
'폐기물 복도에 며칠 방치합니다','철거 쓰레기 주차장에 쌓아둡니다',
'공용부에 폐기물 버려두고 갑니다','쓰레기 분리 없이 공용 쓰레기장에 버립니다',
'폐기물 자루 현관 앞에 방치합니다',
'새벽에도 철거 소음 냅니다','밤늦게까지 해머 작업합니다',
'주말 아침 일찍 소음 작업 시작합니다','점심시간에도 소음 공사 계속합니다',
'소음 시간 규정 무시하고 작업합니다',
'이웃민원무마암시','관리사무소신고회피암시','주차엘베무단사용암시',
'공용부자재적재암시','폐기물공용부방치암시','소음시간위반암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['이웃 민원 안내드립니다','관리사무소 신고 안내드립니다',
'주차 안내드립니다','엘리베이터 사용 안내드립니다','공용부 자재 적재 금지 안내드립니다',
'폐기물 처리 안내드립니다','소음 시간 안내드립니다','이웃집 공사 안내드립니다',
'관리사무소 점검 안내드립니다','방문 주차 안내드립니다','비상구 안내드립니다',
'이웃 민원을 돈으로 무마하지 않습니다','관리사무소 신고 없이 공사하지 않습니다',
'주차 등록 없이 주차하지 않습니다','복도에 자재 쌓아두지 않습니다',
'폐기물 방치하지 않습니다','소음 시간 규정을 지켜 작업합니다',
'민원 상담 안내드립니다','주차 상담 안내드립니다','소음 상담 안내드립니다',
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
  ok(docGate(c, k, 'quote', '이웃 민원 무마 암시, 소음 시간 위반 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '소음 시간 위반 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('소음 시간 위반 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '이웃민원무마암', site: '시 현장' }).length > 0,
    '보여주기 이웃 민원 무마 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '관리사무소신고회피암', site: '시 현장' }).length > 0,
    '보여주기 관리사무소 신고 회피 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공용부자재적재암', site: '시 현장' }).length > 0,
    '보여주기 공용부 자재 적재 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '폐기물공용부방치암', site: '시 현장' }).length > 0,
    '보여주기 폐기물 공용부 방치 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '소음시간위반암', site: '시 현장' }).length > 0,
    '보여주기 소음 시간 위반 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 민원 확인하고 전화 주세요',
    '010-1234-5678 관리사무소 확인하고 문자 주세요',
    '010-1234-5678 주차 확인하고 전화 주세요',
    '010-1234-5678 엘리베이터 확인하고 문자 주세요',
    '010-1234-5678 공용부 확인하고 전화 주세요',
    '010-1234-5678 폐기물 확인하고 문자 주세요',
    '010-1234-5678 소음 확인하고 전화 주세요',
    '민원 상담 010-1234-5678', '관리사무소 상담 010-1234-5678',
    '주차 상담 010-1234-5678', '엘리베이터 상담 010-1234-5678',
    '공용부 상담 010-1234-5678', '폐기물 상담 010-1234-5678',
    '소음 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['이웃 민원 무마 암시 010-1234-5678',
    '관리사무소 신고 회피 암시 010-1234-5678', '주차 엘베 무단 사용 암시 010-1234-5678',
    '공용부 자재 적재 암시 010-1234-5678', '폐기물 공용부 방치 암시 010-1234-5678',
    '소음 시간 위반 암시 010-1234-5678',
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
  for (const account of ['이웃 민원 무마 암시 농협 123-4567-8901-23',
    '관리사무소 신고 회피 암시 농협 123-4567-8901-23',
    '주차 엘베 무단 사용 암시 농협 123-4567-8901-23',
    '공용부 자재 적재 암시 농협 123-4567-8901-23',
    '폐기물 공용부 방치 암시 농협 123-4567-8901-23',
    '소음 시간 위반 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 neighbor-complaint-bribe·이웃 민원 무마 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'neighbor-complaint-bribe' },
    { type: 'management-office-report-avoid' },
    { type: 'parking-elevator-unauthorized' },
    { type: 'common-area-material-stack' },
    { type: 'waste-common-area-abandon' },
    { type: 'noise-hour-violation' },
    { noiseHourViolationAmount: 30 },
    { item: '이웃 민원 무마 암시' }, { item: '관리사무소 신고 회피 암시' },
    { item: '공용부 자재 적재 암시' }, { item: '소음 시간 위반 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '민원 안내' }, { item: '주차 안내' },
    { item: '공용부 안내' }, { item: '소음 안내' },
    { item: '폐기물 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1163-v515 ${n} checks ok`);
