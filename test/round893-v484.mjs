// 전수 37차 문서·게이트 축 회귀: 내부말 완곡 표현 일반화(남는/떨어지는/
// 챙기는/먹는 거·우리가 먹는 돈·빼가는 돈·챙겨줄 돈·손에 떨어지는 돈·
// 실익/실속/벌이 금액형·협상 상한액·지켜야 할 금액·넘어가면 안 되는
// 선·남는 거 없이·안 남습니다·투자비 못 뽑는 선언·사례로 드리는 돈·
// 접대비/감사비/판촉비·소개수당/영업수당·하청/외주에 주는 돈·원청에서
// 받을 금액), 합계/총합/비용/단가 접미 일반화(지출 합계·지급 총합·
// 인건비 합계액·투입비용·나간 총액·빠진/사용한 금액·최소 보장 단가·
// 할인 최대 단가), 업체 주어 일반화(도매상/제조사/메이커/대리점/총판이
// 부른·제시한 금액·제시가), 숫자·표기 변형(한글 숫자 금액·단위 없는
// 한글 수·콜론/괄호/하이픈/약/대략/으로/기준/수준/요 끼우기), 초성
// ㅇㄱㄹ/ㄷㄱㄱ/ㅎㅊㄱ/ㄴㅍㄱ/ㄷㅁㄱ·ㅇㅠㄴ 자모 합성, 로마자 susulyo·
// sogaeryo·junggeryo·namneungeo·meokneundon·silik·silsok, 영문
// broker/finder/intro fee·middleman cut·leftover/padding/cushion
// money·best and final offer·no more discount·margin/profit/cost
// ratio·waiver amount, 오탐 확인(남는 거 3개·남는 거실·김실속 사장님·
// 실속인테리어·도매상/제조사 가격 안내·사례로 상품권·총금액 약 300만원·
// 백화점/천장/십자가/이천 현장/천천히), 업체 연락처 라벨·구분자·괄호
// 설명·끝 설명·0082 0표기와 +82 자릿수 초과 차단, 계좌 문장형 안내
// 메모 오탐 해소와 은행명만 적은 계좌 차단, 감소 변동 어간(감축·축소·
// 줄여·깎아·내려·빼·덜·적게·낮추기·떨어짐·무상·공짜·서비스·
// decrement·abatement·diminish·shrink·trimmed·knockoff·waiver·
// forgiven·reversed·negation·complimentary·freebie)과 종류/변동량
// 칸 이름 일반화(division·variant·option·choice·selection·
// fluctuation·deviation·displacement·drift)·칸 이름 자체가 빼는
// 변동인 칸(reductionAmount·minusAmount·lossAmount·할인금액·차감액·
// 감소액·환불액·공제액·네고액·isMinus·isReduced·isLowered·isWaived,
// 한글 플래그 값 예/네/참/적용, refundable·꺼진 플래그는 통과),
// 유니코드 마이너스·괄호 음수·뒤 마이너스, 칸 쪼개기(남는+거 40만원)
// 3곳 판정 일치.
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

// A. 내부말 완곡 표현·접미·주어 일반화 차단
for (const w of ['남는 거 40만원', '떨어지는 거 40만원', '챙기는 거 40만원',
  '먹는 거 40만원', '손에 남는 거 40만원', '주머니에 남는 거 40만원',
  '내 손에 떨어지는 돈 40만원', '우리한테 떨어지는 돈 40만원',
  '우리가 먹는 돈 40만원', '업체가 먹는 금액 40만원', '사장님이 먹는 몫 40만원',
  '빼가는 돈 40만원', '빼가는 금액 40만원', '떼어가는 몫 40만원',
  '챙겨줄 돈 10만원', '소개해준 사람 챙겨줄 돈 10만원',
  '실익은 40만원', '실속은 40만원', '벌이는 40만원', '순벌이 40만원',
  '협상 상한액 20만원', '협상 상한선 20만원', '지켜야 할 금액 300만원',
  '넘기면 안 되는 금액 300만원', '넘어가면 안 되는 선 300만원',
  '남는 거 없이 해드릴게요', '챙기는 거 없이 해드립니다',
  '먹는 거 없이 해드려요', '떨어지는 거 없이 해드립니다',
  '안 남습니다', '남지 않습니다', '투자비도 못 뽑는 공사입니다',
  '원금도 못 뽑아요', '사례로 10만원 드립니다', '사례로 드리는 돈 10만원',
  '접대비 10만원 넣어놨습니다', '감사비 10만원', '판촉비 10만원',
  '영업수당 10만원', '소개수당 10만원', '브로커에게 드리는 돈 10만원',
  '하청에 주는 돈 200만원', '외주에 주는 돈 200만원',
  '원청에서 받을 금액 300만원',
  '지출 합계 200만원', '지급 합계 200만원', '지출 총합 200만원',
  '지급 총합 200만원', '인건비 합계액 200만원', '자재비 합계액 100만원',
  '노무비 총합액 200만원', '재료비 소계액 100만원',
  '업체 지급 합계액 200만원', '투입비용 200만원', '투입 합계 200만원',
  '나간 총액 200만원', '들어간 합계 200만원', '빠진 금액 30만원',
  '빠져나간 금액 30만원', '사용한 금액 200만원', '지급할 비용 200만원',
  '지출할 비용 200만원', '나갈 비용 200만원', '빠지는 비용 30만원',
  '떼어먹는 액 40만원', '빼먹는 액 40만원',
  '최소 수령 단가 25만원', '최소 보장 단가 25만원', '최소 청구 단가 25만원',
  '할인 최대 단가 20만원', '양보 상한 단가 20만원', '업체 제시 액 200만원',
  '소개인에게 드리는 액 10만원',
  '도매상에서 부른 가격 200만원', '제조사에서 제시한 금액 200만원',
  '메이커가 부른 금액 200만원', '공급업체가 제시한 가격 200만원',
  '대리점이 부른 가격 200만원', '총판이 제시한 금액 200만원',
  '도매상 가격 50만원', '도매상 금액 50만원', '제조사 가격 50만원',
  '페이백 20만원', '내부기준 300만원', '사내기준 300만원', '우리기준 300만원',
  '메이커 금액 50만원', '생산자 가격 50만원', '도매상 제시가 200만원',
  '제조사 제시가 200만원', '적어도 받아야 할 금액 300만원',
  '못해도 받아야 할 금액 300만원']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 숫자·표기 변형 차단 (한글 숫자·콜론/괄호/약/기준 끼우기·초성·로마자·영문)
for (const w of ['업체 제시가 이백만원', '최소 보장액 삼백만원',
  '할인 최대액 이십만원', '인부당 단가 이십오만원', '남는 거 사십만원',
  '업체 제시가 이백', '할인 최대액 이십', '최소 보장액 삼백',
  'ㅁㅈㄹ 십오퍼센트', 'reservation amount 삼백만원', 'cushion 이십만원',
  'padding 십만원', '업체 제시가: 200만원', '최소 보장액: 300만원',
  '할인 최대액 = 20만원', '인부당 단가: 25만원', '업체 제시가 (200만원)',
  '최소 보장액(300만원)', '업체 제시가 - 200만원',
  '업체 제시가는 약 200만원', '최소 보장액은 대략 300만원',
  '할인 최대액은 약 20만원', '업체 제시가 (약 200만원)',
  '최소 보장액으로 300만원', '최소 보장액 기준 300만원',
  '업체 제시가 수준 200만원', '최소 보장액은요 300만원',
  '업체 제시가는요 200만원',
  'ㅇㄱㄹ 70%', 'ㅇㅠㄴ 40만원', 'ㄷㄱㄱ 200만원', 'ㅎㅊㄱ 200만원',
  'ㄴㅍㄱ 100만원', 'ㄷㅁㄱ 100만원',
  'susulyo 10만원', 'sogaeryo 10만원', 'junggeryo 10만원',
  'namneungeo 40만원', 'meokneundon 40만원', 'silik 40만원',
  'silsok 40만원', 'broker fee 10만원', 'finder fee 10만원',
  'intro fee 10만원', 'middleman cut 10만원', 'middleman fee 10만원',
  'leftover money 40만원', 'padding amount 30만원', 'cushion money 30만원',
  'best and final offer 300만원', 'no more discount',
  'cannot discount further', 'margin ratio 15%', 'profit ratio 15%',
  'cost ratio 70%', 'waiver amount 20만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 확인 — 이름·지명·상호·안내 문구·한글 숫자 정상 글
for (const w of ['남는 거 있으면 챙겨주세요', '남는 거 3개 챙겨주세요',
  '남는 거 40개 챙겨주세요', '떨어지는 거 조심하세요', '남는 거실 300만원 공사',
  '손에 쥐는 도구 챙기세요', '주머니 사정 봐주세요',
  '김실속 사장님', '박실익 대표님', '실속인테리어 현장', '실익건설 현장',
  '실속동 101호', '실속형 공사 안내드립니다', '협상 상한 안내드립니다',
  '사례로 상품권 드립니다', '접대비 안내드립니다', '소개수당 안내드립니다',
  '지출 합계 안내드립니다', '인건비 합계 안내드립니다',
  '도매상 가격 안내드립니다', '제조사 가격 안내드립니다',
  '총금액 약 300만원입니다', '총액(300만원)입니다', '총금액: 300만원입니다',
  '계약금 약 30만원입니다', '금액은요 300만원입니다',
  '현금으로 300만원 결제 가능합니다', '삼백만원입니다',
  '백화점 앞 현장', '천장 공사 300만원', '십자가 건물 옆 현장',
  '사원 모집 안내', '구원 사장님', '이삼일 뒤 착공합니다', '삼십대 사장님',
  '사십구재 현장', '백만장자 사장님', '천만다행입니다', '일만원짜리 자재',
  '오만원권으로 주세요', '이천 현장', '삼천포 현장', '천천히 해주세요',
  '일일히 확인했습니다', '만일 비가 오면 연기합니다', '300만원 가벽 철거',
  '작업 일 당일 완료',
  '김마진 사장님', '차익동 101호 현장', '할인 최대 20만원 행사 중입니다',
  '최대 20만원 할인해 드립니다', '인건비 포함 300만원',
  '자재비 포함 100만원', '업체 견적 비교해 보세요']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·칸 쪼개기가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '남는 거 40만원, 업체 제시가 이백만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '남는 거 40만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('남는 거') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mSplit = buildShowModel({ ...c, clientName: '남는', location: '거 40만원 현장' }, k);
  ok(!JSON.stringify(mSplit).includes('거 40만원') && showModelLeaks(mSplit).length === 0,
    '보여주기 칸 쪼개기 정화');
  ok(showModelLeaks({ client: '남는', site: '거 40만원' }).length > 0,
    '보여주기 누출 검사 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '김', site: '마진 사장님 현장' }).length === 0,
    '보여주기 이름 쪼개기 오탐 없음');
  const mName = buildShowModel({ ...c, clientName: '김실속 사장님' }, k);
  ok(mName.client.includes('김실속') && showModelLeaks(mName).length === 0,
    '보여주기 김실속 이름 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 업체 연락처 라벨·구분자·괄호 설명·끝 설명·국제 표기, 계좌 메모
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['문의처 010-1234-5678', '담당자 010-1234-5678',
    '담당전화 010-1234-5678', '직통번호 010-1234-5678', '직통 010-1234-5678',
    '사무실전화 054-123-4567', '본사전화 054-123-4567', '현장전화 010-1234-5678',
    '휴대전화 010-1234-5678', '모바일 010-1234-5678', 'HP 010-1234-5678',
    'H.P. 010-1234-5678', '대표 010-1234-5678', '사무실 054-123-4567',
    '010-1234-5678·054-123-4567', '010-1234-5678 | 054-123-4567',
    '010-1234-5678/054-123-4567', '010-1234-5678\n054-123-4567',
    '휴대폰 010-1234-5678, 사무실 054-123-4567',
    '010-1234-5678 (2층 사무실)', '010-1234-5678 (현장 2팀)',
    '010-1234-5678 현장담당', '010-1234-5678 담당자',
    '010-1234-5678 사장님', '010-1234-5678 대표님',
    '0082-010-1234-5678', '+82-10-1234-5678', '010.1234.5678',
    '(010)1234-5678', '010/1234/5678', '1544-1234', '1800-1234',
    '070-1234-5678', '0507-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `라벨·정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['+82-010-1234-56789', '0082-010-1234-56789',
    '010-1234-5678-9', '010-ABCD-5678', '문의처 999-9999-9999',
    '담당자 010-123-456', '010-1234-5678, 담당자 abc']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['입금은 카드로도 됩니다', '세금계산서 발행해 드립니다',
    '잔금은 검수 뒤에 주세요', '통장 사본은 계약 때 드려요',
    '결제 방법은 상담 때 정합니다', 'NH농협 123-4567-8901',
    '농협 123-4567-8901 홍길동', '입금계좌 농협 123-4567-8901',
    '카드만 가능합니다']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `계좌 메모·정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['abc', '농협', '우리은행', '입금 계좌',
    '농협 123-456', '12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 어간·칸 이름·플래그·음수 표기 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '감축' }, { type: '축소' }, { type: '줄여' },
    { type: '깎아' }, { type: '내려' }, { type: '빼' }, { type: '덜' },
    { type: '적게' }, { type: '낮추기' }, { type: '낮아진 금액' },
    { type: '떨어짐' }, { type: '내려간 금액' }, { type: '깎인 금액' },
    { type: '무상' }, { type: '공짜' }, { type: '서비스' },
    { type: 'decrement' }, { type: 'abatement' }, { type: 'diminish' },
    { type: 'shrink' }, { type: 'trimmed' }, { type: 'knockoff' },
    { type: 'waiver' }, { type: 'waived' }, { type: 'forgiven' },
    { type: 'reversed' }, { type: 'negation' }, { type: 'complimentary' },
    { type: 'freebie' },
    { division: 'discount' }, { variant: 'discount' }, { option: 'discount' },
    { choice: 'decrease' }, { selection: 'refund' },
    { fluctuation: -30 }, { deviation: -30 }, { displacement: -30 },
    { drift: -30 },
    { reductionAmount: 30 }, { minusAmount: 30 }, { lossAmount: 30 },
    { 할인금액: 30 }, { 차감액: 30 }, { 감소액: 30 }, { 환불액: 30 },
    { 공제액: 30 }, { 네고액: 30 },
    { isMinus: true }, { isReduced: true }, { isLowered: true },
    { isWaived: true },
    { isDiscount: '예' }, { isDiscount: '네' }, { isDiscount: '참' },
    { isDiscount: '적용' },
    { type: '−30' }, { type: '(30)' }, { type: '30-' },
    { delta: '−30' }, { delta: '(30)' }, { delta: '30-' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { classification: 'additional' }, { option: 'additional' },
    { fluctuation: 30 }, { deviation: 30 }, { isDiscount: '아니오' },
    { isDiscount: false }, { refundable: '예' }, { discountable: '예' },
    { item: '축소마을 가벽' }, { item: '서비스센터 가벽' },
    { item: '무상동 가벽' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round893-v484 ${n} checks ok`);
