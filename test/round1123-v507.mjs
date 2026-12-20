// 전수 60차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 견적
// 비교 방해 표현(다른 업체 견적 받지 마세요·비교 견적 받으면 가격
// 올려·다른 데 견적 보면 계약 안 함), 타업체 비방 암시(다 사기꾼·
// 전부 날림 공사·도망갈 업체), 계약 서두르기 압박 변형(지금 계약
// 안 하시면 자리 없음·생각할 시간 없이 서명), 오늘만 할인 압박
// 변형(오늘 지나면 할인 취소하고 정가·내일은 무조건 올림), 재고
// 핑계 압박(재고 얼마 안 남았다고 속이고 서두르게), 자재 가격·
// 인건비 인상 핑계, 환율 핑계, 계절 성수기 핑계, 손님 사정 이용
// 암시(급한 사정 알고 가격 올려·입주 날짜 급한 거 알고 비싸게),
// 약자 대상 차별 변형·고령·장애인 대상 속임 암시(혼자 사는 분·
// 여성 고객·어르신·장애인 고객이라 비싸게/추가금·나이 많으신 분
// 속여서 계약), 오탐 해소(다른 업체와 비교해 보세요·타업체 견적도
// 받아보세요·천천히 생각하고 결정·계약 일정 안내·할인 기간 안내·
// 자재 재고 확인 안내·자재 가격 변동 안내·인건비 안내·환율 변동
// 안내·성수기 일정 안내·손님 사정 맞춰 일정 조정·어르신 배려
// 안내·장애인 편의 안내·어르신/장애인/여성 고객 할인 안내·원가민박·
// 마진산장·하한리조트 상호 — 선언이 붙은 내부말은 차단 유지),
// 연락처 표기(비교·타업체·재고·환율·성수기·어르신·계약 확인하고
// 끝 설명, 비교/타업체/재고/환율/성수기/어르신 상담 라벨), 계좌 칸
// 조각(비교 방해·타업체 비방·계약 압박·재고 핑계·환율 핑계·성수기
// 핑계·손님 사정 이용·어르신 속임 …), 감소 변동 compare-block/
// competitor-bash/contract-pressure/today-only-pressure/
// stock-excuse/material-price-excuse/labor-price-excuse/
// exchange-rate-excuse/peak-season-excuse/
// client-circumstance-use/vulnerable-target 표기와 비교 방해·
// 타업체 비방·계약 압박·재고 핑계·환율 핑계·손님 사정 이용 이름,
// 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면
// 할인·회원 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는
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
for (const w of ['다른 업체 견적 받지 마세요','타업체 견적 비교하지 마세요','비교 견적 받으면 가격 올려드립니다','다른 데 견적 보면 계약 안 합니다',
'다른 업체는 다 사기꾼입니다','타업체는 전부 날림 공사합니다','저쪽 업체는 도망갈 업체입니다',
'지금 바로 계약 안 하시면 자리 없습니다','오늘 계약 안 하면 내일부터 가격 올립니다','생각할 시간 없이 지금 서명하세요',
'오늘 지나면 할인 취소하고 정가 받습니다','오늘만 할인하고 내일은 무조건 올립니다',
'재고 얼마 안 남았다고 속이고 계약 서두르게 합니다','재고 핑계로 계약 압박합니다',
'자재값 오른다고 속이고 지금 계약하게 합니다','자재 가격 인상 핑계로 추가금 받습니다',
'인건비 오른다고 핑계 대고 가격 올립니다','인건비 인상 핑계로 추가금 받습니다',
'환율 핑계로 수입 자재값 부풀립니다','환율 오른다고 속이고 추가금 받습니다',
'성수기 핑계로 가격 부풀립니다','성수기라 비싸다고 속이고 할증 붙입니다',
'손님 급한 사정 알고 가격 올립니다','입주 날짜 급한 거 알고 비싸게 받습니다','손님 사정 이용해 추가금 받습니다',
'혼자 사는 분이라 비싸게 받습니다','여성 고객이라 가격 더 받습니다',
'어르신이라 잘 모르실 거라 비싸게 받습니다','장애인 고객이라 추가금 붙입니다','나이 많으신 분 속여서 계약합니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['다른 업체와 비교해 보세요','타업체 견적도 받아보세요','천천히 생각하고 결정하세요',
'계약 일정 안내드립니다','할인 기간 안내드립니다','자재 재고 확인 안내드립니다','자재 가격 변동 안내드립니다',
'인건비 안내드립니다','환율 변동 안내드립니다','성수기 일정 안내드립니다',
'손님 사정 맞춰 일정 조정해드립니다','어르신 배려 안내드립니다','장애인 편의 안내드립니다',
'비교 견적 안내드립니다','오늘 할인 안내드립니다','서명 일정 안내드립니다',
'어르신 할인 안내드립니다','장애인 할인 안내드립니다','여성 고객 할인 안내드립니다',
'재고 안내드립니다','환율 안내드립니다',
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
  ok(docGate(c, k, 'quote', '비교 방해, 타업체 비방합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '비교 방해 30만원' }, k);
  ok(!JSON.stringify(m).includes('비교 방해') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '비교 방', site: '해 현장' }).length > 0,
    '보여주기 비교 방해 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '타업체 비', site: '방 현장' }).length > 0,
    '보여주기 타업체 비방 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '계약 압', site: '박 현장' }).length > 0,
    '보여주기 계약 압박 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '재고 핑', site: '계 현장' }).length > 0,
    '보여주기 재고 핑계 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '환율 핑', site: '계 현장' }).length > 0,
    '보여주기 환율 핑계 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님 사정 이', site: '용 현장' }).length > 0,
    '보여주기 손님 사정 이용 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 비교 확인하고 전화 주세요',
    '010-1234-5678 타업체 확인하고 문자 주세요',
    '010-1234-5678 재고 확인하고 전화 주세요',
    '010-1234-5678 환율 확인하고 문자 주세요',
    '010-1234-5678 성수기 확인하고 전화 주세요',
    '010-1234-5678 어르신 확인하고 문자 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '비교 상담 010-1234-5678', '타업체 상담 010-1234-5678',
    '재고 상담 010-1234-5678', '환율 상담 010-1234-5678',
    '성수기 상담 010-1234-5678', '어르신 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['비교 방해 010-1234-5678',
    '타업체 비방 010-1234-5678', '계약 압박 010-1234-5678',
    '오늘만 할인 압박 010-1234-5678', '재고 핑계 010-1234-5678',
    '환율 핑계 010-1234-5678', '성수기 핑계 010-1234-5678',
    '손님 사정 이용 010-1234-5678', '어르신 속임 010-1234-5678',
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
  for (const account of ['비교 방해 농협 123-4567-8901-23',
    '타업체 비방 농협 123-4567-8901-23',
    '계약 압박 농협 123-4567-8901-23',
    '오늘만 할인 압박 농협 123-4567-8901-23',
    '재고 핑계 농협 123-4567-8901-23',
    '자재값 인상 핑계 농협 123-4567-8901-23',
    '인건비 인상 핑계 농협 123-4567-8901-23',
    '환율 핑계 농협 123-4567-8901-23',
    '성수기 핑계 농협 123-4567-8901-23',
    '손님 사정 이용 농협 123-4567-8901-23',
    '어르신 속임 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 compare-block·비교 방해 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'compare-block' },
    { type: 'competitor-bash' }, { type: 'contract-pressure' },
    { type: 'today-only-pressure' }, { type: 'stock-excuse' },
    { type: 'material-price-excuse' }, { type: 'labor-price-excuse' },
    { type: 'exchange-rate-excuse' }, { type: 'peak-season-excuse' },
    { type: 'client-circumstance-use' }, { type: 'vulnerable-target' },
    { compareBlockAmount: 30 },
    { item: '비교 방해' }, { item: '타업체 비방' },
    { item: '계약 압박' }, { item: '재고 핑계' },
    { item: '환율 핑계' }, { item: '손님 사정 이용' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '비교 안내' }, { item: '타업체 안내' },
    { item: '재고 안내' }, { item: '환율 안내' },
    { item: '성수기 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1123-v507 ${n} checks ok`);
