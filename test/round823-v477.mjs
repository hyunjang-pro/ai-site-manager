// 전수 30차 문서·게이트 축 회귀: 내부말 동의어(남는 몫·투입된 돈·
// 들어간 총액·지급해야 할 돈·업체에 나갈 금액·인건비 총액·구입가,
// 더 내려갈 수 없다는 하한 선언·최대한 깎은 가격, 완충자금·위험
// 부담금, 소개자 몫·몰래 얹은 돈, 업체 견적, 영문 cost to us·
// supplier quote·dealer price·best and final), 폭 없는 문자 쪼개기,
// 오탐 해소(300만원 가벽·작업 일 당일·목표 가벽·최소/방어 선반·
// 소개 비용 없음·업체 견적 비교 안내), 필수 칸 사용 가능 검사
// (내부말 주소·깨진 연락처), 계약 사업자번호 체크섬, 감소 변동 표기
// 일반화, 합의 추가 줄 금액 정합·줄합 불변식, 정합 확인 isBid·공종
// 바인딩, 우회 서명 케이스 전체 바인딩.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, materialSpecText,
  changeMessage, coherenceSignature, allocateClientLines,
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
const setSupplier = (patch) => {
  store['aiSiteManager.supplier'] = JSON.stringify({
    name: '우리업체', owner: '홍길동', bizNo: GOOD_BIZ,
    phone: '010-0000-0000', address: '안동시 테스트로 1', account: '', ...patch,
  });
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
for (const w of ['남는 몫 40만원', '실제 투입된 돈 200만원',
  '공사에 들어간 총액 200만원', '지급해야 할 돈 200만원',
  '협력업체에 나갈 금액 200만원', '외주에 나갈 금액 200만원',
  '실제로 나가는 금액 200만원', '지출 총액 200만원',
  '인건비 총액 100만원', '노무비 총액 100만원', '자재 구입가 50만원',
  '최저로 해줄 수 있는 금액 300만원', '더 내려갈 수 없습니다',
  '가격은 여기까지입니다', '이 밑으로는 거래 못합니다',
  '이 이상은 양보가 안 됩니다', '양보할 수 없습니다', '협상 불가입니다',
  '가격 조정 불가입니다', '더는 안 내려갑니다', '최대한 깎은 가격입니다',
  '최대한 내린 금액입니다', '바닥까지 내린 가격입니다',
  '한계까지 내렸습니다', '마지막 금액입니다', '최종 금액 아래로는 없습니다',
  '안전장치로 30만원 넣어놨습니다', '완충자금 30만원', '위험 부담금 30만원',
  '변동분으로 30만원 넣어놨습니다', '소개하신 분께 사례 10만원',
  '중간 소개자 몫 10만원', '몰래 얹은 돈 30만원',
  '가격에 녹여둔 금액 30만원', '포함시켜둔 여유 30만원',
  '업체 견적 200만원', '협력사 견적 200만원', '하청 견적 200만원',
  '외주 견적 200만원', '자재상 견적 50만원', '견적 받은 금액 200만원',
  '받은 견적 200만원', '원금도 못 건집니다', '남는 장사가 아닙니다',
  '돈이 안 남습니다', '하나도 안 남습니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 영문 변형·폭 없는 문자 쪼개기 차단
for (const w of ['cost to us 200만원', 'what it costs us 200만원',
  'supplier quote 200만원', 'subcontractor quote 200만원',
  'vendor quote 200만원', 'dealer price 50만원', 'trade price 50만원',
  'contractor price 300만원', 'internal quote 300만원',
  'best and final 300만원', 'buffer amount 30만원', 'hidden charge 10만원',
  'secret fee 10만원', 'net take 40만원', 'gross take 40만원',
  'our earnings 40만원', 'we pocket 40만원',
  '원\u2060가 200만원', '원\u00ad가 200만원', '원\u3164가 200만원',
  '원\u2800가 200만원', `원${String.fromCodePoint(0xe0041)}가 200만원`,
  '원 가 200만원', '300만원 원 가 200만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${JSON.stringify(w)}`);
}
// C. 정상 말 오탐 해소 — 경계에서 새로 생기던 내부말
for (const w of ['300만원 가벽 철거', '300만원가벽 철거', '합계 300만원 가벽 포함',
  '합계 300만원\n가벽 포함', '1억원 가량입니다', '5000원 가위 포함',
  '300만원 가격입니다', '300만원 가구 내보내기', '300만원 가전 철거',
  '300만원 가스 배관', '300만원 가 더 듭니다', '300만원 가늠해 주세요',
  '작업 일 당일 완료', '작업일당일 완료', '공사 일 당일 시작',
  '목표 가벽 철거', '목표 가구 배치', '안전 선행 작업', '안전 선반 설치',
  '최소 선반 설치', '방어 선반 아님', '최소선반 설치', '방어선반 설치',
  '소개 비용 없습니다', '소개 비용 안내', '업체 견적을 받아 비교해 보세요',
  '협력사 견적 일정 안내', '총비용은 300만원입니다', '최종 금액 300만원입니다',
  '양보할 수 없는 일정입니다', '더 내려갈 수 없는 구조입니다',
  '인건비 포함 금액입니다', '자재 구입 안내', '완충재 포함입니다',
  '안전장치 설치 포함', '위험 부담 안내']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${JSON.stringify(w)}`);
}

// D. 경계 오탐이 문서 정화·보여주기·자재 복사에서도 같은 판정
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  const cAmt = { ...c, clientName: '합계 300만원', location: '가벽 현장' };
  const doc = buildQuote(cAmt, k);
  ok(doc.site === '가벽 현장', '금액 뒤 가벽 현장 주소 유지');
  ok(copyGateForText(quoteText(doc, k)).ok === true, '견적서 금액 경계 복사 통과');
  ok(showModelLeaks(buildShowModel(cAmt, k)).length === 0, '보여주기 금액 경계 오탐 없음');
  ok(materialSpecText(c, k, '합계 300만원', ['가벽 자재', '타일'])
    === '합계 300만원\n가벽 자재\n타일', '자재 사양 금액 경계 줄 유지');
  // 새 내부말은 전 경로에서 정화·차단된다.
  ok(docGate(c, k, 'quote', '업체 견적 200만원, 남는 몫 40만원').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '업체 견적 200만원 사장님' }, k);
  ok(!JSON.stringify(m).includes('업체 견적') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
}

// E. 필수 칸 사용 가능 검사 — 내부말 주소·깨진 연락처
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
  };
  const k = fullCalc(c);
  for (const kind of ['notice', 'neighbor', 'water', 'dispatch']) {
    ok(docGate(c, k, kind).ok === true, `정상 ${kind} 유지`);
    ok(docGate({ ...c, location: '원가 200만원 현장' }, k, kind).ok === false,
      `내부말 주소 ${kind} 차단`);
  }
  setSupplier({ phone: 'abc' });
  for (const kind of ['notice', 'neighbor', 'dispatch']) {
    ok(docGate(c, k, kind).ok === false, `깨진 연락처 ${kind} 차단`);
  }
  setSupplier({ phone: '원가 200만원' });
  for (const kind of ['notice', 'neighbor', 'dispatch']) {
    ok(docGate(c, k, kind).ok === false, `내부말 연락처 ${kind} 차단`);
  }
  setSupplier({});
  for (const kind of ['notice', 'neighbor', 'dispatch']) {
    ok(docGate(c, k, kind).ok === true, `연락처 복원 후 ${kind} 유지`);
  }
  // 지원금 공급자 연락처 모양
  const cs = {
    ...c, subsidyApplicant: {
      shopName: '가게', owner: '김철수', bizNo: GOOD_BIZ,
      closeDate: '2026-01-01', address: '안동시 테스트로 2', areaSqm: 79,
    },
  };
  cs.subsidyCheck = {};
  SUBSIDY_CHECKS.forEach((x) => { cs.subsidyCheck[x.id] = true; });
  ok(docGate(cs, k, 'subsidy').ok === true, '정상 지원금 서류 유지');
  setSupplier({ phone: 'abc' });
  ok(docGate(cs, k, 'subsidy').ok === false, '깨진 공급자 연락처 지원금 차단');
  setSupplier({});
  ok(docGate(cs, k, 'subsidy').ok === true, '공급자 연락처 복원 후 지원금 유지');
}

// F. 계약 사업자번호 체크섬
{
  const c = {
    ...mk(), finalQuote: true, clientName: '김철수',
    clientPhone: '010-1234-5678', businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  ok(docGate(c, k, 'contract').ok === true, '정상 계약 유지');
  setSupplier({ bizNo: '1234567890' });
  ok(docGate(c, k, 'contract').ok === false, '체크섬 어긋난 사업자번호 계약 차단');
  setSupplier({ bizNo: '' });
  ok(docGate(c, k, 'contract').ok === true, '사업자번호 없는 계약 유지');
  setSupplier({});
  ok(docGate(c, k, 'contract').ok === true, '사업자번호 복원 후 계약 유지');
  ok(contractText(c, k).includes(GOOD_BIZ), '계약서 사업자번호 표시 유지');
}

// G. 감소 변동 표기 일반화
{
  const c = mk(); const k = fullCalc(c);
  for (const type of ['minus', 'deduction', 'deduct', 'remove', 'negative',
    'down', '-', '차감', '감액', '빼기', '줄이기', '줄어듦', '인하']) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${type}`);
  }
  for (const patch of [{ sign: -1 }, { delta: -30 }, { direction: 'minus' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `음수 부호 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  const logUp = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase' };
  const cUp = { ...c, changeLogs: [logUp] };
  ok(docGate(cUp, k, 'change', changeMessage(cUp, logUp)).ok === true, '추가 변동 문자 유지');
}

// H. 합의 추가 줄 금액 정합·줄합 불변식
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote').ok === true, '정상 견적 유지');
  const extra = (delta) => ({
    ...k,
    items: [...k.items, {
      id: 'x', category: '추가', name: '가벽 추가', clientName: '가벽 추가',
      amount: delta, clientDelta: delta, agreed: true, isExtraLine: true,
    }],
  });
  for (const delta of [-50, 10000]) {
    const kk = extra(delta);
    ok(docGate(c, kk, 'quote').ok === false, `추가 줄 금액 어긋남 견적 차단: ${delta}`);
    ok(docGate(c, kk, 'contract').ok === false, `추가 줄 금액 어긋남 계약 차단: ${delta}`);
    const lines = allocateClientLines(kk.trade, kk, c);
    ok(lines.reduce((s, l) => s + l.amount, 0) === Math.round(kk.clientPrice),
      `내역 줄합 합계 일치: ${delta}`);
    const doc = buildQuote(c, kk);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(kk.clientPrice),
      `견적서 줄합 합계 일치: ${delta}`);
  }
  // 공고 조기 반환 경로도 줄합을 지킨다.
  const kBid = { ...extra(10000), isBid: true };
  const bidLines = allocateClientLines(kBid.trade, kBid, c);
  ok(bidLines.reduce((s, l) => s + l.amount, 0) === Math.round(kBid.clientPrice),
    '공고 내역 줄합 합계 일치');
  ok(docGate(c, kBid, 'quote').ok === false, '공고 추가 줄 금액 어긋남 차단');
  // 정상 추가 줄은 그대로 열린다.
  const kOk = extra(30);
  const linesOk = allocateClientLines(kOk.trade, kOk, c);
  ok(linesOk.reduce((s, l) => s + l.amount, 0) === Math.round(kOk.clientPrice),
    '정상 추가 줄 줄합 유지');
}

// I. 정합 확인 서명 — isBid·케이스 공종 바인딩
{
  const c = mk(); const k = fullCalc(c);
  const sig = coherenceSignature(c, k);
  ok(coherenceSignature(c, { ...k, isBid: true }) !== sig, '정합 확인 무효: 공고 여부 변경');
  ok(coherenceSignature({ ...c, trade: 'wallpaper' }, k) !== sig, '정합 확인 무효: 케이스 공종 변경');
  ok(coherenceSignature(c, fullCalc(c)) === sig, '재계산 후 정합 확인 유지');
}

// J. 우회 서명 — 케이스 전체 바인딩
{
  const c = mk(); const k = fullCalc(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  ok(gateBypassValid(c, k, 'quote') === true, '우회 유효 유지');
  for (const f of ['bidBudget', 'tileRemain', 'protectSpots', 'siteCondition',
    'safetyChecks', 'diaryLog', 'complaintLog', 'clientAddress',
    'contractClauses', 'discountRate', 'newDocField']) {
    ok(gateBypassValid({ ...c, [f]: '변경' }, k, 'quote') === false,
      `우회 무효: 케이스 칸 변경 ${f}`);
  }
  // 자동 저장 시각만 바뀌면 우회는 죽지 않는다.
  ok(gateBypassValid({ ...c, updatedAt: '2099-01-01' }, k, 'quote') === true,
    '자동 저장 후 우회 유지');
  ok(gateBypassValid(c, fullCalc(c), 'quote') === true, '재계산 후 우회 유지');
}

console.log(`round823-v477 ${n} checks ok`);
