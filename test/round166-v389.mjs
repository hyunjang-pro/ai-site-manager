// 라운드166~170 회귀: 폐기물 반출 기록 · 안전 점검 · 공사계약서 ·
// 인수인계 메모 · 연말 세무 자료 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, contractText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { addWasteEntry, removeWasteEntry, normalizeWasteLog, wasteLogSummary } from '../src/lib/wasteLog.js';
import { safetyItemsFor, safetyProgress, toggleSafetyCheck, normalizeSafetyChecks } from '../src/lib/safetyCheck.js';
import { handoverText } from '../src/lib/handover.js';
import { yearlyTaxSummary, yearlyTaxText, taxYearOf } from '../src/lib/taxYear.js';
import { applyMerge } from '../src/lib/merge.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { kstToday } from '../src/lib/date.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
};
store['aiSiteManager.supplier'] = JSON.stringify({ name: '우리업체', owner: '대표자', bizNo: '', phone: '010-0000-0000', address: '', account: '' });

// ── 166 폐기물 반출 기록 ──
{
  let log = addWasteEntry([], { date: '2026-12-18', vehicle: '1톤', trips: 1, costMan: 45 });
  log = addWasteEntry(log, { date: '2026-12-19', vehicle: '집게차', trips: 2, costMan: 0, memo: '마대 분리' });
  const s = wasteLogSummary(log);
  ok(s.count === 2 && s.trips === 3 && s.costMan === 45 && s.costKnown === 1,
    '166 반출 대수·실비 합계 (실비 미기록은 금액에서 제외)');
  ok(removeWasteEntry(log, log[0].id).length === 1, '166 반출 기록 삭제');
  ok(normalizeWasteLog([{ date: '2026-13-40', vehicle: '우주선', trips: 999, costMan: -5 }, null]).length === 0
    || normalizeWasteLog([{ date: '2026-12-18', vehicle: '우주선', trips: 999, costMan: 10 }])[0].trips === 50,
  '166 깨진 반출 저장본 정규화·상한');
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  c.wasteLog = log;
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.wasteLog.length === 2 && wasteLogSummary(restored.wasteLog).trips === 3,
    '166 저장·복구 반출 기록 보존');
  ok(duplicateCase(c).wasteLog.length === 0, '166 복제본에 전 현장 반출 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', wasteLog: [{ id: 'w1', date: '2026-12-18', vehicle: '1톤', trips: 1, costMan: 45, memo: '' }] }],
    [{ ...c, id: 'x1', wasteLog: [{ id: 'w2', date: '2026-12-19', vehicle: '2.5톤', trips: 1, costMan: 80, memo: '' }] }],
    { x1: 'current' },
  );
  ok(merged.find((x) => x.id === 'x1').wasteLog.length === 2, '166 병합 반출 합집합');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/폐기물 반출 기록/.test(build) && /오늘 1대 기록/.test(build), '166 시공 탭 반출 기록 UI 배선');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('마대 분리'), '166 반출 기록은 손님 문서에 안 나감');
}

// ── 167 안전 점검 ──
{
  const demo = { trade: 'demolition', subScopes: ['demolition'] };
  const ids = safetyItemsFor(demo).map((i) => i.id);
  ok(ids.includes('powerOff') && ids.includes('gasOff') && ids.includes('asbestosSuspect') && ids.includes('structureWall'),
    '167 철거 현장 전기·가스·석면·구조벽 항목');
  const paper = { trade: 'wallpaper', subScopes: ['wallpaper'] };
  ok(!safetyItemsFor(paper).some((i) => i.id === 'asbestosSuspect' || i.id === 'gasOff'),
    '167 도배 현장에 해당 없는 항목 안 보임');
  let checks = toggleSafetyCheck({}, 'powerOff', '2026-12-18');
  ok(checks.powerOff.done === true && checks.powerOff.date === '2026-12-18', '167 체크+날짜 기록');
  checks = toggleSafetyCheck(checks, 'powerOff', '2026-12-19');
  ok(!checks.powerOff, '167 다시 누르면 해제');
  ok(Object.keys(normalizeSafetyChecks({ powerOff: true, 'bad id!': { done: true }, gasOff: { done: false } })).length === 1,
    '167 깨진 안전 저장본 정규화');
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  c.safetyChecks = { powerOff: { done: true, date: '2026-12-18' } };
  const prog = safetyProgress(c);
  ok(prog.done === 1 && prog.open === prog.total - 1, '167 안전 진행 개수');
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.safetyChecks.powerOff.done === true, '167 저장·복구 안전 기록 보존');
  ok(Object.keys(duplicateCase(c).safetyChecks).length === 0, '167 복제본에 전 현장 안전 체크 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', safetyChecks: { powerOff: { done: true, date: '2026-12-18' } } }],
    [{ ...c, id: 'x1', safetyChecks: { gasOff: { done: true, date: '2026-12-18' } } }],
    { x1: 'current' },
  );
  const mx = merged.find((x) => x.id === 'x1');
  ok(mx.safetyChecks.powerOff.done && mx.safetyChecks.gasOff.done, '167 병합 안전 체크 합집합');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/착공 전 안전 점검/.test(build) && /안전 점검 .*개가 아직/.test(build), '167 시공 탭 안전 점검 UI·시작 후 미완료 경고 배선');
}

// ── 168 공사계약서·서명 ──
{
  const c = mk('구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층');
  c.clientName = '손님'; c.clientPhone = '010-1111-2222'; c.contractDate = '2026-12-18';
  const calc = computeEstimate(c);
  const txt = contractText(c, calc, null, null);
  ok(txt.includes('[공사계약서]') && txt.includes('발주자(손님): 손님') && txt.includes('시공자: 우리업체')
    && txt.includes('(서명)') && txt.includes('(서명·직인)') && txt.includes('대금 지급'),
  '168 계약서 당사자·지급·서명란');
  const doc = buildQuote(c, calc, null, null);
  ok(txt.includes(`합계:`) && doc.lines.every((l) => txt.includes(l.name)),
    '168 계약서 줄·합계가 견적서와 같은 기준');
  ok(!/가견적이며/.test(txt), '168 가견적 안내 특약은 계약서에 안 들어감');
  ok(!INTERNAL.some((w) => txt.includes(w)) && copyGateForText(txt).ok, '168 계약서 누출 0');
  const noDate = { ...c, contractDate: '' };
  ok(docGate(noDate, calc, 'contract', contractText(noDate, calc, null, null)).ok === false,
    '168 계약일 없으면 계약서 복사 차단');
  ok(docGate(c, { ...calc, identifyComplete: true, identifyMissing: [] }, 'contract', txt).ok === true, '168 당사자·계약일·금액·식별 갖추면 계약서 통과'); // 라운드711 계약서 식별 게이트
  const cheap = { ...c, calledPrice: '10' };
  ok(docGate(cheap, computeEstimate(cheap), 'contract', contractText(cheap, computeEstimate(cheap), null, null)).ok === false,
    '168 하한 아래 금액 계약서 차단');
  const docTab = src('../src/components/tabs/DocTab.jsx');
  ok(/공사계약서 \(서명용\)/.test(docTab) && /contractText/.test(docTab), '168 문서 탭 계약서 배선');
}

// ── 169 인수인계 메모 ──
{
  const c = mk('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  c.clientName = '손님'; c.clientPhone = '010-1111-2222'; c.stage = 'working';
  c.startDate = '2026-12-18'; c.notes = '엘베 예약 필요';
  c.contactLog = [{ id: 'ct1', date: '2026-12-17', kind: '전화', memo: '주말에 답 준다고 함' }];
  c.wasteLog = addWasteEntry([], { date: '2026-12-18', vehicle: '1톤', trips: 1, costMan: 45 });
  const calc = computeEstimate(c);
  const txt = handoverText(c, calc);
  ok(txt.startsWith('[현장 인수인계] 가족 전용') && txt.includes('손님에게 보내지 마세요')
    && txt.includes('단계: 시공중') && txt.includes('받을 돈') && txt.includes('최근 연락')
    && txt.includes('엘베 예약 필요') && txt.includes('폐기물 반출: 1대'),
  '169 인수인계 단계·돈·연락·메모·반출 한 장');
  ok(!INTERNAL.some((w) => txt.includes(w)), '169 인수인계에 원가·마진 없음');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/가족 인수인계 메모 복사/.test(info) && /handoverText/.test(info), '169 정보 탭 인수인계 배선');
  const quote = quoteText(buildQuote(c, calc, null, null), calc);
  ok(!quote.includes('인수인계') && !quote.includes('주말에 답 준다고 함'),
    '169 인수인계·연락 기록은 손님 문서에 안 나감');
}

// ── 170 연말 세무 자료·케이스 ──
{
  const rows = [
    { title: 'A현장', taxInvoice: true, includeVat: false, completedDate: '2026-11-01', _calc: { finalPrice: 500 } },
    { title: 'B현장', taxInvoice: true, includeVat: true, contractDate: '2026-12-01', _calc: { finalPrice: 550 } },
    { title: 'C현장', taxInvoice: false, completedDate: '2026-12-02', _calc: { finalPrice: 300 } },
    { title: 'D현장', taxInvoice: true, includeVat: false, completedDate: '2025-12-02', _calc: { finalPrice: 200 } },
  ];
  const s = yearlyTaxSummary(rows, '2026');
  ok(s.count === 2 && s.supply === 1000 && s.vat === 100 && s.total === 1100,
    '170 발행 체크·연도 필터+공급가·부가세 분리 (포함 역산·별도 가산)');
  ok(taxYearOf(rows[1]) === '2026' && taxYearOf({}) === '', '170 세무 기준 연도 판정');
  const txt = yearlyTaxText(rows, '2026');
  ok(txt.includes('2026년 세금계산서 발행 목록') && txt.includes('홈택스 실제 발행 내역과')
    && !txt.includes('C현장') && !INTERNAL.some((w) => txt.includes(w)),
  '170 세무 목록 대조 주의·미체크 제외·누출 0');
  ok(yearlyTaxText([], '2026').includes('체크된 현장이 없습니다'), '170 발행 0건 정직 안내');
  const home = src('../src/components/HomeScreen.jsx');
  ok(/세무 자료 복사/.test(home) && /yearlyTaxText/.test(home), '170 홈 세무 자료 배선');
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '170 풀 685·범위확인 293·임베딩 482 유지 (신규 0건)');
  const extra27 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra27.json', import.meta.url), 'utf8'));
  ok(extra27.cases.length === 0 && extra27.meta.new === 0
    && /템플릿/.test(extra27.meta.note) && /구간표/.test(extra27.meta.note),
  '170 extra27 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 170 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    c.location = c.location || '○○아파트 101동 1203호';
    c.clientName = '손님'; c.contractDate = kstToday();
    c.wasteLog = addWasteEntry([], { date: kstToday(), vehicle: '1톤', trips: 1, costMan: 45, memo: '내부 반출 메모' });
    c.safetyChecks = { powerOff: { done: true, date: kstToday() } };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `170 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    const contract = contractText(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w) || contract.includes(w))
      && !txt.includes('내부 반출 메모') && copyGateForText(txt).ok && copyGateForText(contract).ok,
    `170 ${name} 줄합·보여주기·문서·계약서 누출 0 (반출·안전 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.wasteLog.length === 1 && restored.safetyChecks.powerOff.done === true,
    `170 ${name} 저장·복구 금액 동일·반출·안전 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false
      && docGate(cheap, cheapCalc, 'contract', contractText(cheap, cheapCalc, null, null)).ok === false,
    `170 ${name} 하한 아래 최종·계약서 차단`);
  }
}

console.log(`round166-170 total ${n} checks passed`);
