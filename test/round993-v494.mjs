// 전수 47차 문서·게이트 축 회귀: 완곡 내부말(소득세/양육비/교육비/
// 등록금/리스료/차량할부/휴대폰비/인터넷비/전기료/수도료/가스료 정도
// 남기기, 치킨 한 마리 값·소주 한 병 값·커피 한 잔 값 음식값 완곡,
// 돈 은어 한 뭉텅이/한 봉지/한 상자/한 바가지·돈 다발·빳빳이/세종이/
// 이이 몇 장·만원짜리 몇 장, 시급으로 치면 편의점보다 못하다는·
// 택시비/장비 대여료/폐기물 처리비/자재값도 안 나온다는·쿠팡 알바/
// 배달/대리운전이 더 낫다는 하한 선언, 경리/회계/총무/부동산/설계사/
// 감리/발주처/시행사 몫, 문제/컴플레인/AS 생길까 봐·자재값 오를까 봐
// 얹은 금액, 남는 거 한 자리 프로, 총액/견적/단가 조정·가격 협의·
// 흥정·마일리지/적립금/상품권 사용(금액 붙은 형태), 소개 인사·
// 인사/밥/술/선물 드려야 해서, 영문 envelope/thank-you money·
// hospitality·entertainment·under table·off book·side payment),
// 오탐 해소(원가민박·마진게스트하우스·하한산장·원가리조트·마진풀빌라·
// 하한글램핑장·원가키즈카페·마진스터디카페·원가셀프빨래방·
// 마진코인노래방·원가노래방·마진당구장·원가볼링장·마진사우나·
// 원가찜질방·마진목욕탕·원가이발소·마진안경점·원가슈퍼·마진과일가게·
// 원가국밥집·마진고깃집·원가횟집 상호, 마진읍·원가면·원가대로·
// 수익대로·이익대교 지명, 상호 뒤 101호, 소득세/치킨 값/택시비/경리
// 안내 — 금액이 붙은 상호는 차단 유지), 연락처 표기(+82 (10) 접두,
// 카톡 가능 앞 설명, 수업/식사/출장 중에는·운전 중이라·통화 어려우면·
// 밤 10시 이후에는·점심시간에는 문자 주세요 끝 설명), 계좌·연락처 칸
// 완곡 조각(소득세 정도·치킨 한 마리 값·경리 몫·빳빳이·한 봉지 농협 …),
// 감소 변동 coupon/voucher/cashback/points/mileage/gift-card/
// promotion/sale/clearance/commission/finder-fee/envelope/
// hospitality/under-table 표기와 총액 조정·가격 협의·흥정·끼워 넣기·
// 선물 작업·적립금 사용 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['소득세 정도 남깁니다', '종합소득세 정도 남깁니다',
  '주민세 정도 남깁니다', '양육비 정도 남깁니다', '교육비 정도 남깁니다',
  '등록금 정도 남깁니다', '장비 리스료 정도 남깁니다',
  '차량 할부 정도 남깁니다', '휴대폰비 정도 남깁니다',
  '인터넷비 정도 남깁니다', '구독료 정도 남깁니다',
  '헬스장비 정도 남깁니다', '명절 비용 정도 남깁니다',
  '제사 비용 정도 남깁니다', '김장 비용 정도 남깁니다',
  '전기료 정도 남깁니다', '수도료 정도 남깁니다', '가스료 정도 남깁니다',
  '등록금만 남깁니다', '장비 리스료 낼 정도 남깁니다',
  '차 할부금 갚을 정도 남깁니다',
  '남는 거 치킨 한 마리 값입니다', '남는 거 소주 한 병 값입니다',
  '남는 거 커피 한 잔 값입니다', '남는 거 삼겹살 한 근 값입니다',
  '남는 거 피자 한 판 값입니다', '남는 거 담배 한 갑 값입니다',
  '남는 거 쌀 한 포대 값입니다', '치킨 한 마리 값 정도 남깁니다',
  '소주 한 병 값 정도 남깁니다',
  '남는 거 한 뭉텅이입니다', '한 뭉텅이 얹었습니다',
  '남는 거 한 봉지입니다', '한 봉지 얹었습니다',
  '남는 거 한 상자입니다', '한 상자 얹었습니다',
  '남는 거 돈 다발입니다', '돈 다발 얹었습니다',
  '빳빳이 열 장 남습니다', '빳빳한 거 열 장 남습니다',
  '세종이 열 장 남습니다', '이이 열 장 남습니다',
  '만원짜리 열 장 남습니다', '오만원짜리 두 장 남습니다',
  '남는 거 한 바가지입니다', '한 바가지 얹었습니다',
  '시급으로 치면 편의점보다 못합니다',
  '하루 종일 일해도 택시비도 안 나옵니다',
  '장비 대여료도 못 건집니다', '폐기물 처리비도 안 나옵니다',
  '자재값도 안 나옵니다', '인건비도 못 맞춥니다',
  '월급쟁이보다 못 벌어요 이 가격이면', '쿠팡 알바가 더 벌어요',
  '배달 뛰는 게 더 벌어요 이 가격이면',
  '대리운전이 더 낫습니다 이 가격이면',
  '이 가격이면 남의 일 해주는 겁니다', '이 가격이면 적선하는 겁니다',
  '기부하는 셈입니다 이 가격이면',
  '경리 몫 10만원', '회계 몫 10만원', '총무 몫 10만원',
  '부동산 몫 10만원', '공인중개사 몫 10만원', '설계사 몫 10만원',
  '감리 몫 10만원', '현장대리인 몫 10만원', '발주처 몫 10만원',
  '시행사 몫 10만원', '소개한 부동산 몫 10만원',
  '문제 생길까 봐 30만원 얹었습니다',
  '추가 공사 나올까 봐 30만원 얹었습니다',
  '컴플레인 생길까 봐 30만원 얹었습니다',
  'AS 생길까 봐 30만원 얹었습니다',
  '하자 보수 나올까 봐 30만원 얹었습니다',
  '자재값 오를까 봐 30만원 얹었습니다',
  '인건비 오를까 봐 30만원 얹었습니다',
  '날씨 때문에 30만원 얹었습니다', '혹시나 해서 30만원 얹었습니다',
  '만약을 위해서 30만원 얹었습니다',
  '남는 거 5프로입니다', '남는 거 1/6입니다',
  '업체 제시가 200~250만원', '할인폭 20~30만원',
  '총액 조정 30만원', '견적 조정 30만원', '단가 조정 30만원',
  '가격 협의 30만원', '흥정 30만원', '마일리지 사용 30만원',
  '적립금 사용 30만원', '상품권 사용 30만원',
  '소개 인사 30만원', '인사 드려야 해서 30만원',
  '밥 사드려야 해서 30만원', '술 사드려야 해서 30만원',
  '선물 드려야 해서 30만원', '상품권 드려야 해서 30만원',
  'envelope money 30만원', 'thank you money 30만원',
  'hospitality 30만원', 'entertainment 30만원', 'meal treat 30만원',
  'golf outing 30만원', 'under table 30만원', 'off book 30만원',
  'side payment 30만원', 'cash envelope 30만원',
  'gratitude money 30만원', 'appreciation money 30만원',
  '원가민박 200만원', '마진게스트하우스 40만원', '원가민박200만원',
  '마진읍 40만원', '원가대로 200만원', '이익대교 40만원']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['원가민박 현장', '마진게스트하우스 현장', '하한산장 현장',
  '원가리조트 현장', '마진풀빌라 현장', '하한글램핑장 현장',
  '원가키즈카페 현장', '마진스터디카페 현장', '원가셀프빨래방 현장',
  '마진코인노래방 현장', '원가노래방 현장', '마진당구장 현장',
  '원가볼링장 현장', '마진사우나 현장', '원가찜질방 현장',
  '마진목욕탕 현장', '원가이발소 현장', '마진안경점 현장',
  '원가슈퍼 현장', '마진과일가게 현장', '원가채소가게 현장',
  '마진생선가게 현장', '원가커피숍 현장', '마진찻집 현장',
  '원가국밥집 현장', '마진고깃집 현장', '원가횟집 현장',
  '원가면 현장', '마진읍 101호', '하한면 현장', '수익면 현장',
  '이익읍 현장', '원가대로 101호', '수익대로 현장', '이익대교 현장',
  '원가민박 101호', '원가호텔 101호', '원가 민박 현장',
  '마진 게스트하우스 현장', '원가민박 현장 총금액 300만원입니다',
  '마진게스트하우스 현장 총금액 300만원입니다',
  '소득세 안내', '등록금 안내', '사무실 월세 안내',
  '치킨 한 마리 값 안내', '소주 한 병 안내', '커피 한 잔 드세요',
  '자재 한 봉지입니다', '자재 한 상자입니다',
  '벽돌 한 바가지 필요합니다', '세종이 동상 안내',
  '만원짜리 지폐 안내', '택시비 안내', '장비 대여료 안내',
  '폐기물 처리비 안내', '관리소장 안내', '경리 안내', '부동산 안내',
  '설계사 안내', '감리 안내', '문제 생기면 연락 주세요',
  '추가 공사 안내', '자재값 안내', '총액 조정 안내',
  '적립금 사용 안내', '총금액 300만원입니다', '공사 기간 3일입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '소득세 정도 남깁니다, 남는 거 한 봉지입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '소득세 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('소득세') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 상호 오탐 없음');
  ok(showModelLeaks({ client: '소득세 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 소득세 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '치킨 한 마리 값', site: '정도 남깁니다 현장' }).length > 0,
    '보여주기 치킨 값 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '경리 몫', site: '10만원 현장' }).length > 0,
    '보여주기 경리 몫 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'envelope money', site: '30만원 현장' }).length > 0,
    '보여주기 envelope money 칸 쪼개기 탐지');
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
  for (const phone of ['010–1234–5678', '010—1234—5678',
    '010_1234_5678', '+82 (10) 1234-5678', '0082-10-1234-5678',
    '82-10-1234-5678', '010:1234:5678', '(010) 1234 5678',
    '010-1234-5678 (대표)', '010-1234-5678 (상담 전용)',
    '010-1234-5678 주말에는 문자만 주세요',
    '010-1234-5678 수업 중에는 문자 주세요',
    '010-1234-5678 운전 중이라 문자 주세요',
    '010-1234-5678 통화 어려우면 문자 주세요',
    '010-1234-5678 급하면 전화 주세요',
    '010-1234-5678 밤 10시 이후에는 문자 주세요',
    '010-1234-5678 이른 아침에는 피해 주세요',
    '010-1234-5678 점심시간에는 문자 주세요',
    '010-1234-5678 식사 중에는 문자 주세요',
    '010-1234-5678 출장 중에는 문자 주세요',
    '010-1234-5678 해외 출장 중에는 문자 주세요',
    '카톡 가능 010-1234-5678', '상담 전용 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['빳빳이 010-1234-5678', '010-12345-56789',
    '02-1234-56789', '1588-12345', '010-abcd-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말·깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123 4567 8901 23',
    '농협123-4567-8901-23', '(농협) 123-4567-8901-23',
    '예금주 홍길동 농협 123-4567-8901-23',
    '홍길동(농협) 123-4567-8901-23', '계좌: 농협 123-4567-8901-23',
    '입금계좌 농협 123-4567-8901-23', '농협은행 123-4567-8901-23',
    'NH농협 123-4567-8901-23', 'KB국민 123456-78-901234',
    '신한은행 123-456-789012', '카카오뱅크 3333-12-3456789',
    '산림조합 123-4567-8901-23', '수협 123-456-789012']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['소득세 정도 농협 123-4567-8901-23',
    '등록금 정도 농협 123-4567-8901-23',
    '치킨 한 마리 값 농협 123-4567-8901-23',
    '경리 몫 농협 123-4567-8901-23',
    '빳빳이 농협 123-4567-8901-23', '한 봉지 농협 123-4567-8901-23',
    '농협 123-4567', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 coupon·총액 조정 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'coupon' }, { type: 'voucher' },
    { type: 'cashback' }, { type: 'points' }, { type: 'mileage' },
    { type: 'gift-card' }, { type: 'promotion' }, { type: 'sale' },
    { type: 'clearance' }, { type: 'special-offer' },
    { type: 'price-break' }, { type: 'rate-cut' },
    { type: 'commission' }, { type: 'finder-fee' },
    { type: 'broker-fee' }, { type: 'agent-fee' }, { type: 'envelope' },
    { type: 'hospitality' }, { type: 'entertainment' },
    { type: 'under-table' }, { type: 'off-book' },
    { type: 'side-payment' }, { type: 'gratitude' },
    { type: 'appreciation' },
    { item: '총액 조정' }, { item: '견적 조정' }, { item: '단가 조정' },
    { item: '가격 협의' }, { item: '흥정' }, { item: '끼워 넣기' },
    { item: '선물 작업' }, { item: '마일리지 사용' },
    { item: '적립금 사용' }, { item: '상품권 사용' },
    { item: '접대비' }, { item: '소개 인사' },
    { reason: '접대해야 해서' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: 'add-on' }, { type: 'plus' },
    { type: '추가' }, { type: '증액' }, { type: '상향' },
    { item: '할인동 가벽' }, { item: '서비스동 가벽' },
    { item: '덤동 가벽' }, { item: '선물동 가벽' },
    { item: '쿠폰동 가벽' }, { item: '봉사동 가벽' },
    { item: '접대동 가벽' }, { item: '소개동 가벽' },
    { item: '조정동 가벽' }, { item: '협의동 가벽' },
    { item: '흥정동 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round993-v494 ${n} checks ok`);
