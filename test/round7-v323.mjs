// 라운드7 회귀: 견적 정확도 P1 숫자 + 구간 추정 + fuzz P1 + 공고 마감 + 숫자 단일화
// 근거: accuracy-r6.md 판정안, fuzz-r6.md P1, live-audit-r6.md P1-1/P1-3
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { classifyRequest } from '../src/lib/classify.js';
import { quoteSignal, finalSignal } from '../src/lib/budget.js';
import { similarCases } from '../src/lib/reference.js';
import { bidStatus, bidStats, filterBids } from '../src/lib/bids.js';
import { siteCostRows } from '../src/lib/site.js';
import { verifyEstimate } from '../src/lib/verify.js';
import { clientQuoteMessage, buildQuote, quoteText } from '../src/lib/docs.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const mk = (trade, patch = {}) => { const c = composeCase({ trade, patch }); c.calibrationVersion = 2; return c; };
const price = (trade, patch) => computeEstimate(mk(trade, patch));

// ── 1. 원복 하한 8만 + 안동 방어 토글 11만 ─────────────────────
const restore24 = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '상가 원상복구 철거' });
restore24.demolition = { scopeKind: 'restore', scopeConfirmed: true };
const r24 = computeEstimate(restore24);
ok('원복 24평 하한 8만 적용 (485→390만)', r24.clientPrice >= 380 && r24.clientPrice <= 400, `${r24.clientPrice}`);
const defense24 = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '상가 원상복구 철거' });
defense24.demolition = { scopeKind: 'restore', scopeConfirmed: true, restoreDefense: true };
const d24 = computeEstimate(defense24);
ok('안동 방어 토글 켜면 하한 11만으로 상승', d24.clientPrice > r24.clientPrice + 60, `${r24.clientPrice}→${d24.clientPrice}`);

// ── 2. 소형 전체·원복 최소 150만 (부분·마감 제외) ─────────────
ok('10평 전체철거 하한 150만', price('demolition', { sizeValue: '10', sizeUnit: '평', notes: '아파트 전체 철거' }).clientPrice === 150);
ok('15평 전체철거는 하한 밖', price('demolition', { sizeValue: '15', sizeUnit: '평', notes: '아파트 전체 철거' }).clientPrice > 150);
const finish10 = mk('demolition', { sizeValue: '10', sizeUnit: '평', notes: '데코타일 철거' });
ok('마감재만 10평은 하한 제외', computeEstimate(finish10).clientPrice < 150, `${computeEstimate(finish10).clientPrice}`);

// ── 3. 집게차량 95만 대체 (파쇄 확인 시만) ────────────────────
const noBreak = price('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
ok('파쇄 미확인이면 집게차량 없음', !noBreak.items.some((i) => i.id === 'grapple_truck'));
const breakCase = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
breakCase.demolition = { breaking: 'yes' };
const withBreak = computeEstimate(breakCase);
const grappleLine = withBreak.items.find((i) => i.id === 'grapple_truck');
ok('파쇄 확인 시 집게차량 95만', grappleLine?.amount === 95, `${grappleLine?.amount}`);
ok('집게차량은 혼합차량 1대 대체(중복 가산 없음)', withBreak.totalDirectCost - noBreak.totalDirectCost === 95 - 35, `${noBreak.totalDirectCost}→${withBreak.totalDirectCost}`);

// ── 4. 주방 도급 통과마진 · 욕실 중복 제거 · 합지 · 청소 기본 제외 ──
const kitchen = price('kitchen', { sizeValue: '3.2', sizeUnit: 'm', notes: '싱크대 교체' });
ok('주방 3.2m 도급 통과마진 (492→358만)', kitchen.clientPrice >= 340 && kitchen.clientPrice <= 380, `${kitchen.clientPrice}`);
ok('주방 통과마진 기록', kitchen.passThrough?.marginRate === 10 && kitchen.passThrough.amount === 243, JSON.stringify(kitchen.passThrough));
const bath = price('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체' });
ok('욕실 올철거 중복 제거 (474→389만)', bath.clientPrice >= 370 && bath.clientPrice <= 410, `${bath.clientPrice}`);
ok('욕실 폐기 별도 줄 없음', !bath.items.some((i) => i.id === 'waste' && i.amount > 0));
ok('욕실 타일은 자재만 35만', bath.items.find((i) => i.id === 'tile')?.amount === 35);
const hapji = price('wallpaper', { sizeValue: '24', sizeUnit: '평', notes: '합지 도배만' });
ok('합지만 24평 (196→105만)', hapji.clientPrice >= 95 && hapji.clientPrice <= 120, `${hapji.clientPrice}`);
ok('준공청소 자동 기본 제외', !hapji.items.some((i) => i.id === 'clean' && i.amount > 0));
const cleanOn = mk('wallpaper', { sizeValue: '24', sizeUnit: '평', notes: '합지 도배만' });
cleanOn.survey = { afterCare: true };
ok('준공청소 토글 켜면 포함', computeEstimate(cleanOn).clientPrice > hapji.clientPrice);

// ── 5. 구간 추정 ──────────────────────────────────────────────
const demo24 = price('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
const iv = demo24.interval;
ok('구간 보통 범위 존재', iv.typicalLow < iv.median && iv.median < iv.typicalHigh, JSON.stringify(iv));
ok('넓은 범위가 보통 범위를 포함', iv.wideLow <= iv.typicalLow && iv.wideHigh >= iv.typicalHigh);
ok('rangeMin/Max = 보통 범위', demo24.rangeMin === iv.typicalLow && demo24.rangeMax === iv.typicalHigh);
ok('scope 미확인 신뢰도 낮음+이유', iv.confidence.level === 'low' && /복구/.test(iv.confidence.reason), iv.confidence.reason);
ok('확인 질문 제시', iv.questions.some((q) => q.id === 'scope'));
const confirmed = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '상가 철거' });
confirmed.demolition = { scopeKind: 'strip', scopeConfirmed: true, breaking: 'no' };
confirmed.survey = { wasteIncluded: true };
confirmed.lifting = { floor: 1, elevator: 'no' };
const iv2 = computeEstimate(confirmed).interval;
ok('확인할수록 질문 감소', iv2.questions.length < iv.questions.length, `${iv.questions.length}→${iv2.questions.length}`);
ok('확인 후 신뢰도 상승', iv2.confidence.level !== 'low', iv2.confidence.label);
// 손님 문서에 구간·신뢰도 비노출
const docCase = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
const docCalc = computeEstimate(docCase);
const clientText = `${clientQuoteMessage(docCase, docCalc)}\n${quoteText(buildQuote(docCase, docCalc), docCalc)}`;
ok('손님 문서 구간·신뢰도 비노출', !/신뢰도|보통 범위|넓게 보면|가운데 \d+만/.test(clientText));

// ── 6. 유사사례 매칭 ──────────────────────────────────────────
const simRestore = similarCases(
  { trade: 'demolition', sizeValue: '24', sizeUnit: '평', notes: '상가 원상복구', demolition: { scopeKind: 'restore', scopeConfirmed: true } },
  { trade: 'demolition', clientPrice: 390, demolitionKind: 'restore', sanity: { band: { low: 335, high: 670 } } },
  []
);
ok('원복 현장에 마감 사례 안 붙음', simRestore.items.every((r) => r.scopeLabel === '복구까지'), simRestore.items.map((r) => r.id).join(','));
ok('유사사례 평당·등급 표시', simRestore.items.every((r) => r.perPyung > 0 && r.gradeLabel));
ok('유사사례 요약 줄', /비슷한 실사례/.test(simRestore.summary), simRestore.summary);
const simFilm = similarCases({ trade: 'film', sizeValue: '30', sizeUnit: '㎡' }, { trade: 'film', clientPrice: 100 }, []);
ok('사례 부족 시 가상 사례 안 만듦', simFilm.insufficient && simFilm.items.length === 0, `${simFilm.items.length}`);

// ── 7. fuzz P1 ────────────────────────────────────────────────
const labor1 = mk('labor', { sizeValue: '1', sizeUnit: '명', notes: '인력 1명' });
labor1.lifting = { floor: 5, elevator: 'no' };
const l1 = computeEstimate(labor1);
ok('인력 1명 적자가 아님', l1.clientPrice > l1.costWithBuffer, `${l1.clientPrice} vs 원가 ${l1.costWithBuffer}`);
ok('예상범위 역전 없음', l1.rangeMin <= l1.rangeMax && l1.interval.wideLow <= l1.interval.typicalLow);
const strip15 = mk('demolition', { sizeValue: '15', sizeUnit: '평', notes: '상가 철거' });
strip15.demolition = { scopeKind: 'strip', scopeConfirmed: true };
const restore15 = mk('demolition', { sizeValue: '15', sizeUnit: '평', notes: '상가 원상복구' });
restore15.demolition = { scopeKind: 'restore', scopeConfirmed: true };
ok('뜯기만 < 복구까지 가격', computeEstimate(strip15).clientPrice < computeEstimate(restore15).clientPrice,
  `${computeEstimate(strip15).clientPrice} vs ${computeEstimate(restore15).clientPrice}`);
const wasteYes = mk('waste', { sizeValue: '2.5', sizeUnit: '톤', notes: '폐기물 2.5톤' });
wasteYes.lifting = { floor: 5, elevator: 'yes' };
const wasteNo = mk('waste', { sizeValue: '2.5', sizeUnit: '톤', notes: '폐기물 2.5톤' });
wasteNo.lifting = { floor: 5, elevator: 'no' };
ok('폐기물 엘베 역전 없음', computeEstimate(wasteYes).clientPrice <= computeEstimate(wasteNo).clientPrice,
  `${computeEstimate(wasteYes).clientPrice} vs ${computeEstimate(wasteNo).clientPrice}`);
const unclass = mk('unclassified', { sizeValue: '20', sizeUnit: '평', notes: '뭔지 모름' });
const unclassCalc = computeEstimate(unclass);
ok('미분류 초록 금지', quoteSignal(unclassCalc, unclass).level !== 'green' && finalSignal(unclassCalc, unclass).level !== 'green');
ok('미분류 신뢰도 낮음', unclassCalc.interval.confidence.level === 'low');
const big = classifyRequest('99999평 철거');
ok('99999평 분류 규모 미정', !big.patch.sizeValue && big.hints.some((h) => /오타|너무 큽니다/.test(h)), JSON.stringify(big.patch));
const warn240 = classifyRequest('240평 철거');
ok('240평 오타 경고', warn240.hints.some((h) => /오타/.test(h)));
const neg = mk('demolition', { sizeValue: '15', sizeUnit: '평', notes: '아파트 전체 철거', paidAmount: -100, paymentsLog: [{ id: 'a', amount: -50, memo: 'x' }], extraLines: [{ id: 'e1', name: '추가', amount: -300, clientDelta: -300, agreed: true }] });
const negCalc = computeEstimate(neg);
ok('음수 입금·추가줄 클램프', negCalc.paid === 0 && negCalc.clientPrice > 0 && negCalc.remaining === negCalc.finalPrice,
  `paid=${negCalc.paid} price=${negCalc.clientPrice}`);
const tile30 = price('tilewaterproof', { sizeValue: '30', sizeUnit: '㎡', notes: '타일 방수' });
ok('타일 30㎡ 밴드 상한 안(원가 괴리 해소)', tile30.sanity.position !== 'over' && !tile30.sanity.cannotFix, `${tile30.clientPrice} band max ${tile30.sanity.band.max}`);
const film30 = price('film', { sizeValue: '30', sizeUnit: '㎡', notes: '필름' });
ok('필름 30㎡ 보통 시세 안', film30.sanity.position === 'in', `${film30.clientPrice} band ${film30.sanity.band.low}~${film30.sanity.band.high}`);
// 시세 검증 부대비용 포함: sanity.price = 최종 고객가
const surcharged = mk('wallpaper', { sizeValue: '15', sizeUnit: '평', notes: '합지 도배 장판 아파트' });
surcharged.lifting = { floor: 5, elevator: 'no' };
surcharged.survey = { residential: true };
const sc = computeEstimate(surcharged);
ok('시세 판정은 부대비용 포함 최종가', sc.sanity.price === Math.round(sc.clientPrice), `${sc.sanity.price} vs ${sc.clientPrice}`);
const qOver = quoteSignal(sc, surcharged).marketOver;
const fOver = finalSignal(sc, surcharged).marketOver;
ok('신호등 초과분 화면 간 동일', (!qOver && !fOver) || (qOver && fOver && qOver.overBy === fOver.overBy),
  `${qOver?.overBy} vs ${fOver?.overBy}`);

// ── 8. 공고 마감 재계산 ───────────────────────────────────────
const now = new Date('2026-12-15T16:00:00+09:00');
const bids = [
  { id: 'a', status: 'open', deadline: '2026-11-23T10:00:00+09:00', regionKey: 'andong', workTypes: [], price: 100 },
  { id: 'b', status: 'open', deadline: '2026-12-25T10:00:00+09:00', regionKey: 'gyeongbuk', workTypes: [], price: 100 },
  { id: 'c', status: 'open', deadline: '2026-12-16T10:00:00+09:00', regionKey: 'andong', workTypes: [], price: 100 },
];
ok('마감 지난 공고 closed 재계산', bidStatus(bids[0], now) === 'closed' && bidStatus(bids[1], now) === 'open');
const stats = bidStats(bids, now);
ok('공고 헤더 건수 정확', stats.open === 2 && stats.soon === 1 && stats.andong === 1, JSON.stringify(stats));
const sorted = filterBids(bids, { openOnly: false }, now);
ok('공고 정렬 마감 임박순·마감 뒤로', sorted.map((b) => b.id).join('') === 'cba', sorted.map((b) => b.id).join(''));
ok('접수 중만 필터', filterBids(bids, {}, now).length === 2);

// ── 9. 숫자 단일화: 부대비용 토글 합계 = 엔진 반영액 ──────────
const siteCase = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '구미 아파트 욕실 올수리' });
siteCase.lifting = { floor: 5, elevator: 'yes' };
const siteCalc = computeEstimate(siteCase);
const rows = siteCostRows(siteCase);
const verify = verifyEstimate(siteCase, siteCalc);
const engineSiteTotal = siteCalc.items
  .filter((i) => ['lift', 'protect', 'deposit', 'clean'].includes(i.id) && !i.excluded && !i.conditional)
  .reduce((sum, i) => sum + i.amount, 0);
ok('부대비용 포함 합계 단일화', Math.abs(verify.includedTotal - engineSiteTotal) < 0.6,
  `토글 ${verify.includedTotal} vs 엔진 ${engineSiteTotal} rows=${rows.map((r) => `${r.id}:${r.on ? r.amount : 'off'}`).join(',')}`);

console.log(`라운드7 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log(`  ✗ ${e}`));
process.exit(errors.length ? 1 : 0);
