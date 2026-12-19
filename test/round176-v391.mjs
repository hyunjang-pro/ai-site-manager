// 라운드176~180 회귀: 경쟁 견적 메모 · 현장 방문 예약 · 자재 재고·창고 ·
// 차량·유류 · 월별 손익 요약 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import {
  addCompetitorQuote, removeCompetitorQuote, normalizeCompetitorQuotes, competitorSummary,
  addVisitEntry, toggleVisitDone, removeVisitEntry, normalizeVisitLog, visitSummary,
  addStockEntry, toggleStockUsed, removeStockEntry, normalizeStockLog, stockSummary,
  addVehicleEntry, removeVehicleEntry, normalizeVehicleLog, vehicleSummary,
  monthlyProfitSummary,
} from '../src/lib/opsRecords.js';
import { addCrewEntry, addMaterialReturn, toggleMaterialReturn } from '../src/lib/siteRecords.js';
import { handoverText } from '../src/lib/handover.js';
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

// ── 176 경쟁 견적 메모 ──
{
  let log = addCompetitorQuote([], { date: '2026-12-18', company: '옆 업체', amountMan: 280, scopeMemo: '폐기물 별도' });
  log = addCompetitorQuote(log, { date: '2026-12-18', company: '다른 업체', amountMan: 320 });
  const s = competitorSummary(log, 300);
  ok(s.count === 2 && s.lowestMan === 280 && s.gapMan === 20 && s.scopeUnknown === 1,
    '176 최저 경쟁가·우리 금액 차이·범위 미확인 집계');
  ok(competitorSummary(log, 250).gapMan === -30, '176 우리가 쌀 때 차이 음수');
  ok(addCompetitorQuote(log, { company: ' ', amountMan: 0 }).length === 2, '176 빈 경쟁 견적 추가 차단');
  ok(removeCompetitorQuote(log, log[0].id).length === 1, '176 경쟁 견적 기록 삭제');
  ok(normalizeCompetitorQuotes([{ company: '', amountMan: 0 }, null, { amountMan: -5 }]).length === 0,
    '176 깨진 경쟁 견적 저장본 정규화');
  const profit = src('../src/components/tabs/ProfitTab.jsx');
  ok(/경쟁 견적 메모/.test(profit) && /범위 미확인/.test(profit), '176 수익 탭 경쟁 견적 UI 배선');
}

// ── 177 현장 방문 예약 ──
{
  let log = addVisitEntry([], { date: '2026-12-17', kind: '답사', memo: '오후 2시' });
  log = addVisitEntry(log, { date: '2026-12-20', kind: '상담' });
  let s = visitSummary(log, '2026-12-18');
  ok(s.open === 2 && s.overdue === 1 && s.next.date === '2026-12-20', '177 지난 약속·다음 방문 집계');
  log = toggleVisitDone(log, log[0].id, '2026-12-18');
  s = visitSummary(log, '2026-12-18');
  ok(s.overdue === 0 && log[0].doneDate === '2026-12-18', '177 완료 표시 시 지난 약속 경고 해제');
  ok(addVisitEntry(log, { date: '2026-13-40' }).length === 2, '177 없는 날짜 예약 차단');
  ok(normalizeVisitLog([{ date: '2026-12-18', kind: '우주', time: '25:99' }])[0].kind === '답사'
    && normalizeVisitLog([{ date: '2026-12-18', time: '25:99' }])[0].time === '',
  '177 깨진 종류·시간 정규화');
  ok(removeVisitEntry(log, log[1].id).length === 1, '177 방문 예약 삭제');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/현장 방문 예약/.test(info) && /지난 약속/.test(info), '177 정보 탭 방문 예약 UI 배선');
}

// ── 178 자재 재고·창고 ──
{
  let log = addStockEntry([], { date: '2026-12-18', item: '도배지 2롤', place: '창고' });
  log = addStockEntry(log, { date: '2026-12-18', item: '실리콘 5개', place: '차량' });
  let s = stockSummary(log);
  ok(s.held === 2 && s.warehouse === 1 && s.used === 0, '178 보관 중·창고 재고 집계');
  log = toggleStockUsed(log, log[0].id, '2026-12-19');
  s = stockSummary(log);
  ok(s.held === 1 && s.used === 1 && log[0].usedDate === '2026-12-19', '178 사용 표시+사용일');
  ok(addStockEntry(log, { item: ' ' }).length === 2
    && normalizeStockLog([{ item: 'x', place: '우주' }])[0].place === '창고',
  '178 빈 자재 차단·깨진 보관 장소 정규화');
  ok(removeStockEntry(log, log[1].id).length === 1, '178 재고 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/자재 재고·창고 기록/.test(build) && /보관 중/.test(build), '178 시공 탭 재고 UI 배선');
}

// ── 179 차량·유류 ──
{
  let log = addVehicleEntry([], { date: '2026-12-18', kind: '주유', amountMan: 8 });
  log = addVehicleEntry(log, { date: '2026-12-18', kind: '통행료', amountMan: 1.2 });
  const s = vehicleSummary(log);
  ok(s.count === 2 && Math.abs(s.totalMan - 9.2) < 0.001 && s.fuelMan === 8, '179 차량 비용 합계·주유 분리');
  ok(normalizeVehicleLog([{ kind: '우주', amountMan: 99999 }])[0].kind === '주유'
    && normalizeVehicleLog([{ amountMan: 99999 }])[0].amountMan === 10000,
  '179 깨진 종류·금액 상한 정규화');
  ok(removeVehicleEntry(log, log[0].id).length === 1, '179 차량 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/차량·유류 기록/.test(build), '179 시공 탭 차량 UI 배선');
}

// ── 180 월별 손익 요약 + 케이스 ──
{
  const rows = [
    {
      _calc: { finalPrice: 500, paid: 500 },
      crewLog: addCrewEntry([], { date: '2026-12-18', role: '철거공', count: 2, wageMan: 22 }),
      wasteLog: [{ id: 'w1', date: '2026-12-18', vehicle: '1톤', trips: 2, costMan: 30, memo: '' }],
      equipmentLog: [{ id: 'e1', item: '브레이커', rentDate: '2026-12-18', dueDate: '', costMan: 8, returned: true, returnedDate: '', memo: '' }],
      vehicleLog: addVehicleEntry([], { date: '2026-12-18', kind: '주유', amountMan: 8 }),
      materialReturns: toggleMaterialReturn(addMaterialReturn([], { date: '2026-12-18', item: '타일', amountMan: 10 }), addMaterialReturn([], { date: '2026-12-18', item: '타일', amountMan: 10 })[0].id, '2026-12-18'),
    },
    { _calc: { finalPrice: 300, paid: 100 } },
  ];
  // 반품 환급은 처리된 것만 — 위 구성은 id가 달라 미처리일 수 있어 직접 확정한다
  rows[0].materialReturns = [{ id: 'mr1', date: '2026-12-18', kind: '반품', item: '타일', qty: '', amountMan: 10, done: true, doneDate: '2026-12-18', memo: '' }];
  const s = monthlyProfitSummary(rows);
  ok(s.contractMan === 800 && s.receivedMan === 600 && s.crewMan === 44 && s.wasteMan === 30
    && s.equipMan === 8 && s.vehicleMan === 8 && s.refundMan === 10,
  '180 월별 계약·받은 돈·기록 지출 항목 집계');
  ok(s.recordedCostMan === 80 && s.netRecordedMan === 520 && s.hasRecords === true,
    '180 기록된 지출만 뺀 금액 (600−80=520, 실제 순익 아님)');
  ok(monthlyProfitSummary([{ _calc: { finalPrice: 100, paid: 100 } }]).hasRecords === false,
    '180 기록 없으면 손익 요약 안 띄움');
  const home = src('../src/components/HomeScreen.jsx');
  ok(/월별 손익 요약\(가족 전용\)/.test(home) && /실제 남는 돈과 다릅니다/.test(home),
    '180 홈 월별 손익 요약+한계 문구 배선');
  ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483,
    '180 풀 686·범위확인 294·임베딩 483 유지 (신규 0건)');
  const extra29 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra29.json', import.meta.url), 'utf8'));
  ok(extra29.cases.length === 0 && extra29.meta.new === 0 && /템플릿/.test(extra29.meta.note),
    '180 extra29 0건·제외 사유 기록 (템플릿·평균)');
}

// ── 저장·복제·병합·인수인계 ──
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  c.competitorQuotes = addCompetitorQuote([], { date: kstToday(), company: '내부 경쟁 업체', amountMan: 280, scopeMemo: '내부 범위 메모' });
  c.visitLog = addVisitEntry([], { date: '2099-01-01', kind: '답사', memo: '내부 방문 메모' });
  c.stockLog = addStockEntry([], { date: kstToday(), item: '내부 재고 자재', place: '창고' });
  c.vehicleLog = addVehicleEntry([], { date: kstToday(), kind: '주유', amountMan: 8 });
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.competitorQuotes.length === 1 && restored.visitLog.length === 1
    && restored.stockLog.length === 1 && restored.vehicleLog.length === 1,
  '176~179 저장·복구 운영 기록 보존');
  const dup = duplicateCase(c);
  ok(dup.competitorQuotes.length === 0 && dup.visitLog.length === 0
    && dup.stockLog.length === 0 && dup.vehicleLog.length === 0,
  '176~179 복제본에 전 손님 운영 기록 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', visitLog: [{ id: 'vs1', date: '2026-12-18', time: '', kind: '답사', memo: '', done: true, doneDate: '2026-12-18' }] }],
    [{ ...c, id: 'x1', visitLog: [{ id: 'vs1', date: '2026-12-18', time: '', kind: '답사', memo: '', done: false, doneDate: '' }, { id: 'vs2', date: '2026-12-20', time: '', kind: '상담', memo: '', done: false, doneDate: '' }] }],
    { x1: 'current' },
  );
  const m = merged.find((x) => x.id === 'x1');
  ok(m.visitLog.length === 2 && m.visitLog.find((x) => x.id === 'vs1').done === true,
    '177 병합 합집합·완료 표시 보존');
  const hand = handoverText(c, computeEstimate(c));
  ok(hand.includes('다음 방문:') && hand.includes('남은 자재: 1건 보관 중'),
    '177·178 인수인계에 다음 방문·남은 자재 표시');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('내부 경쟁 업체') && !txt.includes('내부 범위 메모')
    && !txt.includes('내부 방문 메모') && !txt.includes('내부 재고 자재'),
  '176~179 운영 기록은 손님 문서에 안 나감');
}

// ── 180 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.competitorQuotes = addCompetitorQuote([], { date: kstToday(), company: '내부 경쟁 업체', amountMan: 280 });
    c.visitLog = addVisitEntry([], { date: '2099-01-01', kind: '답사', memo: '내부 방문 메모' });
    c.stockLog = addStockEntry([], { date: kstToday(), item: '내부 재고 자재' });
    c.vehicleLog = addVehicleEntry([], { date: kstToday(), kind: '주유', amountMan: 8 });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `180 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 경쟁 업체') && !txt.includes('내부 방문 메모') && copyGateForText(txt).ok,
    `180 ${name} 줄합·보여주기·문서 누출 0 (운영 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.visitLog.length === 1 && restored.vehicleLog.length === 1,
    `180 ${name} 저장·복구 금액 동일·운영 기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `180 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round176-180 total ${n} checks passed`);
