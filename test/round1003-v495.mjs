// 전수 48차 문서·게이트 축 회귀: 완곡 내부말(부가가치세/청약저축/
// 마이너스통장 이자/학자금대출/신용카드 대금/렌탈료/사료값 정도
// 남기기, 떡볶이 한 접시·김밥 한 줄·라면 한 봉지·햄버거 세트·
// 족발 한 상·회 한 접시·막걸리 한 병·맥주 한 캔·붕어빵 한 봉지
// 값 음식값 완곡, 돈 은어 한 자루/한 지갑/한 포대/한 수레·현금/
// 지폐 다발·노란/초록/파란 지폐·세종대왕님/신사임당님/율곡님/
// 퇴계님 몇 장·동전 한 통, 굶어 죽는다·집/차 팔아야·대출/카드
// 돌려막아야·신용불량·폐업 신고·인부들 집에 가라고·장비 반납·
// 사무실 월세/직원 월급 밀린다·빈손으로 집에·손가락 빨아야·
// 길바닥에 나앉아야 한다는 하한 선언, 변호사/세무사/노무사/법무사/
// 건축사/시공사/플랫폼 몫, 비/눈/태풍 올까 봐·자재 늦을까 봐·장비
// 고장날까 봐·인부 안 올까 봐·항의 들어올까 봐·단수/정전 될까 봐·
// 물가/환율/유류비 오를까 봐 얹은 금액, 백분의 십오·KRW·manwon·
// two million won 숫자 표기, 이모지 끼임 표기 우회, 가격/단가/총액/
// 견적/금액 인하·쿠폰/리워드/프로모션/세일/특가/이벤트 적용·포인트/
// 마일리지/적립금/상품권 차감·회원/단골/재계약/소개/첫거래 할인
// (금액 붙은 형태), 영문 early bird·flash sale·bargain·special
// deal·promo code·price protection/adjustment), 오탐 해소(원가분식·
// 마진김밥·원가치킨·마진칼국수·원가냉면·마진설렁탕·원가부대찌개
// 등 음식 상호, 원가터널·원가시청·마진구청 시설, 원가군/원가분식
// 101호 지명·상호, 부가가치세/떡볶이/변호사 안내, 자재 한 자루·
// 한 포대 — 금액이 붙은 상호는 차단 유지), 연락처 표기(점·빗금·
// 가운뎃점·물결 구분, ☎/📞, 내선 괄호·ext., 회의 끝나면·점심
// 먹고·퇴근 후에는·주말에는 전화 어려워요·공휴일에는 문자만·운전
// 끝나면·현장에서는 통화 어려워요·소음이 심해 문자·문자 남기시면
// 전화드립니다·카톡으로 사진/문자로 주소 보내주세요·통화 녹음됩니다
// 끝 설명), 계좌·연락처 칸 완곡 조각(부가가치세 정도·떡볶이 한
// 접시 값·변호사 몫·한 자루·현금 다발 농협 …), 감소 변동 early-bird/
// flash-sale/bargain/special-deal/promo-code/price-protection/
// price-adjustment 표기와 가격 인하·서비스로 해드림·공짜/무료 작업·
// 쿠폰 적용·포인트 차감·회원 할인 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['부가가치세 정도 남깁니다', '건강보험료 정도 남깁니다',
  '고용보험료 정도 남깁니다', '산재보험료 정도 남깁니다',
  '자동차보험료 정도 남깁니다', '실손보험료 정도 남깁니다',
  '청약저축 정도 남깁니다', '주택담보대출 이자 정도 남깁니다',
  '전세자금대출 이자 정도 남깁니다', '마이너스통장 이자 정도 남깁니다',
  '학자금대출 정도 남깁니다', '신용카드 대금 정도 남깁니다',
  '정수기 렌탈료 정도 남깁니다', '비데 렌탈료 정도 남깁니다',
  '공기청정기 렌탈료 정도 남깁니다', '반려견 병원비 정도 남깁니다',
  '사료값 정도 남깁니다', '부가가치세만 남깁니다',
  '건강보험료 낼 정도 남깁니다',
  '남는 거 떡볶이 한 접시 값입니다', '남는 거 김밥 한 줄 값입니다',
  '남는 거 라면 한 봉지 값입니다', '남는 거 햄버거 세트 값입니다',
  '남는 거 족발 한 상 값입니다', '남는 거 회 한 접시 값입니다',
  '남는 거 막걸리 한 병 값입니다', '남는 거 맥주 한 캔 값입니다',
  '남는 거 붕어빵 한 봉지 값입니다', '떡볶이 한 접시 값 정도 남깁니다',
  '남는 거 한 자루입니다', '한 자루 얹었습니다',
  '남는 거 한 지갑입니다', '남는 거 한 포대입니다',
  '한 포대 얹었습니다', '남는 거 현금 다발입니다',
  '현금 다발 얹었습니다', '지폐 다발 얹었습니다',
  '노란 지폐 열 장 남습니다', '초록 지폐 열 장 남습니다',
  '파란 지폐 열 장 남습니다', '세종대왕님 열 장 남습니다',
  '신사임당님 열 장 남습니다', '율곡님 열 장 남습니다',
  '퇴계님 열 장 남습니다', '남는 거 한 수레입니다',
  '한 수레 얹었습니다', '동전 한 통 남습니다',
  '이 가격이면 굶어 죽습니다', '이 가격이면 집 팔아야 합니다',
  '이 가격이면 차 팔아야 합니다', '대출 받아야 합니다 이 가격이면',
  '카드 돌려막아야 합니다 이 가격이면', '신용불량 됩니다 이 가격이면',
  '폐업 신고해야 합니다 이 가격이면',
  '인부들 집에 가라고 해야 합니다 이 가격이면',
  '장비 반납해야 합니다 이 가격이면',
  '사무실 월세도 못 냅니다 이 가격이면',
  '직원들 월급 밀립니다 이 가격이면',
  '빈손으로 집에 가야 합니다 이 가격이면',
  '손가락 빨아야 합니다 이 가격이면',
  '길바닥에 나앉아야 합니다 이 가격이면',
  '변호사 몫 10만원', '세무사 몫 10만원', '노무사 몫 10만원',
  '법무사 몫 10만원', '건축사 몫 10만원', '시공사 몫 10만원',
  '자재업체 몫 10만원', '장비업체 몫 10만원', '폐기물업체 몫 10만원',
  '운송업체 몫 10만원', '플랫폼 몫 10만원',
  '비 올까 봐 30만원 얹었습니다', '눈 올까 봐 30만원 얹었습니다',
  '태풍 올까 봐 30만원 얹었습니다', '자재 늦을까 봐 30만원 얹었습니다',
  '장비 고장날까 봐 30만원 얹었습니다',
  '인부 안 올까 봐 30만원 얹었습니다',
  '이웃 항의 들어올까 봐 30만원 얹었습니다',
  '관리사무소 항의 들어올까 봐 30만원 얹었습니다',
  '단수 될까 봐 30만원 얹었습니다', '정전 될까 봐 30만원 얹었습니다',
  '물가 오를까 봐 30만원 얹었습니다', '환율 오를까 봐 30만원 얹었습니다',
  '유류비 오를까 봐 30만원 얹었습니다',
  '남는 거 십오프로입니다', '남는 거 일오프로입니다',
  '남는 거 백분의 십오입니다', '남는 거 15/100입니다',
  '업체 제시가 2,000,000원', '업체 제시가 2000천원',
  '업체 제시가 20십만원', '업체 제시가 KRW 200만원',
  '업체 제시가 200만KRW', '업체 제시가 200manwon',
  '업체 제시가 two million won',
  '원💰가 200만원', '마💰진 40만원', '원👉가 200만원',
  '원★가 200만원', '원♡가 200만원', 'm💰argin 40만원',
  'mar💰gin 40만원', '원\u200d가 200만원', '원\ufe0f가 200만원',
  '원\u00ad가 200만원', '업체 제시가 2️⃣0️⃣0️⃣만원',
  '원＊가 200만원', '원＃가 200만원', '원～가 200만원',
  '하💰한 200만원', '소💰개비 10만원',
  '서비스로 해드림 30만원', '공짜 작업 30만원', '무료 작업 30만원',
  '원가분식 200만원', '마진분식 40만원', '원가군 200만원',
  '원가시 200만원', '원가교 200만원', '원가터널 200만원',
  '원가섬 200만원', '원가산 200만원']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['원가분식 현장', '마진분식 현장', '하한분식 현장',
  '원가떡볶이 현장', '마진김밥 현장', '원가치킨 현장', '마진피자 현장',
  '하한족발 현장', '마진중국집 현장', '원가일식 현장', '마진양식 현장',
  '원가뷔페 현장', '마진칼국수 현장', '원가냉면 현장', '마진막국수 현장',
  '원가삼계탕 현장', '마진추어탕 현장', '원가해장국 현장',
  '마진순대국 현장', '원가감자탕 현장', '마진설렁탕 현장',
  '원가곰탕 현장', '마진육개장 현장', '원가부대찌개 현장',
  '마진김치찌개 현장', '원가된장찌개 현장',
  '원가군 현장', '마진군 현장', '하한군 현장', '원가시 현장',
  '마진시 현장', '이익시 현장', '원가구 현장', '마진구 현장',
  '원가교 현장', '마진교 현장', '원가터널 현장', '마진터널 현장',
  '원가항 현장', '마진항 현장', '원가섬 현장', '마진섬 현장',
  '원가산 현장', '마진산 현장', '원가봉 현장', '원가분식 101호',
  '원가군 101호', '원가시청 현장', '마진구청 현장',
  '원가분식 현장 총금액 300만원입니다',
  '부가가치세 안내', '건강보험료 안내', '떡볶이 한 접시 안내',
  '김밥 한 줄 드세요', '자재 한 자루입니다', '자재 한 포대입니다',
  '현금 다발 안내', '노란 지폐 안내', '세종대왕님 동상 안내',
  '변호사 안내', '세무사 안내', '비 오면 일정 조정합니다',
  '눈 오면 연락 주세요', '총금액 300만원입니다', '업체 제시가 안내',
  '남는 자재 15개입니다', '가격 인하 안내', '쿠폰 적용 안내',
  '회원 할인 안내', '가격 인하 20만원 해드립니다',
  '회원 할인 30만원 해드립니다', '쿠폰 적용 30만원 해드립니다',
  'early bird 30만원 할인 해드립니다', '총금액 KRW 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '부가가치세 정도 남깁니다, 남는 거 한 자루입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '부가가치세 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('부가가치세') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가분식 101호' }, k);
  ok(mPlace.site.includes('원가분식') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가분식 상호 오탐 없음');
  ok(showModelLeaks({ client: '부가가치세 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 부가가치세 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '떡볶이 한 접시 값', site: '정도 남깁니다 현장' }).length > 0,
    '보여주기 떡볶이 값 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '변호사 몫', site: '10만원 현장' }).length > 0,
    '보여주기 변호사 몫 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '한 자루', site: '얹었습니다 현장' }).length > 0,
    '보여주기 한 자루 칸 쪼개기 탐지');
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
  for (const phone of ['010.1234.5678', '010/1234/5678',
    '010·1234·5678', '010~1234~5678', '[010] 1234-5678',
    '☎ 010-1234-5678', '📞 010-1234-5678', '010-1234-5678 ☎',
    '010-1234-5678 (내선 12)', '010-1234-5678 ext. 12',
    '010-1234-5678 회의 끝나면 전화 주세요',
    '010-1234-5678 점심 먹고 전화 주세요',
    '010-1234-5678 퇴근 후에는 문자 주세요',
    '010-1234-5678 주말에는 전화 어려워요',
    '010-1234-5678 공휴일에는 문자만 주세요',
    '010-1234-5678 새벽에는 문자만 주세요',
    '010-1234-5678 운전 끝나면 연락 주세요',
    '010-1234-5678 현장에서는 통화 어려워요',
    '010-1234-5678 소음이 심해 문자 주세요',
    '010-1234-5678 부재중 전화 남겨주세요',
    '010-1234-5678 문자 남기시면 전화드립니다',
    '010-1234-5678 카톡으로 사진 보내주세요',
    '010-1234-5678 문자로 주소 보내주세요',
    '010-1234-5678 통화 녹음됩니다']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['한 자루 010-1234-5678', '010-12345-56789',
    '02-1234-56789', '1588-12345', '010-abcd-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말·깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협🏦 123-4567-8901-23',
    '계좌번호: 농협 123-4567-8901-23',
    '입금하실 계좌 농협 123-4567-8901-23',
    '송금 계좌 농협 123-4567-8901-23', '[농협] 123-4567-8901-23',
    '농협/123-4567-8901-23', '농협|123-4567-8901-23',
    '농협·123-4567-8901-23', '예금주: 홍길동 농협 123-4567-8901-23',
    '홍길동님 농협 123-4567-8901-23', '우리업체 농협 123-4567-8901-23']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['부가가치세 정도 농협 123-4567-8901-23',
    '청약저축 정도 농협 123-4567-8901-23',
    '떡볶이 한 접시 값 농협 123-4567-8901-23',
    '변호사 몫 농협 123-4567-8901-23',
    '한 자루 농협 123-4567-8901-23', '현금 다발 농협 123-4567-8901-23',
    '농협 123-4567', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 early-bird·가격 인하 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'price-drop' }, { type: 'drop-price' },
    { type: 'loyalty-discount' }, { type: 'member-discount' },
    { type: 'early-bird' }, { type: 'flash-sale' },
    { type: 'bargain' }, { type: 'special-deal' },
    { type: 'promo-code' }, { type: 'discount-code' },
    { type: 'service-credit' }, { type: 'account-credit' },
    { type: 'store-credit' }, { type: 'price-protection' },
    { type: 'price-adjustment' }, { type: 'goodwill-credit' },
    { item: '가격 인하 작업' }, { item: '단가 인하' },
    { item: '총액 인하' }, { item: '견적 인하' }, { item: '금액 인하' },
    { item: '서비스로 해드림' }, { item: '공짜 작업' },
    { item: '무료 작업' }, { item: '쿠폰 적용' },
    { item: '포인트 차감' }, { item: '마일리지 차감' },
    { item: '적립금 차감' }, { item: '상품권 차감' },
    { item: '캐시백 적용' }, { item: '리워드 적용' },
    { item: '프로모션 적용' }, { item: '세일 적용' },
    { item: '특가 적용' }, { item: '이벤트 적용' },
    { item: '회원 할인' }, { item: '단골 할인' },
    { item: '재계약 할인' }, { item: '소개 할인' },
    { item: '첫거래 할인' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: 'add-on' }, { type: 'plus' },
    { type: '추가' }, { type: '증액' }, { type: '상향' },
    { item: '분식동 가벽' }, { item: '터널동 가벽' },
    { item: '시청동 가벽' }, { item: '할인동 가벽' },
    { item: '쿠폰동 가벽' }, { item: '인하동 가벽' },
    { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1003-v495 ${n} checks ok`);
