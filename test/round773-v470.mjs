// 전수 25차 축3 회귀: 내부말 동의어(차액·내정가·고정비·목표/방어 금액·
// 쿠션·떡값·식대/차비/교통비·기공 단가 등)와 표기 변형(반각자모·
// 원abcde가·min. price·buffer/BEP·c0st/pr0fit·닮은꼴·floor/target 등·
// our cut/earnings·wonga/majin·초성·일문/중문) 차단, 정상 말 오탐
// (이윤아·손실장님·이익훈·수익재·원가시장·마진시장·하한리·신호등 옆/뒤편·
// nonprofit·marginal) 통과, 규모 플래그/빈값·식별 불일치·belowFloor
// 불일치/undefined·과거 착공일·workDays 음수/문자·지원금 과대/부가세
// 불일치/석면 우회 fail-closed, 보여주기 착공일 원문·칸 쪼개기,
// 우회 서명 미바인딩(cureDays/baseIncluded/changeLogs/demolitionKind/
// bundleProcesses/깊은 중첩/사진 내용), 추가작업 문자 불일치, Infinity 방어.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, buildSubsidySheet, subsidySheetText,
  changeMessage, finalQuoteReady, clientQuoteMessage,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid, gateBypassSignature } from '../src/lib/gateBypass.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = (txt = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다') => {
  const r = classifyRequest(txt);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3; c.stage = 'survey';
  // 라운드803: 확정 판정이 식별 게이트(폐기물·지원금 답)까지 보게 되어
  // 정상 확정 케이스는 답이 채워진 상태로 만든다.
  c.survey = { ...c.survey, subsidyBasis: 'none', wasteIncluded: true };
  return c;
};
const fullCalc = (c) => ({
  ...computeEstimate(c), identifyComplete: true, identifyMissing: [],
  belowFloor: false, sizeUnknown: false, sizeUnconfirmed: false,
});
const ALL_CHECKS = { days: true, rent: true, usage: true, company: true, closed: true, once: true };
const subsidyCase = () => {
  const c = mk();
  Object.assign(c, { clientName: '홍길동', businessName: '우리집', startDate: '2027-01-01' });
  c.subsidyCheck = { ...ALL_CHECKS };
  c.subsidyApplicant = { shopName: '가게', owner: '홍길동', bizNo: '1234567891', closeDate: '2026-12-01', address: '안동', areaSqm: 79 };
  return c;
};

// A. 내부말 동의어 차단 (44)
for (const w of ['차액 40만원', '밑지는선 300만원', '내정가 300만원', '낙찰가 900만원',
  '수주가 900만원', '고정비 50만원', '직접공사비 200만원', '원청가 300만원',
  '내부가 300만원', '회사 가격 300만원', '바닥금액선 300만원', '최저금액선 300만원',
  '최소금액선 300만원', '목표 300만원', '방어 300만원', '똔똔이 300만원',
  '남는 비율 20%', '벌어야 40만원', '챙겨야 40만원', '자기 몫 40만원',
  '할인 가능 금액 30만원', '네고 가능 금액 30만원', '양보 가능선 300만원',
  '여유분 30만원', '쿠션 30만원', '쿠션 넣어놨습니다', '잡비 넣어놨습니다',
  '현장 관리비 5%', '떡값 30만원', '사례금 30만원', '인센티브 30만원',
  '캐시백 30만원', '중개 금액 30만원', '영업비 30만원', '숨은 가격 300만원',
  '비밀가 300만원', '매출 잡힘 300만원', '식대 1만원', '차비 1만원',
  '교통비 1만원', '기공 단가 25만원', '인력 단가 20만원', '품삯 20만원',
  '노임 20만원', '품값 20만원']) {
  ok(copyGateForText(`추가 작업 ${w}`).ok === false, `내부말 차단: ${w}`);
}
// B. 표기 변형 차단 (38)
const halfwidth = String.fromCodePoint(0xffb7, 0xffd4, 0xffa4, 0xffa1, 0xffc2); // 반각자모 원가
for (const w of ['ㅇㅝㄴㄱㅏ 200만원', `${halfwidth} 200만원`, '원가 200만원',
  '원abcde가 200만원', 'min.price 300', 'min. price 300', 'buffer', 'buffer 잡아놨습니다',
  'BEP 기준입니다', 'c0st 200', 'pr0fit 40', 'pr0f1t 40', 'm4rgin 40', 'mar1gin 40',
  '𝐦𝐚𝐫𝐠𝐢𝐧 40', 'ᴍᴀʀɢɪɴ 40', 'floor 300', 'minimum 300', 'target 300',
  'reserve 30', 'allowance 30', 'our cut 40만원', 'earnings 40', 'cashback 30',
  'wonga 200', 'majin 40', 'ㅇㄱ 200만원', 'ㅁㅈ 40만원',
  'コスト 200万円', 'マージン 40万円', '粗利 40万円', '赤字です', '予備費 30万円',
  '手数料 30万円', '安全线 300万', '最低线 300万', '目标价 300万', '差价 40万',
  '回扣 30万', '佣金 30万', '亏损 40万']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 해소 (16)
for (const w of ['이윤아 고객님', '손실장님 현장', '이익훈 고객님', '수익재 고객님',
  '원가시장 앞 현장입니다', '원가약국 앞 현장입니다', '마진시장 앞 현장입니다',
  '하한리 현장입니다', '신호등 옆에서 만나요', '신호등 뒤편 현장입니다',
  'nonprofit 단체입니다', 'marginal 한 차이입니다', '소파 쿠션 교체 포함입니다',
  '목표는 내일 완료입니다', '내부가 넓어요', '아파트 관리비 포함입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 규모·식별·하한·금액 fail-closed (18)
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(finalQuoteReady(c, k).ready === true, '정상 확정 유지');
  for (const [label, cc, kk] of [
    ['케이스 sizeUnknown', { ...c, sizeUnknown: true }, k],
    ['케이스 sizeUnconfirmed', { ...c, sizeUnconfirmed: true }, k],
    ['계산 sizeUnconfirmed', c, { ...k, sizeUnconfirmed: true }],
    ['규모 빈값', { ...c, sizeValue: '' }, k],
    ['규모 단위 모름', { ...c, sizeUnit: '모름' }, k],
    ['식별완료+missing', c, { ...k, identifyMissing: ['규모'] }],
    ['belowFloor undefined', c, { ...k, belowFloor: undefined }],
    ['belowFloor 불일치', c, { ...k, clientPrice: k.effectiveFloorPrice - 10, finalPrice: k.effectiveFloorPrice - 10, payments: undefined }],
    ['부가세 불일치', c, { ...k, vatAmount: 30, finalPrice: k.clientPrice + 30 }],
    ['합계 불일치', c, { ...k, finalPrice: k.clientPrice + 100 }],
    ['과거 착공일', { ...c, startDate: '2020-01-01' }, k],
    ['workDays 음수', { ...c, workDays: -2 }, k],
    ['workDays 문자', { ...c, workDays: 'abc' }, k],
  ]) {
    ok(finalQuoteReady(cc, kk).ready === false, `확정 금지: ${label}`);
  }
  // 우회 서명에 규모 플래그 바인딩
  const c2 = mk(); const k2 = computeEstimate(c2);
  c2.gateBypass = makeGateBypass(c2, k2, '사유');
  ok(gateBypassValid({ ...c2, sizeUnconfirmed: true }, k2, 'quote') === false, '우회 무효: sizeUnconfirmed 변경');
  ok(gateBypassValid({ ...c2, sizeUnknown: true }, k2, 'quote') === false, '우회 무효: 케이스 sizeUnknown 변경');
  // docGate 과거 착공일·workDays 문자
  const c3 = mk(); c3.startDate = '2020-01-01';
  ok(docGate(c3, fullCalc(c3), 'quote').missing.some((m) => m.includes('착공 날짜가 이미')), '과거 착공일 견적 게이트');
  const c4 = mk(); c4.workDays = '3일';
  ok(docGate(c4, fullCalc(c4), 'quote').missing.some((m) => m.includes('공사기간')), 'workDays 문자 게이트');
  const c5 = mk(); c5.sizeUnconfirmed = true;
  ok(docGate(c5, fullCalc(c5), 'quote').missing.some((m) => m.includes('규모가 아직')), 'sizeUnconfirmed 견적 게이트');
}

// E. 지원금 석면 우회·과대금액·부가세 불일치 (5)
{
  const c = subsidyCase();
  const k = fullCalc(c);
  ok(docGate(c, k, 'subsidy', subsidySheetText(buildSubsidySheet(c, k)))
    // 라운드813: 공급자 대표자·연락처도 필수 칸이라 함께 비어 있다.
    .missing.every((m) => /사업자등록번호가 비어|대표자가 비어|연락처가 비어/.test(m)), '정상 지원금 서류 유지(업체번호 제외)');
  const cAsb = subsidyCase();
  cAsb.asbestos = { surveyDone: false, builtYear: '1990', usage: 'nonhouse', ceiling: 'tex', areaSqm: '80' };
  const kAsb = fullCalc(cAsb);
  cAsb.gateBypass = makeGateBypass(cAsb, kAsb, '급합니다', new Date().toISOString(), 'subsidy');
  ok(docGate(cAsb, kAsb, 'subsidy', subsidySheetText(buildSubsidySheet(cAsb, kAsb)))
    .missing.some((m) => m.includes('석면')), '석면 미조사 지원금 우회 차단');
  const kBig = { ...k, clientPrice: 99999, finalPrice: 99999, vatAmount: 0, payments: undefined, belowFloor: false };
  ok(docGate(c, kBig, 'subsidy', subsidySheetText(buildSubsidySheet(c, kBig)))
    .missing.some((m) => m.includes('규모와 한참')), '지원금 과대금액 차단');
  const kVat = { ...k, vatAmount: 99, finalPrice: k.clientPrice + 99 };
  ok(docGate(c, kVat, 'subsidy', subsidySheetText(buildSubsidySheet(c, kVat)))
    .missing.some((m) => m.includes('부가세')), '지원금 부가세 불일치 차단');
  const cSize = subsidyCase(); cSize.sizeUnconfirmed = true;
  ok(docGate(cSize, fullCalc(cSize), 'subsidy').missing.some((m) => m.includes('규모가 정해지지 않아 지원금')),
    'sizeUnconfirmed 지원금 차단');
}

// F. 보여주기 착공일 원문·칸 쪼개기·새 내부말 (6)
{
  const c = mk(); c.startDate = '차액 40만원';
  const k = computeEstimate(c);
  const doc = buildQuote(c, k);
  ok(!quoteText(doc, k).includes('차액') && !doc.periodText.includes('차액'), '착공일 칸 원문 누출 금지');
  const show = buildShowModel(c, k);
  ok(!JSON.stringify(show).includes('차액') && showModelLeaks(show).length === 0, '보여주기 착공일 원문 정화');
  const c2 = mk(); c2.clientName = '원'; c2.location = '가 200만원';
  const show2 = buildShowModel(c2, computeEstimate(c2));
  ok(showModelLeaks(show2).length === 0 && !JSON.stringify(show2).includes('가 200만원'),
    '보여주기 칸 쪼개기(원+가) 정화');
  ok(showModelLeaks({ title: '원', client: '가 200만원' }).length > 0, '칸 쪼개기 누출 검사');
  const c3 = mk(); c3.clientName = '차액 40만원';
  const show3 = buildShowModel(c3, computeEstimate(c3));
  ok(!JSON.stringify(show3).includes('차액') && showModelLeaks(show3).length === 0, '보여주기 새 내부말 정화');
  const c4 = mk(); c4.clientName = '이윤아';
  ok(buildShowModel(c4, computeEstimate(c4)).client === '이윤아', '보여주기 정상 이름 유지');
}

// G. 우회 서명 미바인딩 (10)
{
  const c = mk(); const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  for (const [label, patch] of [
    ['cureDays', { cureDays: 9 }], ['baseIncluded', { baseIncluded: { processes: ['도장'], amount: 10 } }],
    ['계산 changeLogs', { changeLogs: [{ item: '추가', amount: 10, agreed: true }] }],
    ['demolitionKind', { demolitionKind: 'partial' }],
    ['bundleProcesses', { bundleProcesses: ['도장'] }],
  ]) {
    ok(gateBypassValid(c, { ...k, ...patch }, 'quote') === false, `우회 무효 계산: ${label}`);
  }
  ok(gateBypassValid(c, {
    ...k,
    items: k.items.map((i, x) => (x ? i : { ...i, bundleProcesses: ['도장', '전기'] })),
  }, 'quote') === false, '우회 무효: 줄 bundleProcesses');
  const deep = (v) => { let o = v; for (let i = 0; i < 45; i += 1) o = { a: o }; return o; };
  ok(gateBypassSignature({ ...c, survey: deep(1) }, k) !== gateBypassSignature({ ...c, survey: deep(2) }, k),
    '우회 서명 깊은 중첩(45단) 바인딩');
  const cPhoto = { ...c, photos: [{ dataUrl: 'data:image/png;base64,AAAA', name: '전' }] };
  cPhoto.gateBypass = makeGateBypass(cPhoto, k, '사유');
  ok(gateBypassValid({ ...cPhoto, photos: [{ dataUrl: 'data:image/png;base64,BBBB', name: '전' }] }, k, 'quote') === false,
    '우회 무효: 사진 내용 변경');
  ok(gateBypassValid(cPhoto, k, 'quote') === true, '우회 유효: 사진 그대로');
  ok(gateBypassValid(c, { ...k, belowFloor: undefined }, 'quote') === false, '우회 무효: belowFloor undefined');
}

// H. 추가작업 문자 불일치·Infinity 방어 (7)
{
  const c = mk();
  const log = { id: 'x', item: '배관 교체', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase' };
  c.changeLogs = [log];
  const k = computeEstimate(c);
  ok(docGate(c, k, 'change', changeMessage(c, log)).ok === true, '정상 추가작업 문자 유지');
  const tampered = changeMessage(c, log).replace('30만원', '90만원');
  ok(docGate(c, k, 'change', tampered).missing.some((m) => m.includes('기록')), '추가작업 문자 금액 불일치 차단');
  const cNoLog = mk();
  ok(docGate(cNoLog, computeEstimate(cNoLog), 'change', changeMessage(cNoLog, log)).ok === false,
    '기록 없는 추가작업 문자 차단');
  const cInf = mk(); cInf.finalQuote = true;
  const kInf = { ...fullCalc(cInf), clientPrice: Infinity, finalPrice: Infinity };
  ok(finalQuoteReady(cInf, kInf).ready === false, 'Infinity 금액 확정 금지');
  ok(docGate(cInf, kInf, 'quote').ok === false, 'Infinity 금액 게이트 차단');
  ok(!clientQuoteMessage(cInf, kInf).includes('Infinity'), 'Infinity 안내 문자 누출 금지');
  const showInf = buildShowModel(cInf, kInf);
  ok(Number.isFinite(showInf.total) && showInf.isPrelim === true, 'Infinity 보여주기 정화');
}

// I. 새 내부말 전 경로 동기화 (4)
{
  const w = '차액 40만원';
  const c = mk();
  Object.assign(c, { clientName: w, contractDate: '2026-12-01', businessName: '우리집' });
  const k = fullCalc(c);
  ok(docGate(c, k, 'contract', contractText(c, k)).missing.some((m) => m.includes('내부 말')),
    '계약서 새 내부말 차단');
  const c2 = subsidyCase(); c2.subsidyApplicant = { ...c2.subsidyApplicant, owner: w };
  const k2 = fullCalc(c2);
  ok(docGate(c2, k2, 'subsidy', subsidySheetText(buildSubsidySheet(c2, k2)))
    .missing.some((m) => m.includes('내부 말')), '지원금 새 내부말 차단');
  const c3 = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  const k3 = computeEstimate(c3);
  const doc3 = buildQuote(c3, k3, { combo: [`합지 (${w})`], detailRows: [{ label: w }], days: 2 });
  ok(!quoteText(doc3, k3).includes('차액'), '견적서 자재·마감 새 내부말 정화');
  ok(copyGateForText('식대 1만원', { client: false }).ok === true, '인부 안내 식대 통과');
}

console.log(`round773-v470 ${n} checks ok`);
