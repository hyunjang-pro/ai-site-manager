// 전수 39차 문서·게이트 축 회귀: 내부말 동의어 일반화(삥땅·뇌물·성사비·
// 성공보수, 지갑/품에 들어오는 돈·쌈짓돈·주머니에 넣는 돈·비상금 금액형,
// 연결해준 분 몫·중간다리 몫·영업/담당자 몫, 가격에 붙인 돈·얹어서 받은
// 금액·플러스한 금액·가산한 금액·부풀린 돈·크게/높게/올려 잡은 금액·
// 넣은 금액의 서 변형, 매출액·총매출·업체 정산액/지급금·인부 지급액,
// 원재료비·경비율/잡비율·경비액/예비액/여유액 등 액 접미, 최저 수락가·
// 저지선·손절선·컷라인·기준선 만원·우리 희망가·희망 단가, 더 싸게는
// 못 한다는 선언·인하/협의/흥정/에누리 불가·마지막 가격입니다·양보
// 여지/할인 여유 없음·원금도 안 나옵니다·남는 것도 없습니다, 영문
// contribution/sales/job margin·margin percent·sales profit·gross
// income·revenue 금액형·pocket money·referral bonus·agent/success
// fee·no room for discount·lowest possible price, 로마자 heukja/
// chaesan/sunsooip/alseonryo/dokupga, 초성 ㅎㅈ/ㅇㅇㄹ/액 접미 초성),
// 숫자·표기 변형($·¥ 통화 기호·₩ 한글 숫자·약/콜론/괄호 뒤 한글 숫자
// 금액·margin fifteen %·profit forty 만원·twenty five percent·two
// hundred manwon, 영업사원 몫이 한글 수 변환에 먹히지 않음), 오탐 확인
// (성공보수 상담·매출액 증빙·정산액 돌려드립니다·기준선 3미터·희망가
// 알려주세요·에누리 없는 정찰제·가격 인하 해드립니다·마지막 가격 할인
// 행사·남는 것도 없이 깨끗이·이내 부탁드립니다 경계), 업체 연락처
// 라벨·시간 설명(전화번호는·담당자 전화·현장 소장·Mobile·오전 9시부터·
// 09:00~18:00·24시간·문자/카톡 가능·문의 주세요·&/및 두 번호·(12)
// 내선)과 '(abc)' 괄호 차단, 계좌 문장형 메모 숫자 섞인 형태(입금은
// 3일 이내 부탁드립니다·카드 12개월 할부·계약금 30만원 입금 후 정산)와
// 은행명 뒤 짧은 숫자 차단, 감소 변동 어간(free·gratis·pro bono·on
// the house·no charge·take off·scale/rolled/dial back·goodwill·
// courtesy·absorbed·gift·bonus·throw in·incentive·netted·clawed/
// taken/given/paid back·cut down·trim·price relief, 덤제공/덤작업·
// 끼워주기·봉사·재능기부·사은품·증정·혜택·업체부담·흡수·떠안음·감해/
// 제해줌·절삭·감산·내림·깎임·낮아짐·특가·프로모션·쿠폰)과 변동량 칸
// 이름 일반화(decrement/subtraction/removal/void/credit/reversal/
// rollback/bonus/gift/promo/coupon 음수·양수, 절감액·축소액·반환액·
// 덤액·증정액·혜택액·특가액·부담액, 덤여부·증정여부·혜택여부,
// isBonus/isGift/isPromo/isCoupon, value/total/price/percent/ratio/
// alteration 음수, genre/segment/tier/stage·구분/종류/유형/분류/상태
// 종류 칸), 음수 표기(전각/작은 마이너스·△▼↓ 삼각/화살표·대괄호),
// 칸 쪼개기(삥땅+10만원·지갑에 들어오는+돈 40만원·가격에 붙인+금액
// 30만원·contribution+margin 15%) 3곳 판정 일치.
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

// A. 내부말 동의어·접미·선언 일반화 차단
for (const w of ['삥땅 10만원', '삥땅친 돈 10만원', '뇌물 10만원',
  '뇌물성 경비 10만원', '성사비 10만원', '성공보수 10만원',
  '지갑에 들어오는 돈 40만원', '지갑으로 가는 돈 40만원',
  '품에 들어오는 돈 40만원', '쌈짓돈 40만원',
  '주머니에 넣는 돈 40만원', '손에 넣는 돈 40만원',
  '비상금 30만원 넣어놨습니다', '비상금 30만원',
  '연결해준 분 몫 10만원', '연결해준 사람에게 주는 돈 10만원',
  '중간다리 몫 10만원', '영업 몫 10만원', '영업사원 몫 10만원',
  '담당자 몫 10만원', '담당자 수당 10만원',
  '성과급 10만원 넣어놨습니다', '직원 보너스 10만원',
  '가격에 붙인 돈 30만원', '견적에 붙인 금액 30만원',
  '위에 붙인 금액 30만원', '얹어서 받은 금액 30만원',
  '플러스한 금액 30만원', '플러스로 넣은 금액 30만원',
  '가산한 금액 30만원', '할증한 금액 30만원', '부풀린 돈 30만원',
  '부풀려 받은 돈 30만원', '크게 잡은 금액 30만원',
  '높게 잡은 금액 30만원', '높여 잡은 금액 30만원',
  '올려 잡은 금액 30만원', '넉넉히 넣은 금액 30만원',
  '여유 있게 넣은 금액 30만원', '안전하게 넣은 금액 30만원',
  '숨겨서 잡은 금액 30만원', '감춰서 넣은 금액 30만원',
  '끼워서 넣은 금액 30만원', '녹여서 넣은 금액 30만원',
  '몰래 붙인 금액 30만원',
  '매출액 300만원', '총매출 300만원', '순매출 300만원',
  '매출총액 300만원', '연간매출 1억원', '업체 정산액 200만원',
  '협력사 정산금 200만원', '업체 지급금 200만원',
  '업체 송금액 200만원', '인부 지급액 100만원',
  '작업자 지급액 100만원', '자재상 지급액 100만원',
  '거래처 지급액 100만원', '원재료비 100만원', '부재료비 10만원',
  '경비율 10%', '잡비율 10%', '고정비율 10%', '변동비율 10%',
  '경비액 10만원', '잡비액 10만원', '예비액 30만원', '여유액 30만원',
  '완충액 30만원', '쿠션액 30만원', '리스크액 30만원',
  '위험액 30만원',
  '최저 수락가 300만원', '최소 수락금액 300만원',
  '수용 가능한 최저가 300만원', '저지선 300만원', '손절선 300만원',
  '손절가 300만원', '컷라인 300만원', '커트라인 300만원',
  '기준선 300만원', '우리 희망가 300만원', '업체 희망가 300만원',
  '희망 단가 25만원',
  '이 금액 밑으로는 일 안 합니다', '더 싸게는 못 합니다',
  '더 싸게 해드릴 수 없습니다', '싸게는 못 해요', '가격 인하 불가',
  '인하 불가', '가격 인하 어렵습니다', '단가 인하 불가',
  '추가 인하 불가', '할인 적용 불가', '네고 적용 불가',
  '가격 협의 불가', '금액 협의 불가', '흥정 불가', '에누리 불가',
  '깎아드리는 건 어렵습니다', '줄여드리는 건 어렵습니다',
  '낮춰드리기 어렵습니다', '가격을 낮추기는 어렵습니다',
  '이게 마지막 가격입니다', '마지막 가격입니다',
  '더 이상 양보는 없습니다', '양보 여지는 없습니다',
  '가격 여지는 없습니다', '할인 여유는 없습니다', '네고 여유 없습니다',
  '깎을 여유는 없습니다', '줄일 여유는 없습니다',
  '원금도 안 나옵니다', '투자비도 안 나옵니다',
  '인건비도 안 나옵니다', '자재비도 안 나옵니다',
  '남는 것도 없습니다', '떨어지는 것도 없습니다',
  '챙기는 것도 없습니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 숫자·표기 변형 차단 (통화 기호·한글 숫자·영문 숫자말·초성·로마자·영문)
for (const w of ['업체 제시가 ₩이백만원', '업체 제시가 (이백만원)',
  '업체 제시가: 이백만원', '최소 보장액 약 삼백만원',
  '업체 제시가 대략 이백만원', '업체 제시가 $2,000,000',
  '남는 거 $400,000', '업체 제시가 ¥200만원',
  'margin fifteen %', 'profit forty 만원',
  'margin twenty five percent', 'profit two hundred manwon',
  'contribution margin 15%', 'salesmargin 15%', 'jobmargin 40만원',
  'projectmargin 40만원', 'marginpercent 15', 'profitpercent 15',
  'markuppercent 15', 'costpercent 70', 'salesprofit 40만원',
  'jobprofit 40만원', 'grossincome 300만원', 'revenue 300만원',
  'total revenue 300만원', 'company revenue 300만원',
  'bufferpercent 10', 'bufferrate 10%', 'hiddenamount 30만원',
  'secretamount 30만원', 'internalamount 30만원',
  'internalmargin 15%', 'pocketmoney 40만원', 'intopocket 40만원',
  'referralbonus 10만원', 'finderbonus 10만원', 'brokerbonus 10만원',
  'middlemanamount 10만원', 'agentfee 10만원', 'successfee 10만원',
  'spiff 10만원', 'discountmax 20만원', 'noroomfordiscount',
  'noroomfornegotiation', 'lowestpossibleprice 300만원',
  'minimumpossibleprice 300만원', 'minimumwecanaccept 300만원',
  'floorrate 10%', 'targetmargin 15%', 'bottomrate 10%',
  'lossamount 40만원', 'lossrate 10%', 'ataloss', 'sellingataloss',
  'retainedearnings 40만원', 'salesearnings 40만원',
  'heukja 40만원', 'chaesan 40만원', 'sunsooip 40만원',
  'gyeolson 40만원', 'alseonryo 10만원', 'ribeiteu 10만원',
  'dokupga 200만원', 'maipga 200만원', 'silhaengga 200만원',
  'oejubi 100만원',
  'ㅎㅈ 40만원', 'ㅇㅇㄹ 15%', 'ㅈㄱㅇ 200만원', 'ㅌㅇㅇ 200만원',
  'ㄴㄱㄷ 40만원', 'ㅇㅈㅇ 300만원', 'ㅁㅍㅇ 300만원',
  'ㅂㅇㅇ 300만원', 'ㅂㄷㅇ 300만원', 'ㅎㄱㅇ 300만원',
  'ㅇㅂㅇ 20만원', 'ㄴㄱㅇ 20만원', 'ㅅㄱㅇ 10만원', 'ㅈㄱㅇ 10만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 확인 — 이름·상호·안내 문구·정찰제·경계 표현
for (const w of ['김비상금 사장님', '비상금 통장 안내', '비상금 적립 안내',
  '지갑인테리어 현장', '김지갑 사장님', '주머니인테리어 현장',
  '주머니 사정 봐주세요', '성공보수 상담 안내', '매출액 증빙 제출 안내',
  '정산액 30만원 돌려드립니다', '지급금 30만원 안내',
  '송금액 30만원 확인했습니다', '이체액 확인했습니다',
  '소모품비 10만원 포함', '고정액 계약 300만원', '기준선 3미터 표시',
  '기준선 공사 안내', '희망가 알려주세요', '희망가 300만원에 가능할까요',
  '에누리 없는 정찰제입니다', '흥정 없는 정찰제입니다',
  '가격 인하 20만원 해드립니다', '더 싸게 해드립니다',
  '마지막 가격 할인 행사', '최종 제안 가격 300만원입니다',
  '양보 운전 부탁드립니다', '여유 공간 확보',
  '남는 것도 없이 깨끗이 치워드립니다', '먹는 것도 없이 작업합니다',
  '성과급 안내드립니다', '보너스 서비스 드립니다',
  '광고비 안내드립니다', '수고하셨습니다', '총금액 300만원입니다',
  '예상 비용 300만원입니다', '소요 비용 300만원입니다',
  '설계비 30만원 포함', '감리비 30만원 포함', '컨설팅비 30만원 포함',
  '용역비 200만원 포함', '김마크업 사장님', '마크업인테리어 현장',
  '300만원 가벽 철거', '안전 선반 설치', '신호등 앞 현장',
  '소개비 없습니다', '수수료 없습니다', '카드 수수료 없습니다',
  '최저가 보장 안내드립니다', '할인 20만원 해드립니다',
  '가격 조정 상담 가능합니다', '협상 가능합니다',
  '공사 완료 후 7일 이내 부탁드립니다', '입금은 3일 이내 부탁드립니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·칸 쪼개기가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '삥땅 10만원, 매출액 300만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '삥땅 10만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('삥땅') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mSplit = buildShowModel({ ...c, clientName: '지갑에 들어오는', location: '돈 40만원 현장' }, k);
  ok(!JSON.stringify(mSplit).includes('돈 40만원') && showModelLeaks(mSplit).length === 0,
    '보여주기 칸 쪼개기 정화');
  ok(showModelLeaks({ client: '삥땅', site: '10만원 현장' }).length > 0,
    '보여주기 누출 검사 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '가격에 붙인', site: '금액 30만원 현장' }).length > 0,
    '보여주기 붙인 금액 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'contribution', site: 'margin 15% 현장' }).length > 0,
    '보여주기 contribution margin 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '매출액 증빙 제출 안내' }).length === 0,
    '보여주기 매출액 증빙 오탐 없음');
  ok(showModelLeaks({ client: '기준선 3미터 현장' }).length === 0,
    '보여주기 기준선 미터 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 업체 연락처 라벨·시간 설명, 계좌 문장형 메모·내부말 칸
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 오전 9시부터',
    '010-1234-5678 평일 오전', '010-1234-5678 09:00~18:00',
    '010-1234-5678 24시간', '010-1234-5678 문자 가능',
    '010-1234-5678 카톡 가능', '010-1234-5678 문의 주세요',
    '전화번호는 010-1234-5678', '담당자 전화 010-1234-5678',
    '사장님 휴대폰 010-1234-5678', '현장 소장 010-1234-5678',
    '소장님 010-1234-5678', '대표님 010-1234-5678',
    'Mobile 010-1234-5678', 'Cell 010-1234-5678',
    'Contact 010-1234-5678', '010-1234-5678 & 054-123-4567',
    '010-1234-5678 및 054-123-4567', '054-123-4567 (12)',
    '054-123-4567 (office)', '(010)1234-5678', '(02)123-4567',
    '010.1234.5678', '+82 10-1234-5678',
    '1544-1234', '070-1234-5678', '02-123-4567']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['054-123-4567 (내선 abc)', '054-123-4567 (ext abc)',
    '010-1234-5678 (abc)', '삥땅 10만원 010-1234-5678',
    '010-1234-5678 abc', '010-1234-56789', '02-1234-56789']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901 홍길동',
    '입금은 3일 이내 부탁드립니다', '카드 12개월 할부 가능합니다',
    '계약 후 7일 이내 입금 부탁드립니다',
    '계약금 30만원 입금 후 잔금 정산합니다', '입금은 카드로도 됩니다',
    '세금계산서 발행해 드립니다', '농협 123-4567-8901']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌·메모 견적 유지: ${account}`);
  }
  for (const account of ['농협 123-456', '농협 123-456입니다',
    '삥땅 10만원 농협 123-4567-8901', 'abc', '농협']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 어간·칸 이름·플래그·음수 표기 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'free' }, { type: 'gratis' },
    { type: 'pro bono' }, { type: 'on the house' },
    { type: 'no charge' }, { type: 'without charge' },
    { type: 'take off' }, { type: 'takeoff' }, { type: 'shave off' },
    { type: 'scale back' }, { type: 'rolled back' },
    { type: 'dial back' }, { type: 'goodwill' }, { type: 'courtesy' },
    { type: 'absorbed' }, { type: 'gift' }, { type: 'bonus' },
    { type: 'throw in' }, { type: 'incentive' }, { type: 'netted' },
    { type: 'clawed back' }, { type: 'taken back' },
    { type: 'given back' }, { type: 'paid back' },
    { type: 'cut down' }, { type: 'trim' }, { type: 'price relief' },
    { type: '덤제공' }, { type: '덤작업' }, { type: '덤공사' },
    { type: '끼워주기' }, { type: '봉사로' }, { type: '봉사작업' },
    { type: '재능기부' }, { type: '사은품' }, { type: '증정' },
    { type: '선물로' }, { type: '혜택' }, { type: '업체부담' },
    { type: '우리가부담' }, { type: '흡수' }, { type: '떠안음' },
    { type: '감해줌' }, { type: '제해줌' }, { type: '절삭' },
    { type: '감산' }, { type: '감량' }, { type: '축감' },
    { type: '내림' }, { type: '깎임' }, { type: '떨어뜨린' },
    { type: '낮아짐' }, { type: '싸짐' }, { type: '특가' },
    { type: '프로모션' }, { type: '이벤트가' }, { type: '쿠폰적용' },
    { type: '포인트사용' },
    { decrementAmount: 30 }, { subtractionAmount: 30 },
    { subtractAmount: 30 }, { removalAmount: 30 }, { voidAmount: 30 },
    { creditAmount: 30 }, { reversalAmount: 30 },
    { rollbackAmount: 30 }, { clawbackAmount: 30 },
    { givebackAmount: 30 }, { paybackAmount: 30 },
    { 절감액: 30 }, { 경감액: 30 }, { 축소액: 30 }, { 하향액: 30 },
    { 깎은액: 30 }, { 반환액: 30 }, { 상계액: 30 }, { 덤액: 30 },
    { 증정액: 30 }, { 혜택액: 30 }, { 특가액: 30 }, { 쿠폰액: 30 },
    { 부담액: 30 }, { 흡수액: 30 },
    { 덤여부: '예' }, { 증정여부: '예' }, { 혜택여부: '예' },
    { 특가여부: '예' }, { 쿠폰여부: '예' }, { 봉사여부: '예' },
    { isBonus: true }, { hasBonus: true }, { isGift: true },
    { isPromo: true }, { isPromotion: true }, { isCoupon: true },
    { isAbsorbed: true },
    { value: -30 }, { total: -30 }, { price: -30 }, { sum: -30 },
    { percent: -30 }, { ratio: -30 }, { share: -30 },
    { alteration: -30 }, { amendment: -30 },
    { reconciliation: -30 }, { motion: -30 }, { variability: -30 },
    { delta: '△30만원' }, { delta: '▼30만원' }, { delta: '↓30만원' },
    { delta: '－30만원' }, { delta: '﹣30만원' },
    { delta: '30만원▼' }, { delta: '30만원↓' }, { delta: '[30만원]' },
    { type: '△30만원' },
    { genre: 'decrease' }, { classification: 'decrease' },
    { categorization: 'decrease' }, { segment: 'decrease' },
    { character: 'decrease' }, { attribute: 'decrease' },
    { purpose: 'decrease' }, { tier: 'decrease' },
    { stage: 'decrease' },
    { 구분: '감소' }, { 종류: '감소' }, { 유형: '감소' },
    { 분류: '감소' }, { 변동구분: '감소' }, { 처리구분: '감소' },
    { 상태: '감소' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { type: '증가' }, { type: '조정' },
    { type: '원복' }, { type: '복원' },
    { item: '서비스센터 가벽' }, { item: '무상동 가벽' },
    { item: '할인매장 가벽' }, { item: '덤프트럭 운반' },
    { adjustment: 30 }, { value: 30 }, { total: 30 }, { price: 30 },
    { percent: 30 }, { isDiscount: '아니오' }, { isDiscount: false },
    { refundable: '예' }, { creditScore: 700 },
    { 구분: '추가' }, { 종류: '추가' }, { stage: 'increase' },
    { tier: 'standard' }, { 상태: '완료' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round913-v486 ${n} checks ok`);
