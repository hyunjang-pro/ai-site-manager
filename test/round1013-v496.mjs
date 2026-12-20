// 전수 49차 문서·게이트 축 회귀: 완곡 내부말(취득세/인지세/종부세/
// 유튜브 프리미엄/필라테스 수강료/헬스장 월회비/톨게이트비 정도·
// 만큼·수준 남기기, 순댓국·냉면 한 그릇·만두 한 판·호떡 한 개·
// 아메리카노 한 잔·소주 한 잔·삼겹살 한 인분·치킨 반 마리·피자
// 한 조각 값 음식값 완곡, 한 트럭/한 콘테이너·빨간/보라/갈색
// 지폐·이순신님/세종님/율곡이 몇 장·동전 한 자루·지폐 한 묶음·
// 현금 뭉치 은어, 가게/사업 접어야·빚내야·빚더미·부도·월급도
// 못 준다는 하한 선언·남는 게 마이너스·한 푼도/만원도 못 깎는
// 선언, 프랜차이즈/본점/지점/대리점/총판/주선자/다리 놔준 분 몫,
// 검사 걸릴까 봐 얹은 금액, W금액·two-million won 숫자 표기,
// 원ga/won가 로마자 혼합 표기), 오탐 해소(원가국밥·마진면옥·
// 원가베이커리·마진세탁소·원가치과·마진어린이집·원가대학교 등
// 상호, 마진식당·마진학교·마진마트·마진유치원 시설, 취득세/
// 순댓국 안내, 자재 한 트럭 — 금액이 붙은 상호는 차단 유지),
// 연락처 표기(공사 중에는 문자·현장 끝나면 전화·새벽에는 전화
// 피해·문자 주시면 전화드립니다·소음이 심해 전화 어려워요·퇴근
// 후 전화 주세요 끝 설명), 계좌 칸 완곡 조각(취득세 정도·순댓국
// 한 그릇 값·한 트럭·프랜차이즈 몫·빨간 지폐 농협 …), 감소 변동
// member-price/seasonal-sale/best-price/special-price 표기와
// 가격/단가/총액/견적/금액 할인·서비스/덤/무상 작업·끼워주기·
// 쿠폰/포인트 사용·단골가/세일가/회원가 적용·금액 조정·네고·
// 에누리·깎아주기 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형
// 할인 문구(회원 할인·쿠폰 적용·가격 인하 해드립니다)는 복사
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

// A. 완곡 내부말 차단
for (const w of ['취득세 정도 남깁니다', '인지세 정도 남깁니다',
  '종합부동산세 정도 남깁니다', '종부세 정도 남깁니다',
  '유튜브 프리미엄 정도 남깁니다', '필라테스 수강료 정도 남깁니다',
  '헬스장 월회비 정도 남깁니다', '골프 연습장비 정도 남깁니다',
  '톨게이트비 정도 남깁니다', '취득세만큼 남깁니다',
  '취득세 수준 남깁니다', '취득세 정도만 남깁니다',
  '취득세 낼 정도 남깁니다', '종부세만 남깁니다',
  '남는 거 순댓국 한 그릇 값입니다', '남는 거 냉면 한 그릇 값입니다',
  '남는 거 만두 한 판 값입니다', '남는 거 호떡 한 개 값입니다',
  '남는 거 아메리카노 한 잔 값입니다', '남는 거 소주 한 잔 값입니다',
  '남는 거 삼겹살 한 인분 값입니다', '남는 거 치킨 반 마리 값입니다',
  '남는 거 피자 한 조각 값입니다', '순댓국 한 그릇 값 정도 남깁니다',
  '호떡 한 개 값만큼 남깁니다', '남는 거 순댓국값입니다',
  '남는 거 냉면값입니다',
  '남는 거 한 트럭입니다', '한 트럭 얹었습니다',
  '남는 거 한 콘테이너입니다', '한 트럭만큼 얹었습니다',
  '남는 거 한 트럭분입니다', '빨간 지폐 열 장 남습니다',
  '보라 지폐 열 장 남습니다', '갈색 지폐 열 장 남습니다',
  '빨간 지폐 다섯 장 남습니다', '이순신님 열 장 남습니다',
  '세종님 열 장 남습니다', '율곡이 열 장 남습니다',
  '동전 한 자루 남습니다', '지폐 한 묶음 남습니다',
  '지폐 한 묶음 얹었습니다', '남는 거 현금 뭉치입니다',
  '이 가격이면 가게 접어야 합니다', '이 가격이면 사업 접어야 합니다',
  '이 가격이면 빚내야 합니다', '이 가격이면 빚더미입니다',
  '이 가격이면 부도납니다', '이 가격이면 월급도 못 줍니다',
  '이 가격이면 인건비도 못 줍니다', '이 가격이면 자재비도 못 냅니다',
  '이 가격이면 장비비도 못 냅니다', '이 가격이면 폐기물비도 못 냅니다',
  '가게 접어야 합니다 이 가격이면', '빚내야 합니다 이 가격이면',
  '부도납니다 이 가격이면', '월급도 못 줍니다 이 가격이면',
  '남는 게 마이너스입니다', '깎으면 마이너스입니다',
  '한 푼도 못 깎습니다', '한 푼도 못 내려드립니다',
  '만원도 못 깎습니다', '만원도 못 내려드립니다',
  '프랜차이즈 몫 10만원', '본점 몫 10만원', '지점 몫 10만원',
  '대리점 몫 10만원', '총판 몫 10만원', '주선자 몫 10만원',
  '다리 놔준 분 몫 10만원', '프랜차이즈 몫으로 10만원',
  '검사 걸릴까 봐 30만원 얹었습니다',
  '검사 걸릴까 봐 30만원 넣어놨습니다',
  '업체 제시가 W2,000,000', '업체 제시가 two-million won',
  '원ga 200만원', 'won가 200만원',
  '원가국밥 200만원', '마진국밥 40만원', '원가면옥 200만원',
  '원가베이커리 200만원']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['원가국밥 현장', '마진국밥 현장', '원가찌개 현장',
  '마진찌개 현장', '원가면옥 현장', '마진면옥 현장',
  '원가식당 현장', '마진식당 현장', '원가밥집 현장', '마진밥집 현장',
  '원가주점 현장', '마진주점 현장', '원가포차 현장', '마진포차 현장',
  '원가호프 현장', '마진호프 현장', '원가베이커리 현장',
  '마진베이커리 현장', '원가디저트 현장', '마진디저트 현장',
  '원가브런치 현장', '원가스터디 현장', '마진독서실 현장',
  '원가PC방 현장', '마진피시방 현장', '원가코인 현장',
  '원가세탁소 현장', '마진세탁소 현장', '원가수선집 현장',
  '마진열쇠 현장', '원가공인중개사 현장', '마진중개사 현장',
  '원가법무사 현장', '마진세무사 현장', '원가회계사 현장',
  '원가치과 현장', '마진치과 현장', '원가한의원 현장',
  '마진한의원 현장', '원가동물병원 현장', '원가어린이집 현장',
  '마진어린이집 현장', '원가유치원 현장', '마진유치원 현장',
  '원가초등학교 현장', '마진고등학교 현장', '원가대학교 현장',
  '마진대학교 현장', '마진학교 현장', '마진마트 현장',
  '마진카페 현장', '원가국밥 101호',
  '원가국밥 현장 총금액 300만원입니다',
  '취득세 안내', '종부세 안내', '순댓국 한 그릇 안내',
  '호떡 한 개 드세요', '자재 한 트럭입니다', '자재 한 콘테이너입니다',
  '프랜차이즈 안내', '본점 안내', '검사 안내',
  '총금액 300만원입니다', '업체 제시가 안내',
  '가격 할인 20만원 해드립니다', '단골 할인 20만원 해드립니다',
  '회원 할인 30만원 해드립니다', '쿠폰 적용 30만원 해드립니다',
  '가격 인하 20만원 해드립니다',
  'early bird 30만원 할인 해드립니다',
  'flash sale 30만원 할인 해드립니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '취득세 정도 남깁니다, 남는 거 한 트럭입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '취득세 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('취득세') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가국밥 101호' }, k);
  ok(mPlace.site.includes('원가국밥') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가국밥 상호 오탐 없음');
  ok(showModelLeaks({ client: '취득세 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 취득세 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '순댓국 한 그릇 값', site: '정도 남깁니다 현장' }).length > 0,
    '보여주기 순댓국 값 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '프랜차이즈 몫', site: '10만원 현장' }).length > 0,
    '보여주기 프랜차이즈 몫 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '한 트럭', site: '얹었습니다 현장' }).length > 0,
    '보여주기 한 트럭 칸 쪼개기 탐지');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 연락처 표기·계좌 칸 완곡 조각
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010_1234_5678', '010,1234,5678',
    '010:1234:5678', '010;1234;5678', '010|1234|5678',
    '(010)1234-5678', '[010]1234-5678', '<010-1234-5678>',
    '☏ 010-1234-5678', '✆ 010-1234-5678', '📱 010-1234-5678',
    '010-1234-5678 (사무실)', '010-1234-5678 (휴대폰)',
    '010-1234-5678 내선번호 12', '010-1234-5678 x12',
    '010-1234-5678 공사 중에는 문자 주세요',
    '010-1234-5678 현장 끝나면 전화 주세요',
    '010-1234-5678 공사 끝나면 전화 주세요',
    '010-1234-5678 새벽에는 전화 피해 주세요',
    '010-1234-5678 밤늦게 전화 피해 주세요',
    '010-1234-5678 문자 주시면 전화드립니다',
    '010-1234-5678 소음이 심해 전화 어려워요',
    '010-1234-5678 퇴근 후 전화 주세요',
    '010-1234-5678 카톡으로 주소 보내주세요',
    '010-1234-5678 문자로 사진 보내주세요']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['취득세 정도 010-1234-5678',
    '순댓국 한 그릇 010-1234-5678', '한 트럭 010-1234-5678',
    '프랜차이즈 몫 010-1234-5678', '010_12345_56789',
    '010-abcd-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말·깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협_123-4567-8901-23',
    '농협:123-4567-8901-23', '농협;123-4567-8901-23',
    '(농협)123-4567-8901-23', '<농협 123-4567-8901-23>',
    '🏦농협 123-4567-8901-23', '계좌 농협 123-4567-8901-23',
    '입금계좌 농협 123-4567-8901-23',
    '송금하실 계좌 농협 123-4567-8901-23',
    '농협 123.4567.8901.23', '농협 123/4567/8901/23',
    '농협 123 4567 8901 23', '농협1234567890123']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['취득세 정도 농협 123-4567-8901-23',
    '종부세 정도 농협 123-4567-8901-23',
    '순댓국 한 그릇 값 농협 123-4567-8901-23',
    '호떡 한 개 값 농협 123-4567-8901-23',
    '한 트럭 농협 123-4567-8901-23',
    '프랜차이즈 몫 농협 123-4567-8901-23',
    '본점 몫 농협 123-4567-8901-23',
    '주선자 몫 농협 123-4567-8901-23',
    '빨간 지폐 농협 123-4567-8901-23',
    '이순신님 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 member-price·가격 할인 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'member-price' },
    { type: 'seasonal-sale' }, { type: 'best-price' },
    { type: 'special-price' }, { type: 'price-cut' },
    { type: 'fee-waiver' }, { type: 'loyalty-discount' },
    { item: '가격 할인' }, { item: '단가 할인' },
    { item: '총액 할인' }, { item: '견적 할인' },
    { item: '금액 할인' }, { item: '서비스 작업' },
    { item: '덤 작업' }, { item: '끼워주기' },
    { item: '무상 작업' }, { item: '무료 서비스' },
    { item: '쿠폰 사용' }, { item: '포인트 사용' },
    { item: '단골가 적용' }, { item: '세일가 적용' },
    { item: '회원가 적용' }, { item: '금액 조정' },
    { item: '네고' }, { item: '에누리' },
    { item: '깎아주기' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '국밥동 가벽' }, { item: '면옥동 가벽' },
    { item: '베이커리동 가벽' }, { item: '할인마트 가벽' },
    { item: '쿠폰마트 가벽' }, { item: '네고동 가벽' },
    { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1013-v496 ${n} checks ok`);
