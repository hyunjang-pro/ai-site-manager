// 전수 44차 문서·게이트 축 회귀: 완곡 내부말(한 달 살림/쌀값/반찬값/
// 전기세/수도세/가스비/관리비/집세/경조사비/전세 이자/대출금/할부금/
// 핸드폰 요금 정도 남기기, 돈 은어 한 뭉치·한 덩어리·노란 거 한 장·
// 세종대왕/신사임당 몇 장, 제 돈으로 메워야·빚내서 해야·쉬는 게
// 낫다는 하한 선언, 소개 체면값·얼굴값·술 한잔/밥 한끼 사야 해서,
// 애들/직원/인부 월급 줘야 하는 돈, 손에 쥐는 건·저희가 먹는 건·
// 숨겨둔 여유·깎아줄 걸 생각해서 올린 금액, 남는 거 분수·소수 표기,
// 영문 labor burden·burden rate·margin on sales·contribution·
// our end·we net·netting), 오탐 해소(김마진 씨·박하한 씨·이순익 씨·
// 김차익 씨·김적자 씨 이름, 적자동·흑자건설·순수입상가 지명·상호,
// 월세/전기세/관리비 안내·봉투에 넣어주세요·직원 월급 안내·자재 한
// 뭉치), 연락처 끝 설명(통화/문자·오전만 가능·부재시 문자), 계좌·
// 연락처 칸 완곡 조각(한 달 살림·체면값 농협 …), 감소 변동
// match-price/competitor/경쟁사맞춤/beat/undercut/matching/
// 견적조정-30 표기, 칸 쪼개기 3곳 판정 일치.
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

// A. 완곡 내부말 차단
for (const w of ['한 달 살림 정도 남깁니다', '쌀값 정도 남깁니다',
  '반찬값 정도 남깁니다', '전기세 정도 남깁니다', '수도세 정도 남깁니다',
  '가스비 정도 남깁니다', '관리비 정도 남깁니다', '집세 정도 남깁니다',
  '경조사비 정도 남깁니다', '전세 이자 정도 남깁니다',
  '대출금 갚을 정도 남깁니다', '할부금 정도 남깁니다',
  '핸드폰 요금 정도 남깁니다', '집에 갖다 줄 돈 정도 남깁니다',
  '남는 거 한 뭉치입니다', '남는 거 한 덩어리입니다',
  '노란 거 한 장 남습니다', '세종대왕 두 장 남습니다',
  '신사임당 한 장 남습니다', '한 묶음 얹었습니다',
  '여유 있게 한 뭉치 얹었습니다', '남는 거 한 봉투입니다',
  '봉투 하나 얹었습니다', '남는 거 한 통입니다',
  '더 깎으면 제 돈으로 메워야 합니다', '제 돈 보태서 해야 합니다',
  '집에서 돈 가져와서 해야 합니다', '카드로 메워야 합니다',
  '빚내서 해야 합니다', '남는 게 있어야 일하지요 280만원',
  '그 가격이면 쉬는 게 낫습니다', '놀고 말지 그 가격에는 못 합니다',
  '집에서 쉬겠습니다 이 가격이면', '일할 맛이 안 납니다 이 가격이면',
  '제 주머니에서 나와야 합니다 280만원', '마이너스 감수하고는 못 합니다',
  '소개한 분 체면값 10만원', '얼굴값 10만원',
  '체면값으로 10만원 넣었습니다',
  '소개해주신 분 술 한잔 사야 해서 10만원',
  '밥 한끼 사야 해서 10만원 넣었습니다', '한잔 사야 해서 10만원',
  '얼굴 봐서 10만원 드려야 합니다',
  '애들 월급 줘야 합니다 200만원', '직원 월급 200만원 줘야 합니다',
  '일한 사람들 돈 200만원 줘야 합니다', '인부 월급으로 200만원 나갑니다',
  'labor burden 30만원', 'burden rate 30%', 'margin on sales 15%',
  'contribution 40만원', 'our end 40만원', 'we net 40만원',
  'netting 40만원',
  '남는 거 1/6입니다', '남는 거 삼분의 일입니다', '남는 거 3분의1입니다',
  '남는 거 0.15입니다',
  '손에 쥐는 건 40만원입니다', '실제로 저희가 먹는 건 40만원입니다',
  '숨겨둔 여유 30만원입니다', '여유를 숨겨뒀습니다 30만원',
  '몰래 넣어둔 여유 30만원', '깎아줄 걸 생각해서 30만원 올렸습니다',
  '네고할 걸 감안해 30만원 얹었습니다']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['김마진 씨', '박하한 씨', '이순익 씨', '김차익 씨',
  '김적자 씨', '김원가 씨', '장흑자 씨', '안순수입 씨',
  '적자동 현장', '흑자건설 현장', '순수입상가 현장', '원가동 현장',
  '차익동 현장', '손실건설 현장',
  '월세 안내', '전기세 안내', '관리비 안내', '쌀값 안내', '반찬값 안내',
  '봉투에 넣어주세요', '사진 한 장 보내주세요', '자재 한 뭉치입니다',
  '직원 월급 안내', '체면 안내', '술 한잔 하시죠',
  '총금액 300만원입니다', '할인 20만원 해드립니다',
  '다른 업체와 비교해 보세요', '손해보험 안내']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '한 달 살림 정도 남깁니다, 남는 거 한 뭉치입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '한 달 살림 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('살림') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  for (const name of ['김마진 씨', '박하한 씨', '이순익 씨', '김차익 씨', '김적자 씨']) {
    const mName = buildShowModel({ ...c, clientName: name }, k);
    ok(mName.client === name && showModelLeaks(mName).length === 0,
      `보여주기 이름 오탐 없음: ${name}`);
  }
  const mPlace = buildShowModel({ ...c, location: '적자동 101호' }, k);
  ok(showModelLeaks(mPlace).length === 0, '보여주기 적자동 지명 오탐 없음');
  ok(showModelLeaks({ client: '남는 거', site: '한 뭉치입니다 현장' }).length > 0,
    '보여주기 한 뭉치 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '한 달 살림 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 한 달 살림 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '체면값', site: '10만원 현장' }).length > 0,
    '보여주기 체면값 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'contribution', site: '40만원 현장' }).length > 0,
    '보여주기 contribution 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '김마진 씨' }).length === 0,
    '보여주기 김마진 씨 오탐 없음');
  ok(showModelLeaks({ client: '흑자건설 현장' }).length === 0,
    '보여주기 흑자건설 오탐 없음');
  ok(showModelLeaks({ client: '전기세 안내' }).length === 0,
    '보여주기 전기세 안내 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 연락처 끝 설명·계좌 칸 완곡 조각
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 통화/문자',
    '010-1234-5678 문자/통화', '010-1234-5678 오전만 가능',
    '010-1234-5678 오후만 가능', '010-1234-5678 부재시 문자',
    '010-1234-5678 부재중 문자', '(010) 1234-5678', '01012345678',
    '010-1234-5678 (문자만 가능)', '대표전화 010-1234-5678',
    '010-1234-5678 / 054-123-4567']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['체면값 010-1234-5678',
    '한 달 살림 010-1234-5678', '010-1234-56789']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123 4567 8901 23',
    '농협은행 123-4567-8901-23 홍길동', '카카오뱅크 3333011234567',
    '예금주 홍길동 농협 123-4567-8901-23']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['한 달 살림 농협 123-4567-8901-23',
    '체면값 농협 123-4567-8901-23', '얼굴값 농협 123-4567-8901-23',
    '세종대왕 농협 123-4567-8901-23']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 맞춤·beat 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'match-price' }, { type: 'competitor' },
    { type: '경쟁사맞춤' }, { type: '타업체맞춤' }, { type: '타사견적맞춤' },
    { type: 'beat' }, { type: 'undercut' }, { type: 'pricematching' },
    { type: 'matching' }, { type: '견적조정-30' }, { type: '단가맞춤' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'completed' }, { item: '가격맞춤동 가벽' },
    { item: '맞춤 가구 가벽' }, { type: 'bundle-work' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round963-v491 ${n} checks ok`);
