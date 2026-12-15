// 라운드6 P0 회귀: 입금 단일 원장 · 규모 지어내기 · 문서 게이트 · 깨진 백업 · 손님 문서 노출 · 0원 차단
import { composeCase, sanitizeStoredCase, dedupeCaseIds, defaultState } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { classifyRequest } from '../src/lib/classify.js';
import { buildQuote, quoteText, orderMessage, docGate, contentCertDraft, clientQuoteMessage, estimateSms, allocateClientLines } from '../src/lib/docs.js';
import { ensureStagePayment, addPayment, updatePayment, removePayment, setPaidTotal, parseManwonInput, migratePayments, paidOf, paymentTotal } from '../src/lib/payments.js';
import { finalSignal, quoteSignal } from '../src/lib/budget.js';
import { TRADES } from '../src/lib/constants.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };

// ── 1. 입금 단일 원장 ──────────────────────────────────────────
// 5단계 체크 → 4단계에서 같은 계약금을 또 적어도 이중 합산되지 않는다(종류가 같으면 체크가 멱등)
let log = ensureStagePayment([], { kind: 'deposit', amount: 58, cumulative: 58, date: '2026-12-15' });
ok('계약금 체크 기록', paymentTotal(log) === 58, `${paymentTotal(log)}`);
log = ensureStagePayment(log, { kind: 'deposit', amount: 58, cumulative: 58, date: '2026-12-15' });
ok('같은 체크 재실행 멱등', paymentTotal(log) === 58 && log.length === 1);
// 4단계에서 먼저 적어 둔 뒤 5단계 체크 — 합계가 누적 예정액에 닿으면 얹지 않는다
let log2 = addPayment([], { date: '2026-12-14', amount: 58, memo: '계약금', kind: 'deposit' });
log2 = ensureStagePayment(log2, { kind: 'deposit', amount: 58, cumulative: 58, date: '2026-12-15' });
ok('수동 기록 후 체크 이중합산 없음', paymentTotal(log2) === 58, `${paymentTotal(log2)}`);
// 순서 무관: 중도금 먼저 체크해도 계약금+중도금 누적, 이후 계약금 체크는 얹지 않는다
let log3 = ensureStagePayment([], { kind: 'mid', amount: 61, cumulative: 119, date: '2026-12-15' });
log3 = ensureStagePayment(log3, { kind: 'deposit', amount: 58, cumulative: 58, date: '2026-12-15' });
ok('중도금 먼저 체크해도 누적 일치', paymentTotal(log3) === 119, `${paymentTotal(log3)}`);
// 일부만 받아 둔 상태: 모자란 만큼만
let log4 = addPayment([], { date: '2026-12-14', amount: 30, memo: '기타 입금', kind: 'etc' });
log4 = ensureStagePayment(log4, { kind: 'deposit', amount: 58, cumulative: 58, date: '2026-12-15' });
ok('일부 입금 후 체크는 차액만', paymentTotal(log4) === 58, `${paymentTotal(log4)}`);
// 수정·삭제
const edited = updatePayment(log, log[0].id, { amount: 60, date: '2026-12-10', memo: '계약금(수정)' });
ok('입금 기록 수정', paymentTotal(edited) === 60 && edited[0].date === '2026-12-10');
ok('입금 기록 삭제', paymentTotal(removePayment(edited, edited[0].id)) === 0);
// 홈 총액 맞추기: 기록을 지우지 않고 차액만, 줄이기는 거부
const adj = setPaidTotal(log, 100, '2026-12-15');
ok('홈 총액 맞추기', paymentTotal(adj) === 100 && adj.length === 2);
ok('홈에서 기록 합계보다 줄이기 거부', setPaidTotal(log, 10, '2026-12-15') === null);
// 금액 파싱: 콤마·원 단위
ok('콤마 금액 파싱', parseManwonInput('1,000,000').amount === 100);
ok('만원 표기 파싱', parseManwonInput('100만원').amount === 100);
ok('0원 거부', !parseManwonInput('0').ok);
// 옛 paidAmount 마이그레이션: 원장으로 옮기고 두 번 넣지 않는다
const migrated = migratePayments({ paidAmount: 330, paymentsLog: [], createdAt: '2026-11-14' });
ok('paidAmount 마이그레이션', paymentTotal(migrated) === 330);
ok('마이그레이션 재실행 멱등', paymentTotal(migratePayments({ paidAmount: 330, paymentsLog: migrated })) === 330);
ok('음수 입금 무시', paidOf({ paidAmount: -100, paymentsLog: [{ amount: -50, memo: 'x' }] }) === 0);
// 예시 현장도 원장으로 계산된다
const seed = defaultState().cases.find((c) => c.id === 'case-demolition');
ok('예시 현장 받은 돈 원장 합계', computeEstimate(seed).paid === 330, `${computeEstimate(seed).paid}`);

// ── 2. 규모 지어내기 금지 ─────────────────────────────────────
const inquiry = classifyRequest('철거 비용이 보통 평당 얼마 정도 하나요? 아직 현장은 안 정해졌어요.');
ok('가격 문의 규모 미정', inquiry.patch.sizeValue === '' && inquiry.patch.sizeUnknown === true, JSON.stringify(inquiry.patch.sizeValue));
ok('가격 문의 신뢰도 낮음', inquiry.confidence === 'low');
ok('가격 문의 확인 질문', inquiry.hints.some((h) => /몇 평|확인/.test(h)));
ok('가격 문의 제목에 기본 평수 없음', !/15평/.test(inquiry.title), inquiry.title);
ok('가격 문의 행에 규모 미정 표시', inquiry.rows.some((r) => /미정/.test(r.value)));
const sink = classifyRequest('싱크대만 철거해서 버려주세요');
ok('싱크대만 철거 15평 확정 아님', sink.patch.sizeValue === '' && !/15평/.test(sink.title), `${sink.title} ${sink.patch.sizeValue}`);
const leak = classifyRequest('누수 점검 문의드립니다');
ok('누수 점검 확정 분류 아님', leak.confidence === 'low' && leak.patch.needsCheck === true);
const wpInquiry = classifyRequest('도배 견적 궁금해요');
ok('도배 문의 24평 확정 아님', wpInquiry.patch.sizeValue === '' && wpInquiry.confidence === 'low');
const known = classifyRequest('안동 15평 상가 철거 원상복구');
ok('규모 말한 요청은 그대로', known.patch.sizeValue === '15' && !known.patch.sizeUnknown);
// 견적·멘트 추정 표시
const inquiryCase = composeCase({ trade: inquiry.trade, patch: inquiry.patch });
const inquiryCalc = computeEstimate(inquiryCase);
ok('규모 미정 calc 플래그', inquiryCalc.sizeUnknown === true);
const inquiryDoc = buildQuote(inquiryCase, inquiryCalc, {}, {});
ok('견적서 추정 표시·기본 평수 없음', /추정/.test(inquiryDoc.summary) && !/15평/.test(inquiryDoc.summary), inquiryDoc.summary);
ok('멘트 추정 표시', /추정/.test(clientQuoteMessage(inquiryCase, inquiryCalc)) && /추정/.test(estimateSms(inquiryCase, inquiryCalc)));

// ── 3. BuildTab 게이트와 같은 docGate ─────────────────────────
const base = composeCase({ trade: 'demolition', patch: { sizeValue: '15', sizeUnit: '평', notes: '상가 철거 원상복구', location: '안동시 풍산읍 상가' } });
const baseCalc = computeEstimate(base);
ok('가견적 단계 내용증명 차단', !docGate(base, baseCalc, 'cert').ok);
const settledCase = { ...base, stage: 'balance', contractDate: '2026-11-01', completedDate: '2026-11-20', paymentsLog: [{ id: 'p', date: '2026-11-20', amount: baseCalc.finalPrice, memo: '잔금', kind: 'balance' }] };
const settledCalc = computeEstimate(settledCase);
ok('완납 내용증명 차단', !docGate(settledCase, settledCalc, 'cert').ok);
ok('완납 시 법적 조치 문구 생성 안 함', !/법적 조치/.test(contentCertDraft(settledCase, settledCalc)));
ok('착공일 없으면 이웃문자 차단', !docGate({ ...base, location: '안동 상가' }, baseCalc, 'neighbor').ok);

// ── 4. 깨진 백업·비유한 금액 ──────────────────────────────────
for (const trade of Object.keys(TRADES)) {
  const broken = sanitizeStoredCase({
    id: `broken-${trade}`, trade, title: '깨진 현장', stage: 'hack', collection: 'hack',
    extraLines: [null, 'x', { id: 'a', name: '추가', amount: 10, agreed: true }],
    paymentsLog: [null, { amount: 'abc' }, { amount: 10, memo: '계약금' }],
    changeLogs: [null, { item: '변동', amount: 5, type: 'increase' }],
    customChecklist: [null], crew: [null], photos: [null], subScopes: [null, 'demolition'],
    marginRate: NaN, bufferRate: Infinity, sizeValue: 1e308, surveyAmounts: { a: Infinity },
  });
  let threw = '';
  let calc = null;
  try {
    calc = computeEstimate(broken);
    const sig = finalSignal(calc, broken);
    const qsig = quoteSignal(calc, broken);
    const doc = buildQuote(broken, calc, {}, {});
    const text = quoteText(doc, calc);
    if (/NaN|Infinity/.test(`${sig.reasons.join(' ')} ${qsig.reasons.join(' ')} ${text}`)) threw = 'NaN/Infinity 노출';
  } catch (e) { threw = e.message; }
  ok(`깨진 백업 ${trade} 크래시 없음`, !threw && Number.isFinite(calc.clientPrice) && Number.isFinite(calc.finalPrice), threw);
}
const dup = dedupeCaseIds([{ id: 'a' }, { id: 'a' }, { id: 'b' }]);
ok('중복 id 정리', new Set(dup.map((c) => c.id)).size === 3);
const nanCase = { ...base, marginRate: NaN, bufferRate: NaN, sizeValue: '1e308' };
const nanCalc = computeEstimate(nanCase);
ok('NaN 마진·거대 규모 유한 금액', Number.isFinite(nanCalc.clientPrice) && Number.isFinite(nanCalc.finalPrice), `${nanCalc.clientPrice}`);

// ── 5. 손님 문서 내부 노출 ────────────────────────────────────
const wp = composeCase({ trade: 'wallpaper', patch: { sizeValue: '24', sizeUnit: '평', notes: '합지 도배 장판' } });
const order = orderMessage(wp, computeEstimate(wp), {});
ok('발주 문자 내부 단가·로스율 없음', !/로스|손실|×\s*[\d.]+\s*만|÷/.test(order), order);
const minCalc = {
  clientPrice: 100, items: [
    { id: 'labor', category: '노무', name: '인건비', amount: 50 },
    { id: 'min_floor', category: '추가(현장)', name: '소규모 현장 최소 반영', amount: 20 },
    { id: 'min2', category: '추가(현장)', name: '최소 출동비', amount: 10 },
  ],
};
const minLines = allocateClientLines('repair', minCalc, {});
ok('최소 반영 설명 고정 문구', minLines.every((l) => !/최소 반영|최소 출동/.test(`${l.name} ${l.desc}`)), JSON.stringify(minLines));
const changeCase = {
  ...base,
  changeLogs: [
    { id: 'a', item: '양중비 추가', reason: '원가 상승', amount: 30, type: 'increase', agreed: false },
    { id: 'b', item: '배관 교체', reason: '내부 사유', amount: 20, type: 'increase', agreed: true },
  ],
};
const changeDoc = buildQuote(changeCase, computeEstimate(changeCase), {}, {});
const changeText = quoteText(changeDoc, computeEstimate(changeCase));
ok('변동 내역 원가액·사유 원문 없음', !/양중비|원가 상승|내부 사유|\+30만원|\+20만원/.test(changeText), changeText.split('현장 변동')[1] || '');
const laborCase = composeCase({ trade: 'labor', patch: { sizeValue: '2', sizeUnit: '명', notes: '인부 2명 1일' } });
const laborDoc = buildQuote(laborCase, computeEstimate(laborCase), {}, {});
ok('공사 범위 targetSummary 원문 차단', !/원가|청구/.test(`${laborDoc.summary} ${laborDoc.baseLines.map((b) => b.detail).join(' ')}`), laborDoc.summary);

// ── 6. 0/음수 금액 차단 + 추가줄 합계 ─────────────────────────
for (const called of [0, -50]) {
  const c0 = { ...base, calledPrice: called };
  const calc0 = computeEstimate(c0);
  ok(`호출가 ${called} 견적서 차단`, !docGate(c0, calc0, 'quote').ok);
  ok(`호출가 ${called} 문자 차단`, !docGate(c0, calc0, 'estimate').ok);
}
const extraCase = { ...base, extraLines: [{ id: 'x', name: '원가 보전용 추가', clientName: '', axis: 'labor', amount: 20, clientDelta: 30, agreed: true }] };
const extraCalc = computeEstimate(extraCase);
const extraDoc = buildQuote(extraCase, extraCalc, {}, {});
ok('추가 작업 줄합 = 고객가', extraDoc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(extraCalc.clientPrice),
  `${extraDoc.lines.reduce((s, l) => s + l.amount, 0)} vs ${extraCalc.clientPrice}`);
const bidCalc = { isBid: true, clientPrice: 330, items: [{ id: 'extra_x', isExtraLine: true, agreed: true, name: '배관', clientName: '배관 교체', clientDelta: 30, amount: 20 }] };
const bidLines = allocateClientLines('demolition', bidCalc, { bid: { workTypes: [] } });
ok('공고 추가 작업 줄합 = 고객가', bidLines.reduce((s, l) => s + l.amount, 0) === 330, JSON.stringify(bidLines));

console.log(`라운드6 P0 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log('✗', e));
process.exit(errors.length ? 1 : 0);
