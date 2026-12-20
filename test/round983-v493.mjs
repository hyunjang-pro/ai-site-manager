// 전수 46차 문서·게이트 축 회귀: 완곡 내부말(유치원비/어린이집비/
// 교복값/국민연금/재산세/자동차세/주유비/톨비/외식비/장례비 정도
// 남기기, 학원비 낼·대출 갚을·카드값 막을 정도, 돈 은어 율곡이이·
// 퇴계이황 몇 장·한 주먹/한 움큼/한 손/한 가방·노란장/파란장/초록장·
// 두둑히/짭짤하게/쏠쏠하게 남는다는 선언, 알바보다 못하다는·
// 최저임금/시급도 안 나온다는·주휴수당/4대보험/부가세/세금도 못
// 낸다는 하한 선언, 소개 회식/골프 접대/술자리 마련해야 해서,
// 경비실/건물주/임대인/감독관 몫, 뒤탈/하자/민원/변수 생길까 봐 얹은
// 금액, 여지를 남겨둔 금액, 가격 맞춰드린다는 선언, 한할반 표기,
// 영문 sourcing/origination/introducer fee·finder's cut·side
// money·our pocket), 오탐 해소(황목마진·장곡원가 복성 이름,
// 원가호텔·마진모텔·하한펜션·수익캠핑장·이익수영장·손해헬스장·
// 적자골프장·본전주유소·차익세차장·이윤네일샵·흑자꽃집·결손문구점·
// 채산서점·손익빵집·순소득떡집·원가정육점·하한철물점·수익공구상가·
// 마진수산·이익청과 상호, 유치원비/주유비/주차비 안내·율곡이이 동상·
// 벽돌 한 주먹 필요·최저임금 안내·회식 안내·경비실 안내·하자 보수
// 안내), 연락처 끝 설명(방학에만 가능·휴가 중에는 문자 주세요·
// 톡으로 주세요·전화 주시면 됩니다·새벽 전화는 피해 주세요),
// 계좌·연락처 칸 완곡 조각(유치원비 정도·한 주먹·율곡이이·짭짤합니다·
// 경비실 몫·노란장 농협 …), 감소 변동 sweetener/kickback/referral/
// intro-fee·가격 맞춰드림 표기, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['유치원비 정도 남깁니다', '어린이집비 정도 남깁니다',
  '교복값 정도 남깁니다', '국민연금 정도 남깁니다',
  '재산세 정도 남깁니다', '자동차세 정도 남깁니다',
  '주유비 정도 남깁니다', '톨비 정도 남깁니다', '외식비 정도 남깁니다',
  '장례비 정도 남깁니다', '유치원비만 남습니다', '주유비만 남깁니다',
  '애 학원비 낼 정도 남깁니다', '집 대출 갚을 정도 남깁니다',
  '카드값 막을 정도 남깁니다',
  '율곡이이 열 장 남습니다', '퇴계이황 백 장 남습니다',
  '남는 거 한 주먹입니다', '한 주먹 얹었습니다',
  '남는 거 한 움큼입니다', '노란장 두 장 남습니다',
  '파란장 두 장 남습니다', '초록장 두 장 남습니다',
  '남는 거 한 손입니다', '돈 한 손 얹었습니다',
  '남는 거 한 가방입니다', '한 가방 얹었습니다',
  '남는 거 두둑합니다', '두둑히 남습니다',
  '짭짤합니다 이 가격이면', '짭짤하게 남습니다',
  '쏠쏠합니다 이 가격이면', '쏠쏠하게 남습니다',
  '편의점 알바보다 못합니다 이 가격이면',
  '알바 뛰는 게 낫습니다 이 가격이면',
  '최저임금도 안 됩니다 이 가격이면', '시급도 안 나옵니다',
  '주휴수당도 못 챙깁니다', '4대보험도 못 듭니다 이 가격이면',
  '부가세도 못 냅니다 이 가격이면', '세금도 못 냅니다',
  '자재상 외상도 못 갚습니다',
  '집에 가서 자는 게 낫습니다 이 가격이면',
  '노는 게 낫습니다 이 가격이면', '몸만 축납니다 이 가격이면',
  '소개해주신 분 회식 시켜드려야 해서 10만원',
  '골프 접대해야 해서 20만원', '술자리 마련해야 해서 10만원',
  '저녁 대접해야 해서 10만원',
  '경비실 몫 10만원', '건물주 몫 10만원', '임대인 몫 10만원',
  '동네 형 몫 10만원', '사장님 친구 몫 10만원', '감독관 몫 10만원',
  '뒤탈 생길까 봐 30만원 얹었습니다', '하자 생길까 봐 30만원 얹었습니다',
  '민원 생길까 봐 30만원 얹었습니다', '불안해서 30만원 얹었습니다',
  '추가로 뭐 나올까 봐 30만원 얹었습니다',
  '변수 생길까 봐 30만원 얹었습니다',
  'sourcing fee 30만원', 'origination fee 30만원',
  "finder's cut 30만원", 'introducer fee 30만원',
  'side money 30만원', 'our pocket 30만원',
  '남는 거 한할반입니다',
  '깎아줄 여지를 남겨둔 금액 30만원', '협상 여지를 남겨둔 금액 30만원',
  '할인 여지를 남겨둔 금액 30만원', '여지를 남겨둔 금액 30만원',
  '가격에 여지를 둔 금액 30만원', '견적에 여지를 둔 금액 30만원',
  '가격 맞춰드림', '경쟁사 가격 맞춤', '타업체 견적 맞춤']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['황목마진 씨', '장곡원가 씨', '흑자민 사장님',
  '결손희 씨', '채산호 대표', '손익준 고객', '순소득민 씨',
  '원가호텔 현장', '마진모텔 현장', '하한펜션 현장', '수익캠핑장 현장',
  '이익수영장 현장', '손해헬스장 현장', '적자골프장 현장',
  '본전주유소 현장', '차익세차장 현장', '이윤네일샵 현장',
  '흑자꽃집 현장', '결손문구점 현장', '채산서점 현장', '손익빵집 현장',
  '순소득떡집 현장', '원가정육점 현장', '하한철물점 현장',
  '수익공구상가 현장', '마진수산 현장', '이익청과 현장',
  '유치원비 안내', '건강보험료 안내', '주유비 안내', '주차비 안내',
  '톨비 안내', '율곡이이 동상 안내', '벽돌 한 주먹 필요합니다',
  '자재 한 움큼입니다', '알바 모집 안내', '최저임금 안내', '시급 안내',
  '4대보험 안내', '부가세 안내', '회식 안내', '골프장 현장',
  '관리사무소 안내', '경비실 안내', '건물주 안내', '하자 보수 안내',
  '민원 안내', '주차장 현장', '총금액 300만원입니다',
  '공사 기간 3일입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '유치원비 정도 남깁니다, 남는 거 한 주먹입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '유치원비 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('유치원비') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  for (const name of ['황목마진 씨', '장곡원가 씨']) {
    const mName = buildShowModel({ ...c, clientName: name }, k);
    ok(mName.client === name && showModelLeaks(mName).length === 0,
      `보여주기 복성 이름 오탐 없음: ${name}`);
  }
  const mPlace = buildShowModel({ ...c, location: '원가호텔 101호' }, k);
  ok(showModelLeaks(mPlace).length === 0, '보여주기 원가호텔 상호 오탐 없음');
  ok(showModelLeaks({ client: '남는 거', site: '한 주먹입니다 현장' }).length > 0,
    '보여주기 한 주먹 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '유치원비 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 유치원비 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '경비실 몫', site: '10만원 현장' }).length > 0,
    '보여주기 경비실 몫 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'sourcing fee', site: '30만원 현장' }).length > 0,
    '보여주기 sourcing fee 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '주차비 안내' }).length === 0,
    '보여주기 주차비 안내 오탐 없음');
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
  for (const phone of ['010 1234 5678', '+82 10-1234-5678',
    '010.1234.5678', '010/1234/5678', '(010)1234-5678',
    '02-123-4567', '031-123-4567', '070-1234-5678', '0507-1234-5678',
    '1544-1234', '1666-1234',
    '010-1234-5678 방학에만 가능',
    '010-1234-5678 휴가 중에는 문자 주세요',
    '010-1234-5678 운전 중에는 문자 주세요',
    '010-1234-5678 톡으로 주세요', '010-1234-5678 카톡으로 주세요',
    '010-1234-5678 전화 주시면 됩니다',
    '010-1234-5678 새벽 전화는 피해 주세요',
    '010-1234-5678 밤늦게는 피해 주세요']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['유치원비 정도 010-1234-5678',
    '한 주먹 010-1234-5678', '짭짤합니다 010-1234-5678',
    '경비실 몫 010-1234-5678', '010-12345-5678', '1588-123']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['토스뱅크 1000-1234-5678',
    '케이뱅크 100-123-456789', '새마을금고 1234-5678-9012-3',
    '신협 123-456-789012', '우체국 123456-78-901234',
    '홍길동 농협 123-4567-8901-23', '계좌번호 농협 123-4567-8901-23']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['유치원비 정도 농협 123-4567-8901-23',
    '한 주먹 농협 123-4567-8901-23', '율곡이이 농협 123-4567-8901-23',
    '짭짤합니다 농협 123-4567-8901-23',
    '경비실 몫 농협 123-4567-8901-23',
    '노란장 농협 123-4567-8901-23', '농협 123-456']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 sweetener·가격 맞춤 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'sweetener' }, { type: 'kickback' },
    { type: 'referral' }, { type: 'intro-fee' },
    { item: '가격 맞춰드림' }, { item: '경쟁사 가격 맞춤' },
    { reason: '타업체 견적 맞춤' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { item: '할인동 가벽' }, { item: '서비스동 가벽' },
    { item: '덤동 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round983-v493 ${n} checks ok`);
