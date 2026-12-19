// 전수 29차 문서·게이트 축 회귀: 내부말 동의어(내 손에 들어오는 돈·
// 원금/투자비 회수 불가·지출액/나간 돈/실행 총액/업체 지급액, 더 못
// 깎는 하한 선언·최종선, 비상용/여분/완충 넣어둔 금액·대비 금액,
// 소개해준 분께 드리는 돈), 영문 hidden fee/secret price/internal
// rate/payout/expense 단수·net earnings, 중문 净赚, 초성·로마자 확장,
// 오탐 해소(카드 결제 수수료·버퍼링·인센티브/캐시백 안내·예비비 통장·
// 총비용 합계·인건비 포함), 변동 줄 칸 쪼개기, 시세 밴드 없는 극단
// 금액 정합 확인, 내용증명 수신인, 계약 전화번호 모양, 배차 층수
// 정수, 감소 변동 표기 변형, 지원금 필수 칸, 우회 서명 계산 전체 바인딩.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, finalQuoteReady,
  materialSpecText, dispatchMessage, changeMessage, contentCertDraft,
  coherenceSignature,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid } from '../src/lib/gateBypass.js';
import { SUBSIDY_CHECKS } from '../src/lib/subsidy.js';

// 업체 정보 목 — 체크섬 맞는 사업자번호는 알고리즘으로 만든다 (실제 값 아님).
const makeBiz = (nine) => {
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(nine[i]) * w[i];
  sum += Math.floor((Number(nine[8]) * 5) / 10);
  return nine + String((10 - (sum % 10)) % 10);
};
const GOOD_BIZ = makeBiz('123456789');
const store = {
  'aiSiteManager.supplier': JSON.stringify({
    name: '우리업체', owner: '홍길동', bizNo: GOOD_BIZ,
    phone: '010-0000-0000', address: '안동시 테스트로 1', account: '',
  }),
};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};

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

// A. 내부말 동의어 차단
for (const w of ['내 손에 들어오는 돈 40만원', '손에 들어오는 금액 40만원',
  '원금 회수도 안 됩니다', '투자비 회수가 안 됩니다', '투자금 회수 불가입니다',
  '지출액 200만원', '실제 지출액 200만원', '나간 돈 200만원', '쓴 돈 200만원',
  '사용한 비용 200만원', '경비 총액 200만원', '실행 총액 200만원',
  '업체 지급액 200만원', '외주 지급액 200만원', '하청 지급액 200만원',
  '더 이상은 못 깎습니다', '여기서 더 깎으면 안 돼요', '더 깎아드릴 수 없습니다',
  '이 가격이 마지막입니다', '최종선 300만원', '마지막 선 300만원',
  '지킬 선 300만원', '넘을 수 없는 선 300만원', '깎아줄 여지가 없습니다',
  '가격 조정 여지가 없습니다', '양보 못합니다', '할인 불가입니다',
  '네고 불가입니다', '이 아래 가격은 없습니다',
  '비상용으로 잡은 금액 30만원', '혹시 몰라 넣어둔 금액 30만원',
  '여유로 넣어둔 금액 30만원', '안전하게 잡아둔 금액 30만원',
  '넉넉히 잡아둔 금액 30만원', '두둑히 잡은 금액 30만원',
  '빡빡하게 잡은 금액 30만원', '여분을 둔 금액 30만원',
  '여분으로 30만원 넣어놨습니다', '완충으로 30만원',
  '리스크 대비 금액 30만원', '위험 대비 금액 30만원', '변동 대비 금액 30만원',
  '추가 비용 대비 30만원 넣어놨습니다',
  '소개해준 분께 드리는 돈 10만원', '중간에 떼어주는 돈 10만원',
  '중개해준 분 몫 10만원', '영업해준 사람 몫 10만원',
  '소개한 분께 10만원 드립니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 영문·중문·초성·로마자 변형 차단
for (const w of ['hidden fee 10만원', 'secret price 300만원',
  'internal rate 25만원', 'our rate 25만원', 'company rate 25만원',
  'supplier rate 25만원', 'subcontractor rate 25만원',
  'labor expense 100만원', 'material expense 100만원',
  'total expense 200만원', 'actual expense 200만원',
  'payout 200만원', 'pay out to crew 200만원',
  'net earnings 40만원', 'gross earnings 40만원',
  '净赚 40万', 'ㄴㄴㄷ 40만원', 'ㅇㅂㄱ 30만원', 'ㄴㄱㅎㄱ 10만원',
  'ㅂㅅㄱ 30만원', 'ㅅㅈㄱ 300만원', 'namneun don 40만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// 일당 영문·중문 변형은 손님 글 전용 — 인부 안내에서는 받는 사람 정보다.
for (const w of ['daily rate 25만원', 'labor rate 25만원', 'crew rate 25만원',
  'worker rate 25만원', 'man-day 25만원', '日工资 25万', '每人每天 25万']) {
  ok(copyGateForText(w).ok === false, `일당 변형 차단: ${w}`);
  ok(copyGateForText(w, { client: false }).ok === true, `인부 안내 일당 변형 통과: ${w}`);
}
// C. 정상 말 오탐 해소
for (const w of ['카드 결제 수수료는 손님 부담입니다', '결제 수수료 안내',
  '버퍼링 안내', '인센티브 안내', '캐시백 안내', '예비비 통장 안내',
  '예비비 적립 안내', '총비용은 300만원입니다', '총 공사비 300만원입니다',
  '소요 금액은 300만원입니다', '인건비 포함 금액입니다', '자재비 포함입니다',
  '노무비 포함입니다', '지출 증빙 서류를 드립니다',
  '실제 비용이 늘면 미리 말씀드립니다', '추가 비용은 없습니다',
  '소개해준 분께 감사 인사를 전했습니다', '양보 못 하는 부분은 없습니다',
  '최종 금액 300만원입니다', '가격 조정 가능합니다', '네고 가능합니다',
  '여유 자재 포함입니다', '예비 자재 포함입니다', '완충재 포함입니다',
  'expense 안내', 'rate 안내', 'payout 안내']) {
  // expense 단수는 금액이 안 붙어도 내부말이라 안내 문구도 막는다.
  ok(copyGateForText(w).ok === (w !== 'expense 안내'), `정상 글 판정: ${w}`);
}

// D. 변동 줄 칸 쪼개기 — 김원 다음 줄 가나다 작업
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  const kCh = {
    ...k,
    changeLogs: [
      { item: '김원', agreed: true },
      { item: '가나다 작업', agreed: true },
      { item: '가벽 추가', agreed: true },
    ],
  };
  const doc = buildQuote(c, kCh);
  ok(doc.changeLines[1].item === '합의한 현장 변동', '변동 줄 쪼개기 정화');
  ok(doc.changeLines[2].item === '가벽 추가', '정상 변동 줄 유지');
  ok(copyGateForText(quoteText(doc, kCh)).ok === true, '견적서 변동 쪼개기 복사 통과');
}

// E. 시세 밴드 없는 극단 금액 — 정합 확인 없이는 확정·발송 금지
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(finalQuoteReady(c, k).ready === true, '정상 확정 유지');
  const pay = (p) => ({
    deposit: { ratio: 30, amount: Math.round(p * 0.3) },
    mid: { ratio: 40, amount: Math.round(p * 0.4) },
    balance: { ratio: 30, amount: p - Math.round(p * 0.3) - Math.round(p * 0.4) },
  });
  for (const p of [99999, 999999]) {
    const kk = {
      ...k, clientPrice: p, finalPrice: p, vatAmount: 0,
      marketBand: null, sanity: null, payments: pay(p),
    };
    ok(finalQuoteReady(c, kk).ready === false, `극단 금액 확정 금지: ${p}`);
    ok(docGate(c, kk, 'quote').ok === false, `극단 금액 견적 게이트 차단: ${p}`);
    // 확인 서명을 남기면 정당한 큰 금액으로 열 수 있다.
    const acked = { ...c, coherenceAck: coherenceSignature(c, kk) };
    ok(docGate(acked, kk, 'quote').ok === true, `극단 금액 확인 후 통과: ${p}`);
  }
  // 올수리급 금액(24평 6,000만원)은 확인 없이도 막지 않는다.
  const kk6 = {
    ...k, clientPrice: 6000, finalPrice: 6000, vatAmount: 0,
    marketBand: null, sanity: null, payments: pay(6000),
  };
  ok(docGate(c, kk6, 'quote').ok === true, '올수리급 금액 오탐 없음');
}

// F. 내용증명 수신인·계약 전화번호 모양
{
  const c = {
    ...mk(), stage: 'balance', contractDate: '2026-11-01',
    completedDate: '2026-11-20', clientName: '김철수',
  };
  const k = fullCalc(c);
  const kk = { ...k, finalPrice: 300, paid: 100 };
  ok(docGate(c, kk, 'cert').ok === true, '정상 내용증명 유지');
  ok(contentCertDraft(c, kk).includes('수신: 김철수'), '내용증명 수신인 표시');
  ok(docGate({ ...c, clientName: '' }, kk, 'cert').ok === false, '수신인 없는 내용증명 차단');
  ok(docGate({ ...c, clientName: '실수령 사장님' }, kk, 'cert').ok === false, '수신인 내부말 차단');
  ok(!contentCertDraft({ ...c, clientName: '실수령 사장님' }, kk).includes('실수령'),
    '내용증명 수신인 정화');

  const cc = {
    ...mk(), finalQuote: true, clientName: '김철수',
    clientPhone: '010-1234-5678', businessName: '우리집', contractDate: '2026-12-19',
  };
  const kc = fullCalc(cc);
  ok(docGate(cc, kc, 'contract').ok === true, '정상 계약 유지');
  ok(docGate({ ...cc, clientPhone: 'abc' }, kc, 'contract').ok === false, '글자 전화번호 계약 차단');
  ok(docGate({ ...cc, clientPhone: '123' }, kc, 'contract').ok === false, '짧은 전화번호 계약 차단');
  ok(docGate({ ...cc, clientPhone: '' }, kc, 'contract').ok === true, '전화번호 없는 계약 유지');
  ok(docGate({ ...cc, clientPhone: '054-123-4567' }, kc, 'contract').ok === true, '유선번호 계약 유지');
}

// G. 배차 층수 정수·감소 변동 표기
{
  const c = {
    ...mk(), location: '안동 101호', startDate: '2099-01-01',
    lifting: { floor: 2, elevator: 'no' },
  };
  const k = fullCalc(c);
  ok(docGate(c, k, 'dispatch').ok === true, '정상 배차 유지');
  const cDec = { ...c, lifting: { floor: 2.7, elevator: 'no' } };
  ok(docGate(cDec, k, 'dispatch').ok === false, '소수 층수 배차 차단');
  ok(dispatchMessage(cDec, k).includes('층수 확인 필요'), '소수 층수 반올림 표시 금지');
  ok(dispatchMessage(c, k).includes('지상 2층'), '정수 층수 표시 유지');

  for (const type of ['decrease', 'Decrease', 'DECREASE', '감소']) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type };
    const cc = { ...mk(), changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${type}`);
  }
  const logUp = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase' };
  const cUp = { ...mk(), changeLogs: [logUp] };
  ok(docGate(cUp, k, 'change', changeMessage(cUp, logUp)).ok === true, '추가 변동 문자 유지');
}

// H. 지원금 필수 칸 — 대표자·소재지·공급자 대표자/연락처
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  const cs = {
    ...c, startDate: '2099-01-01',
    subsidyApplicant: {
      shopName: '가게', owner: '김철수', bizNo: GOOD_BIZ,
      closeDate: '2026-01-01', address: '안동시 테스트로 2', areaSqm: 79,
    },
  };
  cs.subsidyCheck = {};
  SUBSIDY_CHECKS.forEach((x) => { cs.subsidyCheck[x.id] = true; });
  ok(docGate(cs, k, 'subsidy').ok === true, '정상 지원금 서류 유지');
  for (const [label, patch] of [
    ['신청인 대표자 없음', { owner: '' }],
    ['신청인 소재지 없음', { address: '' }],
  ]) {
    const cc = { ...cs, location: '', subsidyApplicant: { ...cs.subsidyApplicant, ...patch } };
    ok(docGate(cc, k, 'subsidy').ok === false, `지원금 게이트 차단: ${label}`);
  }
  // 소재지는 현장 주소로 대신할 수 있다.
  const cLoc = { ...cs, location: '안동 101호', subsidyApplicant: { ...cs.subsidyApplicant, address: '' } };
  ok(docGate(cLoc, k, 'subsidy').ok === true, '지원금 소재지 현장 주소 대체 유지');
  // 공급자 대표자·연락처가 비면 제출 서류에 자리표시가 찍힌다.
  const saved = store['aiSiteManager.supplier'];
  store['aiSiteManager.supplier'] = JSON.stringify({
    name: '우리업체', owner: '', bizNo: GOOD_BIZ, phone: '', address: '', account: '',
  });
  ok(docGate(cs, k, 'subsidy').ok === false, '공급자 대표자·연락처 없는 지원금 차단');
  store['aiSiteManager.supplier'] = saved;
  ok(docGate(cs, k, 'subsidy').ok === true, '공급자 정보 복원 후 지원금 유지');
}

// I. 우회 서명 — 계산 전체·케이스 공종 바인딩
{
  const c = mk();
  const k = fullCalc(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  ok(gateBypassValid(c, k, 'quote') === true, '우회 유효 유지');
  ok(gateBypassValid({ ...c, trade: 'wallpaper' }, k, 'quote') === false,
    '우회 무효: 케이스 공종 변경');
  for (const f of ['rangeMin', 'rangeMax', 'displayClientPrice', 'netProfit',
    'marginPercent', 'minimumDefense', 'engineFloorPrice', 'customPrice',
    'demolitionScopeKind', 'interiorStyle', 'excludedAmount', 'adjustDays',
    'estimateStage', 'missingInfos', 'customerQuestions', 'bidNote']) {
    ok(gateBypassValid(c, { ...k, [f]: '변경' }, 'quote') === false,
      `우회 무효: 계산 칸 변경 ${f}`);
  }
  // 같은 입력으로 다시 계산한 값은 우회를 죽이지 않는다.
  ok(gateBypassValid(c, fullCalc(c), 'quote') === true, '재계산 후 우회 유지');
}

// J. 새 내부말 전 경로 동기화
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '지출액 200만원, 최종선 300만원').ok === false,
    '견적 글 새 내부말 차단');
  const cName = {
    ...c, clientName: '지출액 사장님', businessName: '우리집', contractDate: '2026-12-19',
  };
  ok(docGate(cName, k, 'contract').ok === false, '계약 손님 이름 새 내부말 차단');
  ok(!contractText(cName, k).includes('지출액'), '계약서 새 내부말 정화');
  const spec = materialSpecText(c, k, '자재', ['지출액 200만원', 'hidden fee 10만원', '타일 600각']);
  ok(spec === '자재\n타일 600각', '자재 사양 새 내부말 줄 제거');
  const m = buildShowModel(
    { ...c, clientName: '지출액 200만원 사장님', location: '최종선 300만원 현장' }, k);
  ok(!JSON.stringify(m).includes('지출액') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  // 정상 말은 보여주기 누출로 잡히지 않는다.
  const mOk = buildShowModel(
    { ...c, clientName: '김철수', location: '버퍼링 안내 현장' }, k);
  ok(showModelLeaks(mOk).length === 0, '보여주기 정상 말 오탐 없음');
}

console.log(`round813-v476 ${n} checks ok`);
