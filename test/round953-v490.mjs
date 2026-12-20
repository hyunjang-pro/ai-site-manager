// 전수 43차 문서·게이트 축 회귀: 완곡 내부말(월세/공과금/카드값/적금/
// 보험료/학원비/병원비/차비 정도·만 남기기, 먹고살 정도·입에 풀칠,
// 돈 은어 한 장, 1원도 못 뺀다는·이 가격 아니면 안 한다는·차라리
// 안 하고 말겠다는 하한 선언, 마이너스/빨간불만 안 나면, 소개
// 인사값·인사치레·고맙다는 표시, 팀 몫·팀한테 줘야 하는 돈, 가져가는
// 건·비상 몫·혹시나 싶어 얹은 금액, 영문 uplift·risk premium·
// profit/margin element·loaded/charge-out rate·grossed up·
// built-in cushion), 오탐 해소(장흑자 씨·김원가 씨·김흑자민 사장님
// 이름, 월세 안내·인사값 안내·사진 한 장·다른 업체 비교),
// 연락처 끝 설명(평일 9시-6시 가능·연락은 …로·회의 중 제외·운전/
// 작업/통화 중에는 문자·대표 김철수), 계좌 칸 완곡 조각(월세 정도·
// 남는 거 한 장·인사값 농협 …), 감소 변동 price-match/matched/
// loyalty/bundle/가격맞춤/차액정산 표기, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['월세 정도 남깁니다', '공과금 정도 남깁니다',
  '대출 이자 정도 남깁니다', '카드값 정도 남깁니다', '적금 정도 남깁니다',
  '보험료 정도 남깁니다', '학원비 정도 남깁니다', '병원비 정도 남깁니다',
  '월세만 남깁니다 40만원', '차비 정도만 남깁니다',
  '남는 건 월세 낼 정도입니다', '겨우 월세 낼 정도 남습니다',
  '생활비 벌 정도만 남습니다', '먹고살 정도만 남깁니다',
  '겨우 먹고살 정도입니다', '입에 풀칠할 정도만 남습니다',
  '남는 거 한 장입니다', '챙기는 거 두 장입니다',
  '여유 있게 한 장 얹었습니다', '혹시 몰라 한 장 더 얹었습니다',
  '안전하게 한 장 더 잡았습니다', '소개한 분께 한 장 드려야 합니다',
  '업체에 두 장 넘겨야 합니다', '한 장은 남아야 합니다',
  '여기서 1원도 못 뺍니다', '단돈 만원도 못 깎습니다',
  '10원 한 장 못 내립니다', '이 가격 아니면 안 합니다',
  '280만원 아래면 안 하느니만 못합니다',
  '차라리 안 하고 말겠습니다 280만원 아래면',
  '일 안 받는 게 낫습니다 이 가격이면', '견적 접겠습니다 280만원 아래면',
  '다른 업체 알아보세요 이 가격 아니면',
  '마이너스만 안 나면 됩니다 280만원', '빨간불만 안 들어오면 됩니다 280만원',
  '장부상 0만 맞추면 됩니다 280만원',
  '소개해주신 분께 인사해야 해서 10만원', '인사치레로 10만원',
  '인사값 10만원', '고맙다는 표시로 10만원',
  '표시해야 해서 10만원 넣었습니다', '소개해주신 분께 한턱 내야 해서 10만원',
  '팀한테 200만원 줘야 합니다', '인부들한테 나갈 게 100만원',
  '작업팀에 200만원 떨어집니다', '인력팀 몫 100만원', '팀 몫으로 200만원',
  'uplift is 15%', 'risk premium 30만원', 'profit element 40만원',
  'margin element 40만원', 'loaded rate 30만원', 'charge-out rate 30만원',
  'grossed up price 300만원', 'built-in cushion 30만원', 'price uplift 15%',
  '저희가 가져가는 건 40만원입니다', '손님 돈에서 저희한테 오는 건 40만원',
  '견적에 녹여둔 비상 몫 30만원', '비상 몫으로 30만원 넣어뒀습니다',
  '혹시나 싶어 30만원 더 얹었습니다', '만약을 대비해 30만원 얹었습니다']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['장흑자 씨', '장흑자 님', '장흑자 고객', '장흑자 대표',
  '장흑자 사장', '안순수입 씨', '김원가 씨', '김흑자민 사장님',
  '박결손희 대표님', '황채산민 고객님', '안순수입민 사장님',
  '서손익민 선생님', '흑자동 현장', '결손마을 현장', '채산아파트 현장',
  '순수입상가 현장', '생활비인테리어', '월급철거 현장', '월세 안내',
  '공과금 안내', '인사말씀 드립니다', '인사값 안내', '한 장 안내문 드립니다',
  '사진 한 장 보내주세요', '견적서 한 장 드립니다',
  '다른 업체와 비교해 보세요', '손해보험 안내', '마이너스 통장 안내',
  '빨간불 신호 안내', '총금액 300만원입니다', '할인 20만원 해드립니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '월세 정도 남깁니다, 남는 거 한 장입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '월세 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('월세') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '장흑자 씨' }, k);
  ok(mName.client === '장흑자 씨' && showModelLeaks(mName).length === 0,
    '보여주기 이름 오탐 없음');
  const mName2 = buildShowModel({ ...c, clientName: '김흑자민 사장님' }, k);
  ok(mName2.client === '김흑자민 사장님' && showModelLeaks(mName2).length === 0,
    '보여주기 김흑자민 이름 오탐 없음');
  ok(showModelLeaks({ client: '남는 거', site: '한 장입니다 현장' }).length > 0,
    '보여주기 한 장 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '월세 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 월세 정도 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '인사값', site: '10만원 현장' }).length > 0,
    '보여주기 인사값 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'uplift', site: 'is 15% 현장' }).length > 0,
    '보여주기 uplift 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '장흑자 씨' }).length === 0,
    '보여주기 장흑자 씨 오탐 없음');
  ok(showModelLeaks({ client: '김원가 씨' }).length === 0,
    '보여주기 김원가 씨 오탐 없음');
  ok(showModelLeaks({ client: '월세 안내' }).length === 0,
    '보여주기 월세 안내 오탐 없음');
  ok(showModelLeaks({ client: '인사값 안내' }).length === 0,
    '보여주기 인사값 안내 오탐 없음');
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
  for (const phone of ['010-1234-5678 (문자 가능)',
    '010-1234-5678 문자/통화 가능', '010-1234-5678 평일 9시-6시 가능',
    '010-1234-5678 오전 9시부터 오후 6시까지',
    '010-1234-5678 9시~18시 연락 가능', '010-1234-5678로 연락 주세요',
    '연락은 010-1234-5678로', '전화는 010-1234-5678로 주세요',
    '문의는 010-1234-5678로', '010.1234.5678', '010 1234 5678',
    '+82 10-1234-5678', '82-10-1234-5678', '010-1234-5678 내선 12',
    '010-1234-5678 카톡 가능', '010-1234-5678 주말 제외',
    '010-1234-5678 공휴일 제외', '010-1234-5678 야간 제외',
    '010-1234-5678 회의 중 제외',
    '010-1234-5678 운전 중에는 문자 주세요',
    '010-1234-5678 작업 중에는 문자 남겨주세요',
    '010-1234-5678 통화 중이면 문자 주세요',
    '휴대폰은 010-1234-5678입니다', '010-1234-5678 (김철수)',
    '김철수 대표 010-1234-5678', '010-1234-5678 대표 김철수']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['010-1234-56789', '010-abcd-5678',
    '월세 정도 010-1234-5678', '남는 거 한 장 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901-23 (홍길동)',
    '홍길동 농협은행 123-4567-8901-23', '카카오뱅크 3333-01-1234567',
    '토스뱅크 1000-1234-5678', '입금계좌 농협 123-4567-8901-23',
    '계좌번호: 농협 123-4567-8901-23', '농협 1234567890123',
    '입금은 농협 123-4567-8901-23으로 부탁드립니다']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['월세 정도 농협 123-4567-8901-23',
    '남는 거 한 장 농협 123-4567-8901-23',
    '인사값 농협 123-4567-8901-23', '농협 123-4567-8901-23456789']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 price-match 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'price-match' }, { type: 'matched' },
    { type: 'competitor-match' }, { type: '가격맞춤' }, { type: '맞춰드림' },
    { type: 'loyalty' }, { type: 'match' }, { matchedAmount: 30 },
    { priceMatch: 30 }, { type: '차액정산' }, { type: '정산차액' },
    { type: 'bundle' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'completed' }, { item: '가격맞춤동 가벽' },
    { item: '묶음 자재 가벽' }, { type: 'bundle-work' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round953-v490 ${n} checks ok`);
