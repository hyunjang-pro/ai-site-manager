// 전수 41차 문서·게이트 축 회귀: 완곡 내부말(먹고 살아야·용돈/담배값/
// 기름값 정도 남기기·사장님 용돈, 수고비만/실비만/원금만/인건비만/
// 자재값만 받는 선언, 호구·봉 잡기·뒤로/몰래 받는 돈·형편상·주머니
// 사정, 녹아 있는 여유·넉넉잡고·대충 잡아둔 금액, 바가지 씌운·
// 눈탱이 맞은 가격·깎아먹는 금액·후려쳐서 받은 돈, 떼어/벌어/챙겨
// 먹어야·돈이 되어야·남는 장사로·수지 맞는·이문·벌이·실속·알짜·
// 현금흐름), 숫자·표기 변형(두백만원·세천만원·열다섯퍼센트·스물만원,
// 결합 발음기호 márgin, 영문 cost-plus·buffer zone·side income·
// bonus/discount/concession amount·best final price·price must stay,
// 중문 保本/预备/缓冲/目标金额, 일문 業者/外注/値引き金額, 초성
// ㅊㅇㅇ/ㅈㅅ/ㅅㅈ/ㅇㅁ, 로마자 sunsuik·suji·imun·silbi), 오탐 해소
// (원가철거·수익철거·버퍼인테리어 상호, 용돈벌이 안내, 실비 정산 안내,
// 이문동·수지구, 실속인테리어, 호구 잡지 않습니다 — 단 원가철거
// 200만원처럼 금액 붙은 상호는 차단), 연락처 끝 설명(평일/오전/오후/
// 저녁 가능·주말·야간 가능), 감소 변동(무효·해지·
// 파기·adjustmentdown·취소액·무효액 칸), 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['먹고 살아야 해서 300만원', '먹고살아야 하니 300만원',
  '용돈 정도 40만원 남깁니다', '용돈 정도 남깁니다', '담배값 정도 남깁니다 5만원',
  '기름값 정도 남깁니다', '커피값 정도 남깁니다', '술값 정도 챙깁니다',
  '사장님 용돈 40만원', '대표 용돈 40만원', '수고비만 받습니다 40만원',
  '실비만 받고 해드립니다', '원금만 받습니다 200만원', '본전만 받겠습니다',
  '인건비만 받고 해드립니다', '자재값만 받습니다', '호구 잡아서 30만원',
  '봉 잡아서 30만원', '뒤로 받는 돈 10만원', '몰래 받는 돈 10만원',
  '은밀히 받는 돈 10만원', '형편상 300만원 아래는 어렵습니다',
  '주머니 사정상 300만원', '견적에 녹아 있는 여유 30만원',
  '가격에 녹여둔 여유 30만원', '넉넉잡고 330만원으로 잡았습니다',
  '대충 잡아둔 금액 30만원', '뭉뚱그려 잡은 금액 30만원',
  '바가지 씌운 가격 300만원', '눈탱이 맞은 가격 300만원',
  '깎아먹는 금액 20만원', '후려쳐서 받은 돈 40만원',
  '떼어먹어야 합니다', '벌어 먹어야 합니다', '챙겨먹어야 합니다',
  '돈이 되어야 합니다 300만원', '남는 장사로 300만원',
  '수지가 맞아야 합니다', '수지 맞는 가격 300만원',
  '이문이 남아야 합니다', '이문 40만원', '남는 이문 40만원',
  '벌이가 되어야 합니다', '실속이 있어야 합니다 40만원',
  '알짜배기 40만원', '영업현금흐름 40만원', '잉여현금 40만원',
  '자유현금흐름 40만원', '원가철거 200만원', '마진인테리어 40만원']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 숫자·표기 변형 차단
for (const w of ['업체 제시가 두백만원', '업체 제시가 세천만원',
  '경비율 열다섯퍼센트', '업체 제시가 스물만원', '업체 제시가 서른만원',
  'márgin 15%', 'prоfit 40만원', 'ｍａｒｇｉｎ 15%',
  'costplus 200만원', 'costplusfee 40만원', 'bufferzone 30만원',
  'sideincome 40만원', 'extraincome 40만원', 'additionalincome 40만원',
  'bonusamount 40만원', 'incentiveamount 40만원', 'cashbackamount 40만원',
  'discountamount 20만원', 'concessionamount 20만원',
  'negotiationamount 20만원', 'maximumconcessionamount 20만원',
  'bestfinalprice 300만원', 'pricemuststay 300만원',
  'wecannotdiscount', 'pricewillnotchange 300만원',
  '保本金额 300만원', '预备金额 30만원', '备用金额 30만원',
  '缓冲金额 30만원', '安全金额 30만원', '目标金额 300만원',
  '最低金额 300만원', '希望金额 300만원', '業者金額 200만원',
  '協力会社金額 200만원', '下請金額 200만원', '外注金額 100만원',
  '人件費金額 100만원', '材料費金額 100만원', '安全金額 30만원',
  '希望金額 300만원', '値引き金額 20만원', '割引金額 20만원',
  'ㅊㅇㅇ 40만원', 'ㅈㅅ 40만원', 'ㅅㅈ 40만원', 'ㅇㅁ 40만원',
  'ㅂㅈㅇ 40만원', 'ㅇㅈㅂ 30만원', 'ㅇㅇㅈㄱ 30만원',
  'sunsuik 40만원', 'chongsuik 40만원', 'yeongupik 40만원',
  'suji 40만원', 'imun 40만원', 'yongdonbeoli 40만원',
  'sugobi 40만원', 'silbi 200만원', 'wongeum 200만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 확인
for (const w of ['원가철거 현장', '수익철거 현장', '버퍼인테리어 현장',
  '마진인테리어 현장', '용돈벌이 안내', '돈벌이 안내', '실비 정산 안내',
  '수고비 안내드립니다', '이문동 현장', '수지구 현장', '실속인테리어 현장',
  '김실속 사장님', '알짜인테리어 현장', '호구 잡지 않습니다',
  '거품 없는 가격입니다', '바가지 없는 가격', '눈탱이 없는 가격',
  '마진우 사장님', '원가람 고객님', '하한별 대표님', '이익준 사장님',
  '마진리 현장', '원가리 현장', '하한동 현장', '안전선반 설치',
  '총금액 300만원입니다', '할인 20만원 해드립니다',
  '가격 조정 상담 가능합니다', '협상 가능합니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '먹고 살아야 해서 300만원, 용돈 정도 남깁니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '호구 잡아서 30만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('호구') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  ok(showModelLeaks({ client: '먹고', site: '살아야 해서 300만원 현장' }).length > 0,
    '보여주기 누출 검사 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '수고비만', site: '받습니다 현장' }).length > 0,
    '보여주기 수고비만 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'cost', site: 'plus 200만원 현장' }).length > 0,
    '보여주기 costplus 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '원가철거 현장' }).length === 0,
    '보여주기 원가철거 상호 오탐 없음');
  ok(showModelLeaks({ client: '용돈벌이 안내' }).length === 0,
    '보여주기 용돈벌이 안내 오탐 없음');
  ok(showModelLeaks({ client: '이문동 현장' }).length === 0,
    '보여주기 이문동 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 연락처 끝 설명·깨진 번호
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 평일 가능', '010-1234-5678 오전 가능',
    '010-1234-5678 오후 가능', '010-1234-5678 저녁 가능',
    '010-1234-5678 주말·야간 가능', '010-1234-5678 주말/야간 가능',
    '010-1234-5678 공휴일 가능', '010-1234-5678 항상 가능',
    '+82 10-1234-5678', '0507-1234-5678', '1544-1234',
    '(010)1234-5678', '010.1234.5678', '대표번호 1544-1234']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['010-12345-6789',
    '010-1234-56789', '먹고 살아야 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 무효·해지·취소액 칸
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '무효' }, { type: '해지' }, { type: '파기' },
    { type: 'adjustmentdown' }, { type: 'downwardadjustment' },
    { 취소액: 30 }, { 무효액: 30 }, { 해지액: 30 },
    { outcome: '무효' }, { result: '해지' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'completed' }, { item: '무효동 가벽' },
    { item: '해지인테리어 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round933-v488 ${n} checks ok`);
