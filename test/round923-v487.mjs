// 전수 40차 문서·게이트 축 회귀: 내부말 동의어 일반화(뒷수당·공로금·
// 협력금·협찬금·리워드, 땡겨/후려/뜯어먹는 돈·해먹은/빼돌린/횡령한
// 돈·먹은 돈, 눈탱이·바가지·덤터기·웃돈·거품 가격·뻥튀기 금액·
// 과다/과잉/이중청구, 자투리 돈·잔돈 챙기기, 실소득·총소득, 통장/계좌에
// 들어오는 돈, 깔아둔/쟁여둔/비축해둔 금액·비상/안전/운전/가용자금,
// 확보해야 할 금액·절대금액, 밑지는 거·제값·후려친 가격, 협상폭·
// 조정폭·깎아줄 여유·최대 양보액, 사무소 견적/제시 금액/단가·팀장/
// 반장/소장 단가·인건비/노무/재료/자재 단가, 이 아래로는 못 한다는
// 선언·양보는 여기까지·가격은 고정입니다(금액)·남는 건 없습니다,
// 상여금·격려금 손님 글 전용), 숫자·표기 변형(한자 숫자 二百万円·
// 拾五퍼센트, forty dollars·fifteen 퍼센트, 마아진·원아가 늘인 표기,
// 영문 복합어 일반화 Xmargin·Xprofit(nonprofit 제외)·Xbuffer·padding
// 금액·ebit·pretax income·take rate·pocketed·skim·rakeoff·slush
// fund·closing fee·floor value·no haggling·nonnegotiable, 중문
// 返点·返利·批发金额·内部金额·供应商价格, 일문
// 業者価格·外注費 금액형·人件費合計·希望価格·値引き幅·
// キックバック, 초성 ㅅㅅㅂ/ㅈㅈㅅ/ㅅㅈㅅ/ㅎㅁㄱ/ㄷㅅㄷ/ㅂㄱㅈ,
// 로마자 ppingttang·ssamjitdon·bagaji·geopum), 오탐 확인(거품 없는
// 가격·과다청구 없습니다·통장 사본·계좌로 입금 부탁·자재 단가 안내·
// 적자생존·흑자전환·300만원 아래로 해드립니다·nonprofit·marginal·
// 사무소 견적 2건), 업체 연락처 라벨·끝 설명·이름(공사담당·고객상담·
// 견적문의·예약문의, 주말/야간/새벽/언제든/상시/톡 가능, 문자주세요,
// 연락 바랍니다, 김철수 010-…·010-… 김철수·홍길동 대표 010-…,
// 0303 12자리)과 영문 꼬리 차단, 계좌 문장형 메모·내부말 칸, 감소
// 변동 어간(comped·forfeited·written off·on us·our treat·zero
// charge·no-cost·unpaid, 선심·인심·그냥해줌·안받음·청구안함·미청구·
// 무청구·영원/0원/제로처리·대납·대신냄·감당·손해보고·밑지고)과
// 변동량·종류 칸 이름 일반화(comp/forfeit 칸, outcome/result/
// disposition/treatment/handling·결과/처리/대응 종류 칸, count/
// quantity/rate/level/point/score/index 음수, completed·▲/+ 증가
// 표기 통과), 칸 쪼개기(뒷수당+10만원·거품+가격 30만원·사무소+
// 단가 25만원·unit+margin 15%) 3곳 판정 일치.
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

// A. 내부말 동의어·선언 일반화 차단
for (const w of ['뒷수당 10만원', '공로금 10만원', '협력금 10만원',
  '협찬금 10만원', '리워드 10만원', '상여금 10만원 넣어놨습니다',
  '격려금 10만원', '땡겨먹는 돈 40만원', '후려먹는 돈 40만원',
  '해먹은 돈 40만원', '뜯어먹는 돈 40만원', '뜯은 돈 40만원',
  '빼돌린 돈 40만원', '횡령한 돈 40만원', '유용한 돈 40만원',
  '먹은 돈 40만원', '먹은 금액 40만원', '손에 쥐는 액 40만원',
  '눈탱이 30만원', '바가지 30만원', '덤터기 30만원', '웃돈 30만원',
  '거품 가격 30만원', '거품 낀 금액 30만원', '뻥튀기 금액 30만원',
  '과다청구 30만원', '과잉청구 30만원', '이중청구 30만원',
  '자투리 돈 40만원', '잔돈 챙기기 40만원', '실소득 40만원',
  '총소득 300만원', '통장에 들어오는 돈 40만원',
  '통장으로 가는 돈 40만원', '계좌로 들어오는 돈 40만원',
  '깔아둔 금액 30만원', '깔아놓은 금액 30만원', '쟁여둔 금액 30만원',
  '비축해둔 금액 30만원', '대비해둔 금액 30만원', '비상자금 30만원',
  '안전자금 30만원', '운전자금 100만원', '가용자금 100만원',
  '여유자금으로 잡아둔 금액 30만원', '확보해야 할 금액 300만원',
  '확보할 금액 300만원', '지켜낼 금액 300만원', '절대금액 300만원',
  '사수해야 할 금액 300만원', '밑지는 거 40만원',
  '제값은 300만원입니다', '후려친 가격 300만원', '협상폭 20만원',
  '조정폭 20만원', '깎아줄 여유 20만원', '내려줄 여유 20만원',
  '줄여줄 여유 20만원', '양보 여유 20만원', '할인 여유 20만원',
  '최대 양보액 20만원', '최대양보금액 20만원',
  '양보 최대 금액 20만원', '협상 최대 금액 20만원',
  '인력사무소 견적 100만원', '사무소 견적 100만원',
  '사무소 제시 금액 100만원', '사무소 단가 25만원',
  '인력사무소 단가 25만원', '팀장 단가 25만원', '반장 단가 25만원',
  '소장 단가 25만원', '인건비 단가 25만원', '노무 단가 25만원',
  '재료 단가 10만원', '자재 단가 10만원',
  '이 아래로는 일 못 합니다', '이 밑으로는 거래 안 합니다',
  '300만원 아래는 안 됩니다', '300만원 밑은 안 돼요',
  '양보는 여기까지입니다', '할인은 여기까지입니다',
  '네고는 여기까지예요', '가격은 고정입니다 300만원',
  '금액은 고정이에요 300만원', '정해진 가격이라 못 바꿉니다',
  '깎아달라는 말씀은 어렵습니다', '싸게 해달라는 건 어렵습니다',
  '금액 조정은 안 해드립니다', '남는 게 하나도 없습니다',
  '남는 건 없습니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 숫자·표기 변형 차단 (한자 숫자·영문 숫자말 단위·늘인 표기·복합어·초성·로마자)
for (const w of ['업체 제시가 二百万円', '업체 제시가 二百万',
  '경비율 拾五퍼센트', '업체 제시가 forty dollars',
  '업체 제시가 fifteen 퍼센트', '마아진 15%', '원아 가 200만원',
  'ebit 40만원', 'pretaxincome 40만원', 'unitmargin 15%',
  'labormargin 15%', 'materialmargin 15%', 'crewmargin 15%',
  'sitemargin 15%', 'contractmargin 15%', 'quotemargin 15%',
  'bidmargin 15%', 'costmargin 15%', 'hiddenmargin 15%',
  'secretmargin 15%', 'hiddenprofit 40만원', 'secretprofit 40만원',
  'takerate 10%', 'companytake 40만원', 'mytake 40만원',
  'pocketamount 40만원', 'pocketed 40만원', 'intoourpocket 40만원',
  'skim 10만원', 'skimmed 10만원', 'rakeoff 10만원',
  'backhander 10만원', 'sweetener 10만원', 'greasemoney 10만원',
  'slushfund 10만원', 'payoffamount 10만원', 'hushmoney 10만원',
  'closingfee 10만원', 'completionfee 10만원', 'dealfee 10만원',
  'safetybuffer 30만원', 'pricepadding 30만원',
  'paddedamount 30만원', 'floorvalue 300만원',
  'minimumvalue 300만원', 'targetvalue 300만원',
  'reservevalue 300만원', 'bottomvalue 300만원',
  'leastacceptable 300만원', 'nohaggling',
  'nonnegotiableprice 300만원', 'pricenotnegotiable',
  'cannotdiscountmore', 'bestdealwecando 300만원',
  'lowestofferwecanmake 300만원',
  '返点 10만원', '返利 10만원', '批发金额 200만원',
  '内部金额 30만원', '供应商价格 200만원', '分包价格 200만원',
  '工价 25만원', '業者価格 200만원',
  '協力会社価格 200만원', '外注費 100만원', '人件費合計 100만원',
  '材料費合計 100만원', '希望価格 300만원', '値引き限界 20만원',
  '値引き幅 20만원', 'キックバック 10만원', 'リベート 10만원',
  'バッファー 30만원', '予備金額 30만원', '余裕金額 30만원',
  'ㅅㅅㅂ 10만원', 'ㅈㅈㅅ 300만원', 'ㅅㅈㅅ 300만원',
  'ㅎㅁㄱ 300만원', 'ㄷㅅㄷ 10만원', 'ㅂㄱㅈ 30만원',
  'ㄱㅍㄱ 30만원', 'ㅅㅇㄱ 10만원', 'ㅂㅅㅈㄱ 30만원',
  'ppingttang 10만원', 'ssamjitdon 40만원', 'seongsabi 10만원',
  'maechuraek 300만원', 'silsuip 40만원', 'silsodeuk 40만원',
  'bagaji 30만원', 'geopum 30만원', 'dwitsudang 10만원',
  'bisangjageum 30만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 확인 — 이름·상호·안내 문구·경계 표현
for (const w of ['김거품 사장님', '거품인테리어 현장',
  '바가지인테리어 현장', '김바가지 사장님', '실수입인테리어 현장',
  '통장 사본 보내드립니다', '계좌로 입금 부탁드립니다',
  '통장에 입금 확인했습니다', '상여금 안내드립니다',
  '격려금 안내', '협력금 안내드립니다', '리워드 안내',
  '웃돈 없이 진행합니다', '거품 없는 가격입니다',
  '과다청구 없습니다', '이중청구 없습니다', '자투리 자재 반납',
  '잔돈은 돌려드립니다', '총수입 증빙 제출 안내',
  '실소득 증빙 안내', '비상자금 통장 안내', '운전자금 안내',
  '확보해야 할 공간 3평', '절대금액 안내', '협상폭 안내',
  '조정폭 안내', '여유 공간 20센티', '사무소 주소 안내',
  '사무소 견적 2건 안내', '팀장님 연락처', '반장님 현장',
  '자재 단가 안내드립니다', '재료 단가 상담', '인건비 포함입니다',
  '노무비 포함입니다', '최종 가격입니다 300만원',
  '가격은 300만원으로 고정해 드립니다', '300만원 아래로 해드립니다',
  '더 싸게 해드립니다', '양보 운전 부탁드립니다',
  '손해보험 가입 안내', '적자생존 현장', '흑자전환 안내',
  '남는 자재 반납', '하나도 남김없이 치워드립니다',
  '남는 건 없이 깨끗이 치워드립니다', '전혀 문제 없습니다',
  '고정 가격 안내드립니다', '정찰제 가격입니다',
  'nonprofit 안내', 'marginal 안내', '人工费 100万', '外注費 안내',
  '총금액 300만원입니다', '예상 비용 300만원입니다',
  '소개비 없습니다', '수수료 없습니다', '최저가 보장 안내드립니다',
  '할인 20만원 해드립니다', '가격 조정 상담 가능합니다',
  '협상 가능합니다', '300만원 가벽 철거', '안전 선반 설치',
  '신호등 앞 현장']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 새 내부말·칸 쪼개기가 문서 정화·보여주기에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '뒷수당 10만원, 거품 가격 30만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '뒷수당 10만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('뒷수당') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mSplit = buildShowModel({ ...c, clientName: '거품', location: '가격 30만원 현장' }, k);
  ok(!JSON.stringify(mSplit).includes('가격 30만원') && showModelLeaks(mSplit).length === 0,
    '보여주기 칸 쪼개기 정화');
  ok(showModelLeaks({ client: '뒷수당', site: '10만원 현장' }).length > 0,
    '보여주기 누출 검사 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '사무소', site: '단가 25만원 현장' }).length > 0,
    '보여주기 사무소 단가 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'unit', site: 'margin 15% 현장' }).length > 0,
    '보여주기 unitmargin 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '적자생존 현장' }).length === 0,
    '보여주기 적자생존 오탐 없음');
  ok(showModelLeaks({ client: '거품 없는 가격입니다' }).length === 0,
    '보여주기 거품 없는 가격 오탐 없음');
  ok(showModelLeaks({ client: '사무소 견적 2건 안내' }).length === 0,
    '보여주기 사무소 견적 건수 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// E. 업체 연락처 라벨·끝 설명·이름, 계좌 문장형 메모·내부말 칸
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 주말 가능',
    '010-1234-5678 야간 가능', '010-1234-5678 새벽 가능',
    '010-1234-5678 언제든 가능', '010-1234-5678 상시 가능',
    '010-1234-5678 톡 가능', '010-1234-5678 문자주세요',
    '010-1234-5678로 연락 바랍니다', '010-1234-5678 연락 바랍니다',
    '010-1234-5678 전화 바랍니다', '공사담당 010-1234-5678',
    '현장담당 010-1234-5678', '고객상담 010-1234-5678',
    '상담문의 010-1234-5678', '견적문의 010-1234-5678',
    '예약문의 010-1234-5678', '010-1234-5678 김철수',
    '김철수 010-1234-5678', '홍길동 대표 010-1234-5678',
    '김철수 사장님 010-1234-5678', '0303-1234-5678',
    '010-1234-5678 (휴대폰)', '휴대폰: 010-1234-5678',
    '010 1234 5678', '01012345678', '1588-1234 상담']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['010-12345-5678', '011-1234-56789',
    '010-abcd-5678', '전화번호 없음', '010-1234-5678 abcdef',
    '02-12345-6789', '1588-123', '1588-12345', '999-1234-5678',
    '010-1234-5678 내선 abc', '010-1234-5678 (xyz)',
    '뒷수당 10만원 010-1234-5678', '0303-123-4567']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901-23 홍길동',
    '국민은행 123456-78-901234', '카카오뱅크 3333-01-1234567',
    '입금은 계약 후 안내드립니다', '계좌는 계약서에 적어드립니다',
    '현금 영수증 발행해 드립니다', '카드 결제 가능합니다',
    '세금계산서 발행 가능합니다', '입금 확인 후 착공합니다',
    '잔금은 검수 후 부탁드립니다', '계약금 10% 입금 부탁드립니다',
    '완료 후 3일 안에 입금 부탁드립니다',
    '입금은 계좌이체로 부탁드립니다', '통장 사본은 계약 때 드립니다',
    '계좌번호는 문자로 보내드립니다', '농협 12345678901',
    '우리 1002-123-456789 홍길동']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌·메모 견적 유지: ${account}`);
  }
  for (const account of ['농협 123-4567', '농협 1234567', '123-456',
    '계좌 12345', '농협 abc', '12345678901234567',
    '뒷수당 10만원 농협 123-4567-8901']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `깨진·내부말 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// F. 감소 변동 어간·칸 이름·종류 칸·음수 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'comped' }, { type: 'forfeited' },
    { type: 'written off' }, { type: 'on us' }, { type: 'our treat' },
    { type: 'zero charge' }, { type: 'no-cost' },
    { type: 'cost-free' }, { type: 'charge-free' },
    { type: 'unpaid' }, { type: '선심' }, { type: '인심' },
    { type: '그냥해줌' }, { type: '안받음' }, { type: '안받는작업' },
    { type: '돈안받음' }, { type: '비용안받음' },
    { type: '청구안함' }, { type: '미청구' }, { type: '무청구' },
    { type: '영원처리' }, { type: '0원처리' }, { type: '제로처리' },
    { type: '대납' }, { type: '대신냄' }, { type: '업체가냄' },
    { type: '우리가냄' }, { type: '감당함' },
    { type: '손해보고해줌' }, { type: '밑지고해줌' },
    { compAmount: 30 }, { forfeitAmount: 30 },
    { 선심액: 30 }, { 인심액: 30 }, { 미청구액: 30 },
    { 무청구액: 30 }, { 대납액: 30 }, { 감당액: 30 },
    { 안받는액: 30 }, { 선심여부: '예' }, { 미청구여부: '예' },
    { 대납여부: '예' }, { isComp: true }, { isForfeited: true },
    { outcome: 'decrease' }, { result: 'decrease' },
    { disposition: 'decrease' }, { treatment: 'decrease' },
    { handling: 'decrease' }, { 결과: '감소' }, { 처리: '감소' },
    { 대응: '감소' }, { count: -30 }, { quantity: -30 },
    { qty: -30 }, { rate: -30 }, { level: -30 }, { point: -30 },
    { score: -30 }, { index: -30 }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'completed' }, { type: '추가' }, { type: '증가' },
    { item: '선심인테리어 가벽' }, { item: '대납동 가벽' },
    { outcome: 'increase' }, { result: '추가' }, { 결과: '완료' },
    { count: 30 }, { rate: 30 }, { delta: '+30만원' },
    { delta: '▲30만원' }, { delta: '↑30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round923-v487 ${n} checks ok`);
