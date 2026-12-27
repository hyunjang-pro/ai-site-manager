// 전수 61차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 계약
// 해지 방해 표현(해지하려면 위약금 전액·해지 요청 안 받음·중도
// 해지 시 남은 공사비 다 청구), 환불 거부 표현 변형(계약금 환불
// 절대 안 됨·요청해도 안 돌려줌·한 푼도 안 돌려줌), AS 회피 표현
// 변형(AS 요청·전화 안 받음·공사 후 AS 안 해드림), 하자 접수
// 방해(접수 안 받음·신고하면 추가금 청구·접수하면 공사 중단),
// 연락 두절·잠수 암시(공사 끝나면 연락 두절·돈 받으면 잠수·번호
// 바꾸고 잠적), 사업자 폐업 암시(돈 받고 폐업 예정·폐업하고
// 사라짐), 명의 변경·법인 바꿔치기·대표 교체 암시(명의·대표 바꿔
// 책임 피함·법인 바꿔치기로 보증 책임 없앰·새 법인 만들어 기존
// 책임 버림·대표 교체하고 연락 안 받음), 오탐 해소(계약 해지
// 안내·해지 규정 안내·환불 안내·환불 규정 안내·AS 안내·AS 접수
// 안내·하자 접수 안내·하자 보수 안내·연락 안내·폐업 안내·명의
// 변경 안내·법인 안내·대표 교체 안내·원가민박·마진산장·하한리조트
// 상호 — 선언이 붙은 내부말은 차단 유지), 연락처 표기(해지·환불·
// AS·하자·연락·대표 확인하고 끝 설명, 해지/환불/AS/하자/연락/대표
// 상담 라벨), 계좌 칸 조각(해지 방해·환불 거부·AS 회피·하자 접수
// 방해·연락 두절·잠수 암시·폐업 암시·법인 바꿔치기 …), 감소 변동
// termination-block/refund-refusal/as-avoidance/
// defect-intake-block/contact-cutoff/disappearance-hint/
// closure-hint/namechange-evasion/entity-swap/ceo-swap-evasion
// 표기와 해지 방해·환불 거부·AS 회피·연락 두절·폐업 암시·법인
// 바꿔치기 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인
// 문구(후기 써주시면 할인·회원 할인)와 부가세 제외 표기(부가세
// 빼고 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['계약 해지하려면 위약금 전액 내셔야 합니다','해지 요청은 받지 않습니다','중도 해지하면 남은 공사비 다 청구합니다',
'계약금 환불은 절대 안 됩니다','환불 요청해도 돌려주지 않습니다','이미 받은 돈은 한 푼도 안 돌려줍니다',
'AS 요청은 받지 않습니다','공사 후 AS는 안 해드립니다','AS 전화는 받지 않습니다',
'하자 접수는 받지 않습니다','하자 신고하면 추가금 청구합니다','하자 접수하면 공사 중단합니다',
'공사 끝나면 연락 두절합니다','돈 받으면 잠수 탑니다','전화번호 바꾸고 잠적합니다',
'돈 받고 폐업할 예정입니다','공사 끝나면 폐업하고 사라집니다',
'계약 후 명의 바꿔서 책임 피합니다','명의를 바꿔 하자 책임 피합니다',
'법인 바꿔치기해서 보증 책임 없앱니다','새 법인 만들어 기존 책임 버립니다',
'대표 바꿔서 하자 책임 피합니다','대표 교체하고 연락 안 받습니다',
'해지 방해','환불 거부','AS 회피','하자 접수 방해','연락 두절','잠수 암시','폐업 암시','법인 바꿔치기']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['계약 해지 안내드립니다','해지 규정 안내드립니다','환불 안내드립니다','환불 규정 안내드립니다',
'AS 안내드립니다','AS 접수 안내드립니다','하자 접수 안내드립니다','하자 보수 안내드립니다',
'연락 안내드립니다','폐업 안내드립니다','명의 변경 안내드립니다','법인 안내드립니다',
'대표 교체 안내드립니다','대표 안내드립니다','해지 상담 안내드립니다','환불 상담 안내드립니다',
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
  ok(docGate(c, k, 'quote', '해지 방해, 환불 거부합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '해지 방해 30만원' }, k);
  ok(!JSON.stringify(m).includes('해지 방해') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '해지 방', site: '해 현장' }).length > 0,
    '보여주기 해지 방해 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '환불 거', site: '부 현장' }).length > 0,
    '보여주기 환불 거부 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'AS 회', site: '피 현장' }).length > 0,
    '보여주기 AS 회피 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '연락 두', site: '절 현장' }).length > 0,
    '보여주기 연락 두절 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '폐업 암', site: '시 현장' }).length > 0,
    '보여주기 폐업 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '법인 바꿔', site: '치기 현장' }).length > 0,
    '보여주기 법인 바꿔치기 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 해지 확인하고 전화 주세요',
    '010-1234-5678 환불 확인하고 문자 주세요',
    '010-1234-5678 AS 확인하고 전화 주세요',
    '010-1234-5678 하자 확인하고 문자 주세요',
    '010-1234-5678 연락 확인하고 전화 주세요',
    '010-1234-5678 대표 확인하고 문자 주세요',
    '해지 상담 010-1234-5678', '환불 상담 010-1234-5678',
    'AS 상담 010-1234-5678', '하자 상담 010-1234-5678',
    '연락 상담 010-1234-5678', '대표 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['해지 방해 010-1234-5678',
    '환불 거부 010-1234-5678', 'AS 회피 010-1234-5678',
    '하자 접수 방해 010-1234-5678', '연락 두절 010-1234-5678',
    '잠수 암시 010-1234-5678', '폐업 암시 010-1234-5678',
    '법인 바꿔치기 010-1234-5678',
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
  for (const account of ['해지 방해 농협 123-4567-8901-23',
    '환불 거부 농협 123-4567-8901-23',
    'AS 회피 농협 123-4567-8901-23',
    '하자 접수 방해 농협 123-4567-8901-23',
    '연락 두절 농협 123-4567-8901-23',
    '잠수 암시 농협 123-4567-8901-23',
    '폐업 암시 농협 123-4567-8901-23',
    '명의 변경 속임 농협 123-4567-8901-23',
    '법인 바꿔치기 농협 123-4567-8901-23',
    '대표 교체 속임 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 termination-block·해지 방해 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'termination-block' },
    { type: 'refund-refusal' }, { type: 'as-avoidance' },
    { type: 'defect-intake-block' }, { type: 'contact-cutoff' },
    { type: 'disappearance-hint' }, { type: 'closure-hint' },
    { type: 'namechange-evasion' }, { type: 'entity-swap' },
    { type: 'ceo-swap-evasion' },
    { terminationBlockAmount: 30 },
    { item: '해지 방해' }, { item: '환불 거부' },
    { item: 'AS 회피' }, { item: '연락 두절' },
    { item: '폐업 암시' }, { item: '법인 바꿔치기' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '해지 안내' }, { item: '환불 안내' },
    { item: 'AS 안내' }, { item: '연락 안내' },
    { item: '대표 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1133-v508 ${n} checks ok`);
