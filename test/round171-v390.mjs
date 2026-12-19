// 라운드171~175 회귀: 자재 반품·교환 · 인부 출역·일당 정산 · 장비 대여 ·
// 손님 만족·후기 요청 · 재방문·소개 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import {
  addMaterialReturn, toggleMaterialReturn, removeMaterialReturn, normalizeMaterialReturns, materialReturnSummary,
  addCrewEntry, toggleCrewPaid, removeCrewEntry, normalizeCrewLog, crewLogSummary,
  addEquipmentEntry, toggleEquipmentReturned, removeEquipmentEntry, normalizeEquipmentLog, equipmentSummary,
  normalizeSatisfaction, reviewRequestText,
  addReferralEntry, toggleReferralConverted, removeReferralEntry, normalizeReferralLog, referralSummary,
} from '../src/lib/siteRecords.js';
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

// ── 171 자재 반품·교환 ──
{
  let log = addMaterialReturn([], { date: '2026-12-18', kind: '반품', item: '타일 3박스', amountMan: 12 });
  log = addMaterialReturn(log, { date: '2026-12-19', kind: '교환', item: '수전 1개' });
  ok(materialReturnSummary(log).open === 2 && materialReturnSummary(log).refundMan === 0,
    '171 미처리 2건·처리 전 환급 합계 0 (미기록을 환급으로 안 읽음)');
  log = toggleMaterialReturn(log, log[0].id, '2026-12-20');
  const s = materialReturnSummary(log);
  ok(s.open === 1 && s.refundMan === 12 && log[0].doneDate === '2026-12-20', '171 처리 표시+환급 확정+처리일');
  ok(addMaterialReturn(log, { item: '  ' }).length === 2, '171 빈 품목 추가 차단');
  ok(removeMaterialReturn(log, log[1].id).length === 1, '171 반품 기록 삭제');
  ok(normalizeMaterialReturns([{ item: '', kind: '우주' }, null, { item: '도배지', amountMan: -5 }]).length === 1
    && normalizeMaterialReturns([{ item: '도배지', amountMan: -5 }])[0].amountMan === 0,
  '171 깨진 반품 저장본 정규화');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/자재 반품·교환 기록/.test(build) && /미처리/.test(build), '171 시공 탭 반품 기록 UI 배선');
}

// ── 172 인부 출역·일당 정산 ──
{
  let log = addCrewEntry([], { date: '2026-12-18', role: '철거공', count: 3, wageMan: 22 });
  log = addCrewEntry(log, { date: '2026-12-19', role: '조공', count: 2, wageMan: 17 });
  let s = crewLogSummary(log);
  ok(s.personDays === 5 && s.totalMan === 100 && s.unpaidMan === 100 && s.days === 2,
    '172 인일·일당 합계·미지급 계산 (3×22+2×17=100)');
  log = toggleCrewPaid(log, log[0].id, '2026-12-19');
  s = crewLogSummary(log);
  ok(s.unpaidMan === 34 && log[0].paidDate === '2026-12-19', '172 지급 표시 시 미지급 감소+지급일');
  ok(normalizeCrewLog([{ date: '2026-13-40', count: 999, wageMan: 9999 }])[0].count === 50
    && normalizeCrewLog([{ date: '2026-12-18', count: 1, wageMan: 9999 }])[0].wageMan === 200,
  '172 인원·일당 상한 정규화');
  ok(removeCrewEntry(log, log[1].id).length === 1, '172 출역 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/인부 출역·일당 정산/.test(build) && /오늘 출역 기록/.test(build), '172 시공 탭 출역 UI 배선');
}

// ── 173 장비 대여 기록 ──
{
  let log = addEquipmentEntry([], { item: '브레이커', rentDate: '2026-12-16', dueDate: '2026-12-17', costMan: 8 });
  log = addEquipmentEntry(log, { item: '사다리차', rentDate: '2026-12-18', dueDate: '2026-12-20' });
  let s = equipmentSummary(log, '2026-12-18');
  ok(s.out === 2 && s.overdue === 1 && s.costMan === 8, '173 미반납·기한 지남·대여료 합계');
  log = toggleEquipmentReturned(log, log[0].id, '2026-12-18');
  s = equipmentSummary(log, '2026-12-18');
  ok(s.out === 1 && s.overdue === 0 && log[0].returnedDate === '2026-12-18', '173 반납 표시 시 기한 경고 해제');
  ok(addEquipmentEntry(log, { item: '' }).length === 2
    && normalizeEquipmentLog([{ item: 'x', dueDate: '2026-02-30' }])[0].dueDate === '',
  '173 빈 장비 차단·없는 날짜 정규화');
  ok(removeEquipmentEntry(log, log[1].id).length === 1, '173 장비 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/장비 대여 기록/.test(build) && /기한 지남/.test(build), '173 시공 탭 장비 UI 배선');
}

// ── 174 손님 만족·후기 요청 ──
{
  ok(normalizeSatisfaction({ score: 9 }).score === 5 && normalizeSatisfaction(null).score === 0
    && normalizeSatisfaction({ score: 4, reviewDone: 'yes' }).reviewDone === false,
  '174 만족도 정규화 (상한·빈 값·깨진 표시)');
  const before = reviewRequestText({ clientName: '김 사장님', stage: 'build' });
  ok(before.ok === false && before.text === '', '174 공사 끝나기 전 후기 요청 차단');
  const after = reviewRequestText({ clientName: '김 사장님', completedDate: '2026-12-18' }, '우리업체');
  ok(after.ok && after.text.includes('후기 한 줄') && after.text.includes('안 하셔도 됩니다')
    && !INTERNAL.some((w) => after.text.includes(w)) && copyGateForText(after.text).ok,
  '174 완료 후 후기 요청 문구 (부담 없음·누출 0)');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/손님 만족·후기 요청/.test(info) && /후기 요청 문구 복사/.test(info), '174 정보 탭 만족·후기 UI 배선');
}

// ── 175 재방문·소개 기록 + 케이스 ──
{
  let log = addReferralEntry([], { date: '2026-12-18', kind: '소개받음', memo: '옆집 사장님 소개' });
  log = addReferralEntry(log, { date: '2026-12-19', kind: '재방문', memo: '욕실 추가 문의' });
  log = toggleReferralConverted(log, log[0].id);
  const s = referralSummary(log);
  ok(s.count === 2 && s.received === 1 && s.revisit === 1 && s.converted === 1, '175 재방문·소개·계약 집계');
  ok(addReferralEntry(log, { memo: ' ' }).length === 2 && removeReferralEntry(log, log[1].id).length === 1,
    '175 빈 메모 차단·기록 삭제');
  ok(normalizeReferralLog([{ kind: '우주', memo: 'x' }])[0].kind === '재방문', '175 깨진 종류 정규화');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/재방문·소개 기록/.test(info), '175 정보 탭 재방문·소개 UI 배선');
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '175 풀 685·범위확인 293·임베딩 482 유지 (신규 0건)');
  const extra28 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra28.json', import.meta.url), 'utf8'));
  ok(extra28.cases.length === 0 && extra28.meta.new === 0 && /템플릿/.test(extra28.meta.note),
    '175 extra28 0건·제외 사유 기록 (템플릿·평균)');
}

// ── 저장·복제·병합·인수인계 ──
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  c.materialReturns = addMaterialReturn([], { date: kstToday(), kind: '반품', item: '내부 반품 메모', amountMan: 5 });
  c.crewLog = addCrewEntry([], { date: kstToday(), role: '철거공', count: 2, wageMan: 22 });
  c.equipmentLog = addEquipmentEntry([], { item: '브레이커', rentDate: kstToday(), dueDate: '2020-01-01' });
  c.satisfaction = { score: 5, askedDate: kstToday(), reviewAskedDate: '', reviewDone: false, memo: '내부 만족 메모' };
  c.referralLog = addReferralEntry([], { date: kstToday(), kind: '소개받음', memo: '내부 소개 메모' });
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.materialReturns.length === 1 && restored.crewLog.length === 1
    && restored.equipmentLog.length === 1 && restored.satisfaction.score === 5
    && restored.referralLog.length === 1, '171~175 저장·복구 운영 기록 보존');
  const dup = duplicateCase(c);
  ok(dup.materialReturns.length === 0 && dup.crewLog.length === 0 && dup.equipmentLog.length === 0
    && dup.satisfaction.score === 0 && dup.referralLog.length === 0,
  '171~175 복제본에 전 손님 운영 기록 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', crewLog: [{ id: 'cw1', date: '2026-12-18', role: '철거공', count: 1, wageMan: 22, paid: true, paidDate: '2026-12-18', memo: '' }], satisfaction: { score: 0, askedDate: '', reviewAskedDate: '', reviewDone: false, memo: '' } }],
    [{ ...c, id: 'x1', crewLog: [{ id: 'cw1', date: '2026-12-18', role: '철거공', count: 1, wageMan: 22, paid: false, paidDate: '', memo: '' }, { id: 'cw2', date: '2026-12-19', role: '조공', count: 1, wageMan: 17, paid: false, paidDate: '', memo: '' }], satisfaction: { score: 5, askedDate: '2026-12-19', reviewAskedDate: '', reviewDone: true, memo: '' } }],
    { x1: 'current' },
  );
  const m = merged.find((x) => x.id === 'x1');
  ok(m.crewLog.length === 2 && m.crewLog.find((x) => x.id === 'cw1').paid === true && m.satisfaction.score === 5,
    '171~175 병합 합집합·지급 표시·만족도 보존');
  const hand = handoverText(c, computeEstimate(c));
  ok(hand.includes('자재 반품·교환 1건') && hand.includes('인부 일당 미지급 44만원')
    && hand.includes('장비 반납 1건') && hand.includes('기한 지남'),
  '171~173 인수인계 다음 할 일에 미처리 운영 기록 표시');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('내부 반품 메모') && !txt.includes('내부 만족 메모') && !txt.includes('내부 소개 메모'),
    '171~175 운영 기록은 손님 문서에 안 나감');
}

// ── 175 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.materialReturns = addMaterialReturn([], { date: kstToday(), kind: '반품', item: '내부 반품 메모' });
    c.crewLog = addCrewEntry([], { date: kstToday(), role: '철거공', count: 2, wageMan: 22 });
    c.equipmentLog = addEquipmentEntry([], { item: '브레이커', rentDate: kstToday() });
    c.referralLog = addReferralEntry([], { date: kstToday(), kind: '재방문', memo: '내부 소개 메모' });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `175 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 반품 메모') && !txt.includes('내부 소개 메모') && copyGateForText(txt).ok,
    `175 ${name} 줄합·보여주기·문서 누출 0 (운영 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.crewLog.length === 1 && restored.equipmentLog.length === 1,
    `175 ${name} 저장·복구 금액 동일·운영 기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `175 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round171-175 total ${n} checks passed`);
