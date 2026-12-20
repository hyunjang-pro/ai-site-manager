// 전수 42차 문서·게이트 축 회귀: 완곡 내부말(생활비/월급 정도 남기기·
// 생활비/용돈만 남기기, 인건비 떼고 금액 남습니다, 저희/제 몫으로·
// 저한테 떨어지는 몫·제 주머니로, 실비에 얹어서·플러스알파, 여유를
// 봐서/혹시 몰라서/변동·리스크 감안해서 올려둔 금액, 깎아줄 것을
// 감안해서·협상 여지를 두고 얹은 금액, 소개해준 사람 챙겨줘야·
// 중간에 낀 사람 몫, 업체/하청/사무소에 넘기는 금액·사무소에서
// 떼어주는 금액·가맹 본사 몫, 수지가 안 맞는·계산이 안 나오는·
// 답이 없는·못 움직이는 하한 선언·데드라인/최하 가격·아무리 양보해도·
// 양보해도 금액까지·금액이 끝/마지막입니다·금액/협상은 여기까지입니다,
// 떼어/벌어 먹는 몫·저희 수입으로, 먹고 살아야 선언), 표기 변형
// (업체 제시가「200만원」, 영문 buffer/cushion/markup is·plus alpha·
// our/crew/agent cut is·pay-back·best/firm amount), 오탐 해소
// (장흑자·서손익·권결손·황채산·안순수입 사장님 이름, 생활비 안내,
// 공사 범위는 여기까지입니다, payback period),
// 연락처 끝 설명(점심시간/통화/상담/언제나/근무시간 가능·식사시간
// 제외·회의 중에는 문자 주세요·부재중이면 문자 남겨주세요·문자/카톡/
// 통화 전용·연락처는 …입니다), 계좌 칸 완곡 조각(먹고 살아야·생활비
// 정도 농협 …), 감소 변동 comp 표기, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['생활비 정도 남깁니다', '월급 정도 챙깁니다',
  '생활비만 남깁니다 40만원', '월급만 챙깁니다 40만원',
  '용돈만 남깁니다 40만원', '담배값만 남깁니다 5만원',
  '인건비 떼고 40만원 남습니다', '자재비 빼면 40만원 남습니다',
  '저희 몫으로 40만원', '저희 몫 40만원', '제 몫으로 40만원 챙깁니다',
  '저희한테 떨어지는 몫 40만원', '저한테 떨어지는 돈 40만원',
  '제 주머니로 40만원', '사장 주머니로 들어갑니다 40만원',
  '실비에 얹어서 40만원', '실비 플러스 알파 40만원',
  '알파로 40만원 챙깁니다', '+알파 40만원', '플러스알파 40만원',
  '여유를 봐서 30만원 넣어뒀습니다', '혹시 몰라서 30만원 더 올려뒀습니다',
  '변동 대비로 30만원 올려놨습니다', '리스크 감안해서 30만원 얹었습니다',
  '위험 감안 금액 30만원', '예상 못 한 비용 대비 30만원',
  '추가로 나갈 수 있는 돈 30만원 넣어뒀습니다',
  '깎아줄 것을 감안해서 20만원 올려뒀습니다',
  '네고 감안해서 올려둔 금액 20만원',
  '협상 여지를 두고 20만원 얹었습니다',
  '깎일 것을 생각해서 20만원 더 잡았습니다',
  '소개해준 사람 챙겨줘야 해서 10만원',
  '소개한 분 챙겨드려야 합니다 10만원',
  '중간에 낀 사람 몫 10만원', '다리 놓아준 분 몫 10만원',
  '연결해준 사람 챙겨야 합니다 10만원',
  '업체에 넘기는 금액 200만원', '하청에 넘기는 돈 200만원',
  '외주로 넘기는 금액 200만원', '협력사에 넘길 금액 200만원',
  '자재상에 넘기는 돈 50만원', '인력사무소에 넘기는 금액 100만원',
  '사무소에 떼어주는 돈 10만원', '사무소에서 떼어가는 돈 10만원',
  '원청에서 떼어가는 금액 10만원', '가맹 본사 몫 10만원',
  '이 가격 아래로는 수지가 안 맞습니다',
  '계산이 안 나옵니다 300만원 아래로는', '숫자가 안 맞습니다 300만원',
  '답이 안 나옵니다 이 가격으로는', '이 금액으로는 답이 없습니다',
  '이 가격으로는 일이 안 됩니다', '이 금액으로는 못 움직입니다',
  '이 아래로는 움직일 수 없습니다', '더 이상은 움직일 수 없습니다 300만원',
  '여기서 더는 못 움직입니다', '선은 지켰습니다 300만원',
  '선은 넘지 않았습니다 300만원', '지킬 선은 지켰습니다 300만원',
  '데드라인 300만원', '최하 가격 300만원', '최하 금액 300만원',
  '적게 잡아도 300만원은 받아야', '아무리 적게 받아도 300만원',
  '아무리 양보해도 300만원', '최대로 양보해도 280만원',
  '양보해도 280만원까지', '깎아드려도 280만원까지',
  '내려드려도 280만원이 끝입니다', '280만원이 끝입니다',
  '280만원이 마지막입니다', '여기까지가 끝입니다 280만원',
  '이게 끝입니다 280만원', '금액은 여기까지입니다 280만원',
  '협상은 여기까지입니다', '깎는 건 여기까지입니다',
  '떼어 먹는 몫 40만원', '벌어 먹는 몫 40만원',
  '저희 수입으로 40만원', '제 수입으로 40만원',
  '회사 수입으로 40만원', '업체 수입으로 40만원',
  '먹고 살아야 농협 123-4567-8901-23']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 표기 변형 차단
for (const w of ['업체 제시가「200만원」', '업체 제시가『200만원』',
  'buffer is 30만원', 'cushion is 30만원', 'padding is 30만원',
  'markup is 15%', 'plus alpha 40만원', 'our cut is 40만원',
  'crew cut 40만원', 'agent cut 10만원', 'pay-back 10만원',
  'best amount 300만원', 'firm amount 300만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 확인
for (const w of ['장흑자 사장님', '서손익 선생님', '권결손 대표님',
  '황채산 고객님', '안순수입 사장님', '생활비 안내', '월급 안내',
  '용돈 안내', '공사 범위는 여기까지입니다', 'payback period 안내',
  '데드라인 안내드립니다', '최하 가격 상담 가능합니다',
  '원가철거 현장', '이문동 현장', '총금액 300만원입니다',
  '할인 20만원 해드립니다', '가격 조정 상담 가능합니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '생활비 정도 남깁니다, 업체에 넘기는 금액 200만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '생활비 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('생활비') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mName = buildShowModel({ ...c, clientName: '장흑자 사장님' }, k);
  ok(mName.client === '장흑자 사장님' && showModelLeaks(mName).length === 0,
    '보여주기 이름 오탐 없음');
  ok(showModelLeaks({ client: '생활비 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 누출 검사 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '저희 몫', site: '으로 40만원 현장' }).length > 0,
    '보여주기 저희 몫 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '업체에 넘기는', site: '금액 200만원 현장' }).length > 0,
    '보여주기 넘기는 금액 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '280만원이', site: '끝입니다 현장' }).length > 0,
    '보여주기 금액이 끝입니다 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '협상은', site: '여기까지입니다 현장' }).length > 0,
    '보여주기 협상은 여기까지 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'our', site: 'cut is 40만원 현장' }).length > 0,
    '보여주기 our cut 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '장흑자 사장님' }).length === 0,
    '보여주기 장흑자 이름 오탐 없음');
  ok(showModelLeaks({ client: '안순수입 사장님' }).length === 0,
    '보여주기 안순수입 이름 오탐 없음');
  ok(showModelLeaks({ client: '데드라인 안내드립니다' }).length === 0,
    '보여주기 데드라인 안내 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 연락처 끝 설명·계좌 칸 완곡 조각
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 점심시간 가능',
    '010-1234-5678 식사시간 제외',
    '010-1234-5678 회의 중에는 문자 주세요',
    '010-1234-5678 부재중이면 문자 남겨주세요',
    '010-1234-5678 통화 가능', '010-1234-5678 상담 가능',
    '010-1234-5678 언제나 가능', '010-1234-5678 수시로 가능',
    '010-1234-5678 근무시간 가능', '010-1234-5678 영업시간 가능',
    '010-1234-5678 업무시간 가능', '연락처는 010-1234-5678입니다',
    '문자 전용 010-1234-5678', '카톡 전용 010-1234-5678',
    '통화 전용 010-1234-5678', '010-1234-5678 문자 전용',
    '010-1234-5678 통화 전용']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['010-12345-6789', '010-1234-5678 abc',
    '010-1234-5678 내선 abc', '생활비 정도 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901-23',
    '예금주 홍길동 농협 123-4567-8901-23',
    '입금은 완료 후 정산합니다', '잔금은 검수 뒤에 주세요']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['먹고 살아야 농협 123-4567-8901-23',
    '생활비 정도 농협 123-4567-8901-23',
    '월급 정도 농협 123-4567-8901-23', '농협 123-456']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 comp 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'comp' }, { type: 'comped' },
    { type: 'refund' }, { type: '환불' }, { refundAmount: 30 },
    { isFree: true }, { amount: -30 }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'completed' }, { item: '무효동 가벽' },
    { item: '할인마트 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round943-v489 ${n} checks ok`);
