// 전수 58차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 일정·납기
// 속임 변형(일정 일부러 늦춰 급행비·납기 늦게 잡아 빨리 해주는 척·
// 착공 미뤄 일정 당기는 비용·준공일 속여 연장비), 자재 수급 핑계
// (수급 안 된다고 핑계 비싼 자재·없다고 거짓말 대체 추가금·품절이라고
// 속이고 비싼 교체·입고 늦어진다고 연장비), 날씨 핑계 추가금(날씨
// 안 좋아 추가금·비 온다고 핑계 인건비·더워서 효율 떨어진다고·추워서
// 난방비 명목), 현장 조건 핑계 추가금(조건 나쁘다고 핑계·벽 상태
// 핑계 보수비 부풀림·바닥 안 좋다고 거짓말 미장비·좁다고 운반비),
// 손님 요청인 척 추가(요청하신 것처럼 추가·원하신 걸로 적어놓고·
// 요청인 척 옵션·말씀하신 줄 알고 했다고 속임), 기본 사양 축소 표현
// (사양 낮춰 같은 가격·포함 범위 줄여 같은 돈·표준보다 낮게 같은
// 가격), 마감 품질 기준 속임(기준 낮춰 고급 마감·품질 기준 속이고
// 대충·검수 기준 낮춰 하자 숨김·원래 그런 거라고 속임), 청소·보양
// 생략 암시(청소 원래 안 해드리는 거라고·보양 생략 같은 돈·준공
// 청소 별도 나중에 청구·보양 안 하고 흠집 손님 탓), 안전장비·이웃
// 보상·관리비·공과금·주차비·식대 전가, 소개비·하도급 마진 암시
// (소개비 가격에 녹여·알선비 모르게 포함·하청 마진 몰래), 일용직
// 임금 떼먹기 암시(임금에서 일부 떼고 지급·인부한테 적게 지급),
// 오탐 해소(일정·납기 안내·자재 수급 일정·품절 시 대체 협의·날씨에
// 따라 일정 변경·현장 조건 확인 후 안내·손님 요청 사항 반영·기본
// 사양·포함 범위 안내·마감 품질·검수 기준 안내·준공 청소·보양
// 포함·안전장비 착용·이웃 민원 방지·관리비·공과금·주차·식대 안내·
// 소개비 없음·알선료 받지 않음·협력업체 일정·일용직 임금 지급 안내·
// 원가민박·마진산장·하한리조트 상호 — 선언이 붙은 내부말은 차단
// 유지), 연락처 표기(납기·날씨·현장·사양·마감·청소·보양·안전·
// 관리비·주차 확인하고 끝 설명, 일정/납기/자재/날씨/사양/마감/청소/
// 보양 상담 라벨), 계좌 칸 조각(일정 속임·자재 수급 핑계·날씨 핑계
// 추가금·손님 요청인 척·기본 사양 축소·마감 기준 속임·안전장비
// 전가·임금 떼먹기 …), 감소 변동 schedule-trick/material-excuse/
// weather-excuse/site-excuse/fake-request/spec-downgrade/
// finish-standard-trick/cleaning-skip/protection-skip/safety-transfer/
// neighbor-compensation/utility-transfer/parking-transfer/wage-skim
// 표기와 일정 속임·자재 수급 핑계·날씨 핑계·손님 요청인 척·기본
// 사양 축소·마감 기준 속임 이름, 칸 쪼개기 3곳 판정 일치.
// 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와 부가세
// 제외 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지
// 않는 경계 유지.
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
for (const w of ['일정을 일부러 늦춰서 급행비 받습니다','납기를 늦게 잡아놓고 빨리 해주는 척 추가금 받습니다','착공을 미뤄놓고 일정 당기는 비용 받습니다','준공일을 속여서 연장비 청구합니다',
'자재 수급이 안 된다고 핑계 대고 비싼 자재로 바꿉니다','자재가 없다고 거짓말하고 대체 자재 추가금 받습니다','품절이라고 속이고 더 비싼 걸로 교체합니다','입고가 늦어진다고 핑계로 일정 연장비 받습니다',
'날씨가 안 좋아서 추가금 30만원 받습니다','비 온다고 핑계 대고 인건비 더 청구합니다','더워서 작업 효율 떨어진다고 추가금 받습니다','추워서 난방비 명목으로 돈 더 받습니다',
'현장 조건이 나쁘다고 핑계 대고 추가금 받습니다','벽 상태 핑계로 보수비 부풀립니다','바닥이 안 좋다고 거짓말하고 미장비 더 받습니다','현장 좁다고 핑계로 운반비 더 청구합니다',
'손님이 요청하신 것처럼 추가 작업 넣었습니다','고객님이 원하신 걸로 적어놓고 추가금 받습니다','손님 요청인 척 옵션 넣었습니다','말씀하신 줄 알고 했다고 속입니다',
'기본 사양을 낮춰놓고 같은 가격 받습니다','기본 포함 범위를 줄여놓고 같은 돈 받습니다','기본 사양 축소해서 이익 남깁니다','표준 사양보다 낮게 시공하고 같은 가격입니다',
'마감 기준을 낮게 잡아놓고 고급 마감이라고 합니다','마감 품질 기준 속이고 대충 마감합니다','검수 기준을 낮춰서 하자 숨깁니다','마감 상태 안 좋으면 원래 그런 거라고 속입니다',
'청소는 원래 안 해드리는 거라고 속입니다','보양 작업 생략하고 같은 돈 받습니다','준공 청소는 별도라고 나중에 청구합니다','보양 안 하고 작업해서 흠집 나면 손님 탓합니다',
'안전장비 비용은 손님 부담으로 돌립니다','안전모 안전화 비용을 손님한테 전가합니다','안전관리비를 손님 부담으로 몰래 넣었습니다',
'이웃 보상금은 손님 부담입니다','이웃 민원 보상비를 손님한테 전가합니다','옆집 피해 보상을 손님이 내셔야 합니다',
'관리비를 손님 부담으로 돌립니다','공사 중 전기 수도 요금을 손님한테 전가합니다','공과금을 몰래 견적에 넣었습니다',
'주차비를 손님 부담으로 전가합니다','작업자 식대를 손님한테 청구합니다','주차비 식대 명목으로 추가금 받습니다',
'소개해준 분 몫을 견적에 몰래 넣었습니다','알선비를 손님 모르게 포함했습니다','소개비를 가격에 녹여 넣었습니다',
'하도급 업체한테 싸게 맡기고 차액은 저희가 챙깁니다','하청 마진을 몰래 남깁니다','외주 업체에 적게 주고 남은 돈 챙깁니다',
'일용직 임금에서 일부 떼고 지급합니다','인부 일당에서 수수료 떼어갑니다','작업자 임금 깎아서 저희 몫 챙깁니다','인건비는 손님한테 받고 인부한테는 적게 줍니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['공사 일정 안내드립니다','납기 안내드립니다','자재 수급 일정 안내드립니다','자재 품절 시 대체 자재 협의합니다',
'날씨에 따라 일정이 변경될 수 있습니다','우천 시 작업 일정 협의합니다','현장 조건 확인 후 안내드립니다',
'손님 요청 사항 반영했습니다','고객님 요청으로 추가 작업 진행합니다','기본 사양 안내드립니다','기본 포함 범위 안내드립니다',
'마감 품질 기준 안내드립니다','검수 기준 안내드립니다','준공 청소 포함입니다','보양 작업 포함입니다',
'안전장비 착용하고 작업합니다','안전관리 안내드립니다','이웃 민원 방지 안내드립니다','관리비 안내드립니다','공과금 안내드립니다',
'주차 안내드립니다','식대 안내드립니다','소개비 없습니다','알선료 받지 않습니다','협력업체 일정 안내드립니다','일용직 임금 지급 안내드립니다',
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
  ok(docGate(c, k, 'quote', '일정 속임, 날씨 핑계 추가금 받습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '날씨 핑계 추가금 30만원' }, k);
  ok(!JSON.stringify(m).includes('날씨 핑계') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '일정 속', site: '임 현장' }).length > 0,
    '보여주기 일정 속임 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '자재 수급 핑', site: '계 현장' }).length > 0,
    '보여주기 자재 수급 핑계 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님 요청인', site: '척 현장' }).length > 0,
    '보여주기 손님 요청인 척 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '기본 사양 축', site: '소 현장' }).length > 0,
    '보여주기 기본 사양 축소 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 납기 확인하고 전화 주세요',
    '010-1234-5678 날씨 확인하고 문자 주세요',
    '010-1234-5678 현장 확인하고 전화 주세요',
    '010-1234-5678 사양 확인하고 문자 주세요',
    '010-1234-5678 마감 확인하고 전화 주세요',
    '010-1234-5678 청소 확인하고 문자 주세요',
    '010-1234-5678 보양 확인하고 전화 주세요',
    '010-1234-5678 안전 확인하고 문자 주세요',
    '010-1234-5678 관리비 확인하고 전화 주세요',
    '010-1234-5678 주차 확인하고 문자 주세요',
    '일정 상담 010-1234-5678', '납기 상담 010-1234-5678',
    '자재 상담 010-1234-5678', '날씨 상담 010-1234-5678',
    '사양 상담 010-1234-5678', '마감 상담 010-1234-5678',
    '청소 상담 010-1234-5678', '보양 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['일정 속임 010-1234-5678',
    '자재 수급 핑계 010-1234-5678', '날씨 핑계 추가금 010-1234-5678',
    '손님 요청인 척 010-1234-5678', '기본 사양 축소 010-1234-5678',
    '마감 기준 속임 010-1234-5678', '안전장비 전가 010-1234-5678',
    '임금 떼먹기 010-1234-5678',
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
  for (const account of ['일정 속임 농협 123-4567-8901-23',
    '자재 수급 핑계 농협 123-4567-8901-23',
    '날씨 핑계 추가금 농협 123-4567-8901-23',
    '현장 조건 핑계 농협 123-4567-8901-23',
    '손님 요청인 척 농협 123-4567-8901-23',
    '기본 사양 축소 농협 123-4567-8901-23',
    '마감 기준 속임 농협 123-4567-8901-23',
    '안전장비 전가 농협 123-4567-8901-23',
    '관리비 전가 농협 123-4567-8901-23',
    '임금 떼먹기 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 schedule-trick·일정 속임 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'schedule-trick' },
    { type: 'material-excuse' }, { type: 'weather-excuse' },
    { type: 'site-excuse' }, { type: 'fake-request' },
    { type: 'spec-downgrade' }, { type: 'finish-standard-trick' },
    { type: 'cleaning-skip' }, { type: 'protection-skip' },
    { type: 'safety-transfer' }, { type: 'neighbor-compensation' },
    { type: 'utility-transfer' }, { type: 'parking-transfer' },
    { type: 'wage-skim' },
    { scheduleTrickAmount: 30 },
    { item: '일정 속임' }, { item: '자재 수급 핑계' },
    { item: '날씨 핑계 추가금' }, { item: '손님 요청인 척' },
    { item: '기본 사양 축소' }, { item: '마감 기준 속임' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '일정 안내' }, { item: '자재 안내' },
    { item: '날씨 안내' }, { item: '사양 안내' },
    { item: '마감 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1103-v505 ${n} checks ok`);
