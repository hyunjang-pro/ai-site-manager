// 전수 38차 문서·게이트 축 회귀: 내부말 동의어 일반화(마크업·주머니에
// 들어오는/가는 돈·손에 잡히는 돈·가격에 얹은/덧붙인/플러스로 잡은
// 금액·견적에 녹인 금액·끼워 둔 금액·중간에서 먹는 돈·중간상인 몫·
// 벌어먹고 사는 돈, 광고비/마케팅비/홍보비/가맹비/로열티/촌지/봉투값/
// 인사비/급행료/편의비/활동비/슬러시펀드/공작금/로비자금/수고비/
// 기회비용/매몰비용 금액형, 인건비율/자재비율/관리비율·여유율/예비율/
// 완충율/쿠션율/할증률/가산율, 공임 금액형, 이 가격이면 남는 장사·
// 내려주면 밑지는 선언, 최소로/가장 낮게 받을 수 있는 금액·최대한
// 낮춘 금액·더는 낮출/줄일 수 없다는 선언·협상 여지는 없다는 선언·
// 이 금액이 바닥이라는 선언·지켜야 하는 선·넘으면 안 되는 금액,
// 하루 인건비·예비/여유/완충 자재비·잡비로/관리비로 넣어둔 금액,
// 안전액/목표액/방어액/최저액/최소액/바닥액/한계액/양보액/네고액/
// 소개액/중개액/사례액 액 접미 일반화), 숫자·표기 변형(₩ 금액·
// 2십5만원/2백만원 혼합 표기·margin fifteen percent·초성 ㅇㄱㅂ/ㅎㅎㅇ/
// ㅅㅇㅇ/ㄴㄴㅁ/ㅎㅊㄷㄱ/ㅇㅈㄷㄱ·로마자 -aek 접미·namneunmok·
// chaenggyeodon·영문 brokerage fee·payback amount·no discount·
// discount/negotiation impossible·cannot lower price), 오탐 확인
// (마크업인테리어·김마크업 사장님·광고비/수고비 안내·공임나라·김공임
// 사장님·인건비 포함·가격 조정 상담 가능·남는 거 없이 깨끗이
// 치워드립니다·먹는 거 없이 작업합니다), 업체 연락처 끝 설명
// (오전/오후/평일·로 전화 주세요)과 내선 뒤 글자 차단, 연락처·계좌
// 칸 내부말 차단(정화로 조용히 비지 않게), 감소 변동 어간(무료·덤·
// 삭여·음수·forgave·removal·cut price)과 변동량 칸 이름 일반화
// (adjust/modification/revision/correction/settlement/profit/margin
// 음수, 양수는 통과), 플래그 칸 일반화(isFree·isGratis·
// isComplimentary·isCancelled·무상여부/공짜여부/서비스여부 예),
// 단위 낀 괄호 음수·뒤 마이너스((30만원)·30만원-), 칸 쪼개기
// (마크업+15%·주머니에 들어오는+돈 40만원) 3곳 판정 일치.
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
for (const w of ['마크업 15%', '마크업율 15%', '마크업 금액 40만원',
  '주머니에 들어오는 돈 40만원', '주머니로 남는 돈 40만원',
  '손에 잡히는 돈 40만원', '사장님 주머니로 가는 돈 40만원',
  '내 주머니로 가는 돈 40만원', '벌어먹고 사는 돈 40만원',
  '먹고사는 돈 40만원',
  '가격에 얹은 돈 30만원', '견적에 얹은 금액 30만원',
  '위에 얹은 금액 30만원', '덧붙인 금액 30만원',
  '플러스로 잡은 금액 30만원', '여분으로 잡은 금액 30만원',
  '견적에 녹인 금액 30만원', '가격에 녹여 넣은 금액 30만원',
  '끼워 둔 금액 30만원', '중간에서 먹는 돈 10만원',
  '중간에서 떼는 돈 10만원', '중간상인 몫 10만원',
  '광고비 10만원 넣어놨습니다', '마케팅비 10만원', '홍보비 10만원',
  '가맹비 10만원', '로열티 10만원', '촌지 10만원', '봉투값 10만원',
  '인사비 10만원', '인사금 10만원', '급행료 10만원', '편의비 10만원',
  '활동비 10만원', '영업활동비 10만원', '슬러시펀드 10만원',
  '공작금 10만원', '로비자금 10만원', '접대성 경비 10만원',
  '수고비 10만원', '수고료 10만원', '고생비 10만원',
  '기회비용 40만원', '매몰비용 40만원',
  '인건비율 30%', '자재비율 40%', '노무비율 30%', '재료비율 40%',
  '관리비율 5%', '여유율 10%', '예비율 10%', '완충율 10%',
  '쿠션율 10%', '할증률 10%', '할증액 30만원', '가산율 10%',
  '가산액 30만원', '공임 200만원', '공임비 200만원',
  '시공 공임 200만원',
  '이 가격이면 남는 장사입니다', '이 금액이면 남습니다',
  '내려주면 밑집니다', '깎아주면 밑져요', '밑지는 가격입니다',
  '최소로 받을 수 있는 금액 300만원', '받을 수 있는 가장 낮은 금액 300만원',
  '해드릴 수 있는 가장 낮은 가격 300만원',
  '가장 낮게 해드릴 수 있는 금액 300만원', '최대한 낮춘 금액 300만원',
  '더는 낮출 수 없는 가격입니다', '가격은 더 못 낮춥니다',
  '금액은 더 못 줄입니다', '더 줄일 수 없는 금액입니다',
  '협상 여지는 없습니다', '조정 여지는 없습니다', '할인 여지는 없습니다',
  '이 금액이 바닥입니다', '이 가격이 바닥입니다',
  '지켜야 하는 선 300만원', '넘으면 안 되는 금액 300만원',
  '넘어서는 안 되는 선 300만원',
  '하루 인건비 100만원', '하루 노무비 100만원', '인건비 하루 100만원',
  '예비 자재비 30만원', '여유 자재비 30만원', '완충 자재비 30만원',
  '잡비로 30만원', '관리비로 30만원 넣어놨습니다',
  '안전액 300만원', '목표액 300만원', '방어액 300만원',
  '최저액 300만원', '최소액 300만원', '바닥액 300만원',
  '한계액 300만원', '양보액 20만원', '네고액 20만원',
  '할인액 한계 20만원', '깎아줄 액 20만원', '소개액 10만원',
  '중개액 10만원', '수수액 10만원', '사례액 10만원',
  '접대액 10만원', '감사액 10만원']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 숫자·표기 변형 차단 (₩·혼합 표기·영문 숫자말·초성·로마자·영문)
for (const w of ['남는 거 ₩400,000', '업체 제시가 ₩2,000,000',
  '인부당 단가 2십5만원', '업체 제시가 2백만원', '최소 보장액 3백만원',
  'margin fifteen percent', 'profit forty manwon',
  'ㅇㄱㅂ 200만원', 'ㅎㅎㅇ 300만원', 'ㅅㅇㅇ 40만원',
  'ㄴㄴㅁ 40만원', 'ㅎㅊㄷㄱ 25만원', 'ㅇㅈㄷㄱ 25만원',
  'wongaaek 200만원', 'majinaek 40만원', 'hahanaek 300만원',
  'namneunmok 40만원', 'chaenggyeodon 40만원',
  'brokerage fee 10만원', 'payback amount 20만원', 'no discount',
  'discount impossible', 'negotiation impossible',
  'price negotiation impossible', 'cannot lower price',
  'cannot reduce price']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 확인 — 이름·상호·안내 문구·청소/식사 문맥
for (const w of ['마크업인테리어 현장', '김마크업 사장님',
  '광고비 안내드립니다', '마케팅 안내드립니다', '홍보 안내드립니다',
  '수고비 안내드립니다', '수고하셨습니다', '고생하셨습니다',
  '공임 안내드립니다', '공임나라 현장', '김공임 사장님',
  '인건비 포함 300만원', '자재비 포함 100만원',
  '총금액 약 300만원입니다', '총금액 2백만원입니다',
  '계약금 30만원입니다', '잔금 270만원입니다',
  '할인 20만원 해드립니다', '최대 20만원 할인해 드립니다',
  '가격 조정 상담 가능합니다', '금액 조정 상담 가능합니다',
  '협상 가능합니다', '할인 상담 가능합니다',
  '남는 거 없이 깨끗이 치워드립니다', '먹는 거 없이 작업합니다',
  '남는 거 있으면 챙겨주세요', '남는 거 3개 챙겨주세요',
  '손에 쥐는 도구 챙기세요', '주머니 사정 봐주세요',
  '김실속 사장님', '실속인테리어 현장', '업체 견적 비교해 보세요',
  '최저가 보장 안내드립니다', '소개비 없습니다', '수수료 없습니다',
  '안전 선반 설치', '신호등 앞 현장', '300만원 가벽 철거']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·칸 쪼개기가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '마크업 15%, 광고비 10만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '마크업 15% 사장님' }, k);
  ok(!JSON.stringify(m).includes('마크업') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mSplit = buildShowModel({ ...c, clientName: '주머니에 들어오는', location: '돈 40만원 현장' }, k);
  ok(!JSON.stringify(mSplit).includes('돈 40만원') && showModelLeaks(mSplit).length === 0,
    '보여주기 칸 쪼개기 정화');
  ok(showModelLeaks({ client: '마크업', site: '15% 현장' }).length > 0,
    '보여주기 누출 검사 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '광고비 안내드립니다' }).length === 0,
    '보여주기 광고비 안내 오탐 없음');
  const mName = buildShowModel({ ...c, clientName: '김마크업 사장님' }, k);
  ok(mName.client.includes('김마크업') && showModelLeaks(mName).length === 0,
    '보여주기 김마크업 이름 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 업체 연락처 끝 설명·내선, 연락처·계좌 칸 내부말
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 오전', '010-1234-5678 오후',
    '010-1234-5678 평일', '010-1234-5678 주말',
    '연락처 010-1234-5678로 전화 주세요', '010-1234-5678로 연락 주세요',
    '054-123-4567 내선번호 12', '054-123-4567 내선 12',
    '010-1234-5678', '문의처 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['010-1234-5678 내선 abc', '054-123-4567 ext. abc',
    '010-1234-5678 (원가 200만원)', '원가 010-1234-5678',
    '마진 010-1234-5678', 'abc', '010-1234-56789']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901', '입금은 카드로도 됩니다',
    '세금계산서 발행해 드립니다', '카드만 가능합니다']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌·메모 견적 유지: ${account}`);
  }
  for (const account of ['원가 123-4567-8901',
    '농협 123-4567-8901 원가 200만원', 'abc', '농협', '농협 123-456']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 어간·칸 이름·플래그·음수 표기 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: '무료' }, { type: '무료 제공' },
    { type: '덤' }, { type: '덤으로' }, { type: '삭여' },
    { type: '음수 30' }, { type: '부호 -' },
    { type: 'forgave' }, { type: 'removal' }, { type: 'cut price' },
    { adjustAmount: -30 }, { modification: -30 },
    { revisionAmount: -30 }, { correctionAmount: -30 },
    { settlementAmount: -30 }, { profit: -30 }, { margin: -30 },
    { isFree: true }, { isGratis: true }, { isComplimentary: true },
    { isCancelled: true },
    { 무상여부: '예' }, { 공짜여부: '예' }, { 서비스여부: '예' },
    { 무료여부: '예' },
    { type: '(30만원)' }, { type: '30만원-' },
    { delta: '(30만원)' }, { delta: '30만원-' },
    { sign: '음수' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: '추가' }, { type: '증가' }, { type: '조정' },
    { type: '원복' }, { type: '복원' },
    { adjustment: 30 }, { adjustAmount: 30 }, { balanceAmount: 30 },
    { isDiscount: '아니오' }, { isDiscount: false },
    { refundable: '예' }, { item: '서비스센터 가벽' },
    { item: '무상동 가벽' }, { item: '할인매장 가벽' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round903-v485 ${n} checks ok`);
