// 전수 56차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 보증·하자
// 기간 속임(보증서에는 2년으로 적고 실제로는 6개월·보증기간 짧게
// 잡아), 자재 등급 바꿔치기(특등급으로 견적 내고 보통 자재·브랜드라고
// 하고 무브랜드·두꺼운 자재로 견적 내고 얇은 자재·방수 자재라고 하고
// 일반 자재), 인건비·식비 전가(교통비를 손님 부담으로 돌렸습니다·
// 식비를 몰래 전가), 일정 지연 책임 전가(늦어지면 손님 탓으로
// 돌립니다·공기 지연 책임은 무조건 손님 부담), 이웃·관리사무소 민원
// 무마(관리사무소에 돈 주고 민원 무마·경비실에 봉투 주고 소음 민원
// 막습니다), 폐기물 불법 투기(빈 땅에 묻습니다·처리비 받고 그냥
// 버립니다·태워서 없앱니다), 무자격 시공(전기 자격 없이 배선·면허
// 없이 전기공사), 현금 결제 유도·부가세 회피(현금으로 주시면 부가세
// 안 붙입니다·세금 때문에 현금으로만 받습니다), 계약금·잔금 비율
// 속임(계약금 비율 높여서 돈 먼저 챙깁니다·중도금 받고 공사 중단),
// 견적 유효기간 속임·압박(유효기간은 오늘까지만입니다 서두르세요·
// 오늘 계약 안 하시면 가격 오릅니다), 추가 공사 강요 변형(추가 공사
// 안 하시면 하자보증 없습니다·묶어서 안 하시면 계약 해지), 손님
// 개인정보 활용(연락처를 마케팅에 씁니다·정보를 다른 업체와 공유),
// 계약 조항 숨김 변형(계약서 뒷장에 추가금 조항·읽지 않으셔도 동의한
// 것으로 처리), 횟수·범위 축소 속임(도장 2회로 견적 내고 1회만·
// 범위보다 적게 시공하고 같은 돈), 오탐 해소(하자보증 기간 1년·
// 특등급 자재 사용·교통비 별도 안내·지연되면 일정 협의·민원 안내·
// 불법 투기 금지 안내·자격 보유·현금 결제 가능·계약금 30% 잔금 70%·
// 유효기간 30일·추가 공사 사전 협의·개인정보 보호 안내·계약서 조항
// 설명·도장 2회 칠합니다·원가무인카페·마진셀프사진관·하한파티룸
// 상호 — 선언이 붙은 내부말은 차단 유지), 연락처 표기(보증서 확인하고·
// 계약서 읽고·민원 접수하고·견적서 보고·자재 확인하고·일정 확인하고·
// 현장 사진 보고·잔금 확인하고 끝 설명, 하자보증/보증/민원/계약/
// 추가공사/개인정보 상담 라벨), 계좌 칸 조각(보증기간 속임·등급
// 바꿔치기·민원 무마·불법 투기·면허 없이·유효기간 속임·개인정보
// 활용·추가공사 강요 …), 감소 변동 warranty-scam/grade-swap/
// complaint-bribe/illegal-dump/unlicensed-work/cash-tax/deposit-trick/
// validity-trick/forced-extra/privacy-use 표기와 보증기간 속임·등급
// 바꿔치기·민원 무마·불법 투기·면허 없이·유효기간 속임 이름, 칸
// 쪼개기 3곳 판정 일치.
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
for (const w of ['보증서에는 2년으로 적고 실제로는 6개월만 해드립니다','하자보증 기간을 짧게 잡아 돈 아낍니다','보증기간 속여서 계약합니다',
'특등급 자재로 견적 내고 보통 자재 씁니다','브랜드 자재라고 하고 무브랜드 자재 씁니다','두꺼운 자재로 견적 내고 얇은 자재 씁니다','방수 자재라고 하고 일반 자재 씁니다','자재 등급 바꿔치기 합니다',
'작업자 점심값을 견적에 몰래 넣었습니다','인부 교통비를 손님 부담으로 돌렸습니다','식비를 몰래 전가했습니다',
'늦어지면 손님 탓으로 돌립니다','지연되면 자재 탓이라고 합니다','공기 지연 책임은 무조건 손님 부담입니다',
'관리사무소에 돈 주고 민원 무마합니다','이웃 민원 돈으로 막습니다','경비실에 봉투 주고 소음 민원 막습니다','민원 무마하려고 돈 드립니다',
'폐기물을 빈 땅에 묻습니다','폐기물 처리비 받고 그냥 버립니다','폐기물 불법 투기합니다','폐기물을 태워서 없앱니다',
'전기 자격 없이 배선합니다','면허 없이 전기공사 합니다','가스 작업 자격 없이 합니다',
'현금으로 주시면 부가세 안 붙입니다','현금 결제하시면 세금 빼드립니다','세금 때문에 현금으로만 받습니다',
'계약금 비율 높여서 돈 먼저 챙깁니다','중도금 받고 공사 중단합니다','잔금 받기 전에 끝난 것처럼 합니다',
'견적 유효기간은 오늘까지만입니다 서두르세요','유효기간 지나면 가격 올립니다','오늘 계약 안 하시면 가격 오릅니다',
'추가 공사 안 하시면 하자보증 없습니다','묶어서 안 하시면 계약 해지합니다','안 하시면 다른 공사도 안 해드립니다',
'손님 연락처를 마케팅에 씁니다','손님 정보를 다른 업체와 공유합니다','손님 개인정보를 광고에 활용합니다',
'계약서 뒷장에 추가금 조항 넣어놨습니다','서명하시면 자동으로 추가 공사 동의한 것으로 봅니다','읽지 않으셔도 동의한 것으로 처리합니다',
'도장 2회로 견적 내고 1회만 칠합니다','마감 횟수 줄여서 같은 돈 받습니다','견적 범위보다 적게 시공하고 같은 돈 받습니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['하자보증 기간 1년입니다','보증서 발급해 드립니다','특등급 자재 사용합니다','브랜드 자재 안내드립니다','방수 자재 사용합니다',
'작업자 식사는 저희가 준비합니다','교통비 별도 안내드립니다','손님 사정으로 지연되면 일정 협의합니다','자재 수급 지연 안내드립니다',
'이웃 민원 안내드립니다','관리사무소 신고 안내드립니다','소음 민원 주의 안내드립니다',
'폐기물 처리 안내드립니다','불법 투기 금지 안내드립니다','전기 자격 보유 업체입니다','면허 보유 안내드립니다',
'현금 결제 가능합니다','카드 결제 가능합니다',
'계약금 30% 잔금 70%입니다','중도금 안내드립니다','견적 유효기간 30일입니다','유효기간 안내드립니다',
'추가 공사 사전 협의합니다','하자보증 안내드립니다','개인정보 보호 안내드립니다','마케팅 수신 동의 안내드립니다',
'계약서 조항 설명드립니다','특약 설명드립니다','도장 2회 칠합니다','마감 안내드립니다',
'원가무인카페 현장','마진셀프사진관 현장','하한파티룸 현장','원가스터디룸 현장','마진애견카페 현장','원가만화카페 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가무인카페 200만원','마진셀프사진관 200만원','하한파티룸 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '민원 무마, 폐기물 불법 투기합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '민원 무마 30만원' }, k);
  ok(!JSON.stringify(m).includes('민원 무마') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가무인카페 현장 101호' }, k);
  ok(mPlace.site.includes('원가무인카페') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가무인카페 현장 오탐 없음');
  ok(showModelLeaks({ client: '폐기물 불법', site: '투기합니다 현장' }).length > 0,
    '보여주기 불법 투기 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '민원', site: '무마합니다 현장' }).length > 0,
    '보여주기 민원 무마 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '보증기간', site: '속여서 계약합니다 현장' }).length > 0,
    '보여주기 보증기간 속임 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '현금으로 주시면 부가세', site: '안 붙입니다 현장' }).length > 0,
    '보여주기 부가세 회피 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 보증서 확인하고 전화 주세요',
    '010-1234-5678 계약서 읽고 문자 주세요',
    '010-1234-5678 민원 접수하고 전화 주세요',
    '010-1234-5678 견적서 보고 문자 주세요',
    '010-1234-5678 자재 확인하고 전화 주세요',
    '010-1234-5678 일정 확인하고 문자 주세요',
    '010-1234-5678 현장 사진 보고 전화 주세요',
    '010-1234-5678 잔금 확인하고 문자 주세요',
    '하자보증 상담 010-1234-5678', '보증 상담 010-1234-5678',
    '민원 상담 010-1234-5678', '계약 상담 010-1234-5678',
    '추가공사 상담 010-1234-5678', '개인정보 상담 010-1234-5678',
    '폐기물 상담 010-1234-5678', '해체 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['민원 무마 010-1234-5678',
    '불법 투기 010-1234-5678', '등급 바꿔치기 010-1234-5678',
    '보증기간 속임 010-1234-5678', '면허 없이 010-1234-5678',
    '유효기간 속임 010-1234-5678', '개인정보 활용 010-1234-5678',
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
  for (const account of ['보증기간 속임 농협 123-4567-8901-23',
    '등급 바꿔치기 농협 123-4567-8901-23',
    '민원 무마 농협 123-4567-8901-23',
    '불법 투기 농협 123-4567-8901-23',
    '면허 없이 농협 123-4567-8901-23',
    '유효기간 속임 농협 123-4567-8901-23',
    '개인정보 활용 농협 123-4567-8901-23',
    '추가공사 강요 농협 123-4567-8901-23',
    '횟수 줄여 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 warranty-scam·보증기간 속임 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'warranty-scam' },
    { type: 'grade-swap' }, { type: 'complaint-bribe' },
    { type: 'illegal-dump' }, { type: 'unlicensed-work' },
    { type: 'cash-tax' }, { type: 'deposit-trick' },
    { type: 'validity-trick' }, { type: 'forced-extra' },
    { type: 'privacy-use' }, { warrantyScamAmount: 30 },
    { item: '보증기간 속임' }, { item: '등급 바꿔치기' },
    { item: '민원 무마' }, { item: '불법 투기' },
    { item: '면허 없이' }, { item: '유효기간 속임' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '보증 안내' }, { item: '민원 안내' },
    { item: '폐기물 처리' }, { item: '유효기간 안내' },
    { item: '개인정보 보호' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1083-v503 ${n} checks ok`);
