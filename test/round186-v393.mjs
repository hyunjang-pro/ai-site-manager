// 라운드186~190 회귀: 하자 보증 만료 알림 · 입주 청소·마무리 체크 ·
// 열쇠·출입 기록 · 공사 보험·안전 서류 · 현장 종료 보고서 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { hasScope } from '../src/lib/constants.js';
import {
  warrantyAlerts, warrantyAlertLine,
  FINISH_ITEMS, normalizeFinishChecks, toggleFinishCheck, finishProgress,
  addKeyEntry, toggleKeyReturned, removeKeyEntry, normalizeKeyLog, keySummary,
  addDocEntry, removeDocEntry, normalizeDocLog, docSummary,
  closingBlockers, closingReportText,
} from '../src/lib/closingRecords.js';
import { handoverText } from '../src/lib/handover.js';
import { applyMerge } from '../src/lib/merge.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { kstToday, addDaysISO } from '../src/lib/date.js';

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
const bathCase = () => mk('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');

// ── 186 하자 보증 만료 알림 ──
{
  const c = bathCase();
  const noDate = warrantyAlerts(c, hasScope, '2026-12-18');
  ok(noDate.length >= 1 && noDate[0].status === '완료일 없음' && noDate[0].daysLeft === null,
    '186 완료일 없으면 남은 일수 지어내지 않음');
  c.completedDate = '2024-01-01';
  const expired = warrantyAlerts(c, hasScope, '2027-06-01');
  ok(expired[0].label.includes('방수') && expired[0].status === '만료' && expired[0].daysLeft < 0,
    '186 방수 3년 지난 보증은 만료로 표시');
  ok(/보증 만료됨/.test(warrantyAlertLine(expired[0])), '186 만료 안내 문구');
  const soon = warrantyAlerts({ ...c, completedDate: addDaysISO('2026-12-18', -(3 * 365 - 30)) }, hasScope, '2026-12-18');
  ok(soon[0].status === '곧 만료' && soon[0].daysLeft === 30 && /하자 점검 안내/.test(warrantyAlertLine(soon[0])),
    '186 만료 30일 전 곧 만료·점검 안내');
  const valid = warrantyAlerts({ ...c, completedDate: '2026-12-01' }, hasScope, '2026-12-18');
  ok(valid[0].status === '유효' && valid[0].daysLeft > 90, '186 유효한 보증은 남은 일수 표시');
  const demo = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  ok(warrantyAlerts(demo, hasScope, '2026-12-18').length === 0, '186 해당 범위 없으면 보증 지어내지 않음');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/warrantyAlerts/.test(build) && /warrantyAlertLine/.test(build), '186 시공 탭 보증 알림 UI 배선');
}

// ── 187 입주 청소·마무리 체크 ──
{
  let checks = toggleFinishCheck({}, 'cleaning', '2026-12-18');
  checks = toggleFinishCheck(checks, 'utility', '2026-12-18');
  const p = finishProgress(checks);
  ok(p.done === 2 && p.total === FINISH_ITEMS.length && p.open === FINISH_ITEMS.length - 2,
    '187 마무리 체크 진행 집계');
  ok(p.openLabels.includes('손님 최종 확인'), '187 남은 마무리 항목 이름 표시');
  checks = toggleFinishCheck(checks, 'cleaning', '2026-12-18');
  ok(finishProgress(checks).done === 1, '187 체크 해제');
  ok(finishProgress(toggleFinishCheck(checks, '없는항목')).done === 1, '187 없는 항목 체크 무해');
  ok(Object.keys(normalizeFinishChecks({ cleaning: { done: true, date: '2026-13-40' }, bogus: { done: true } })).length === 1
    && normalizeFinishChecks({ cleaning: { done: true, date: '2026-13-40' } }).cleaning.date === '',
  '187 깨진 체크 저장본 정규화');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/입주 청소·마무리 체크/.test(build), '187 시공 탭 마무리 체크 UI 배선');
}

// ── 188 열쇠·출입 기록 ──
{
  let log = addKeyEntry([], { date: '2026-12-18', label: '현관 열쇠 1개', holder: '아버지' });
  log = addKeyEntry(log, { date: '2026-12-18', label: '공동현관 카드' });
  ok(keySummary(log).count === 2 && keySummary(log).open === 2, '188 열쇠 미반납 집계');
  log = toggleKeyReturned(log, log[0].id, '2026-12-19');
  ok(keySummary(log).open === 1 && log[0].returnedDate === '2026-12-19', '188 반납 표시·반납일 기록');
  ok(addKeyEntry(log, { label: '  ' }).length === 2, '188 빈 열쇠 추가 차단');
  ok(normalizeKeyLog([{ label: '' }, null, { label: 'x', returned: 'yes' }]).length === 1
    && normalizeKeyLog([{ label: 'x', returned: 'yes' }])[0].returned === false,
  '188 깨진 열쇠 저장본 정규화');
  ok(removeKeyEntry(log, log[1].id).length === 1, '188 열쇠 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/열쇠·출입 기록/.test(build) && /비밀번호 자체는 적지 마세요/.test(build), '188 시공 탭 열쇠 UI·비밀번호 주의 배선');
}

// ── 189 공사 보험·안전 서류 ──
{
  let log = addDocEntry([], { kind: '산재·고용보험', name: '산재보험', expiryDate: '2026-12-01' });
  log = addDocEntry(log, { kind: '공사보험', name: '공사보험', expiryDate: '2027-01-10' });
  log = addDocEntry(log, { kind: '안전교육', name: '안전교육 이수' });
  const s = docSummary(log, '2026-12-18');
  ok(s.count === 3 && s.expired === 1 && s.soon === 1 && s.noExpiry === 1,
    '189 서류 만료·30일 이내·만료일 미기록 집계');
  ok(addDocEntry(log, { kind: '이상한값', name: '' }).length === 3, '189 빈 서류 추가 차단');
  ok(normalizeDocLog([{ name: '', kind: '기타 서류' }, { name: 'x', expiryDate: '2026-13-40' }]).length === 1
    && normalizeDocLog([{ name: 'x', expiryDate: '2026-13-40' }])[0].expiryDate === '',
  '189 깨진 서류 저장본 정규화');
  ok(removeDocEntry(log, log[0].id).length === 2, '189 서류 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/공사 보험·안전 서류/.test(build) && /만료됨 — 갱신하세요/.test(build), '189 시공 탭 서류 UI·만료 경고 배선');
}

// ── 190 현장 종료 보고서·케이스 ──
{
  const c = bathCase();
  c.completedDate = '2026-12-10';
  c.keyLog = addKeyEntry([], { date: '2026-12-01', label: '내부 열쇠' });
  c.docLog = addDocEntry([], { kind: '공사보험', name: '내부 서류', expiryDate: '2026-12-01' });
  const calc = { finalPrice: 500, paid: 400 };
  const blockers = closingBlockers(c, calc, '2026-12-18');
  ok(blockers.some((b) => b.includes('받을 돈')) && blockers.some((b) => b.includes('열쇠 미반납'))
    && blockers.some((b) => b.includes('서류 만료')) && blockers.some((b) => b.includes('마무리 체크')),
  '190 종료 전 남은 것 집계 (돈·열쇠·서류·마무리)');
  const report = closingReportText(c, calc, hasScope, '2026-12-18');
  ok(report.includes('가족 전용') && report.includes('남은 것:') && report.includes('보증:')
    && !INTERNAL.some((w) => report.includes(w)),
  '190 종료 보고서 가족 전용·남은 것·보증 포함, 내부 금액 없음');
  let checks = {};
  FINISH_ITEMS.forEach((item) => { checks = toggleFinishCheck(checks, item.id, '2026-12-18'); });
  const doneCase = { ...c, finishChecks: checks, keyLog: toggleKeyReturned(c.keyLog, c.keyLog[0].id, '2026-12-18'), docLog: [] };
  ok(closingBlockers(doneCase, { finalPrice: 500, paid: 500 }, '2026-12-18').length === 0
    && closingReportText(doneCase, { finalPrice: 500, paid: 500 }, hasScope, '2026-12-18').includes('종료 가능'),
  '190 다 끝나면 종료 가능 표시');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/현장 종료 보고서/.test(build) && /종료 보고서 복사/.test(build), '190 시공 탭 종료 보고서 UI 배선');
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '190 풀 685·범위확인 293·임베딩 482 유지 (신규 0건)');
  const extra31 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra31.json', import.meta.url), 'utf8'));
  ok(extra31.cases.length === 0 && extra31.meta.new === 0 && /템플릿/.test(extra31.meta.note),
    '190 extra31 0건·제외 사유 기록 (템플릿·평균)');
}

// ── 저장·복제·병합·인수인계 ──
{
  const c = bathCase();
  c.completedDate = kstToday();
  c.finishChecks = toggleFinishCheck({}, 'cleaning', kstToday());
  c.keyLog = addKeyEntry([], { date: kstToday(), label: '내부 열쇠' });
  c.docLog = addDocEntry([], { kind: '공사보험', name: '내부 서류', expiryDate: '2026-12-01' });
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(finishProgress(restored.finishChecks).done === 1 && restored.keyLog.length === 1 && restored.docLog.length === 1,
    '187~189 저장·복구 마무리 기록 보존');
  const dup = duplicateCase(c);
  ok(Object.keys(dup.finishChecks).length === 0 && dup.keyLog.length === 0 && dup.docLog.length === 0,
    '187~189 복제본에 전 손님 마무리 기록 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', keyLog: [{ id: 'ky1', date: '2026-12-01', label: '열쇠', holder: '', returned: true, returnedDate: '2026-12-10', memo: '' }], finishChecks: { cleaning: { done: true, date: '2026-12-10' } } }],
    [{ ...c, id: 'x1', keyLog: [{ id: 'ky1', date: '2026-12-01', label: '열쇠', holder: '', returned: false, returnedDate: '', memo: '' }, { id: 'ky2', date: '2026-12-02', label: '카드', holder: '', returned: false, returnedDate: '', memo: '' }], finishChecks: { utility: { done: true, date: '2026-12-11' } } }],
    { x1: 'current' },
  );
  const m = merged.find((x) => x.id === 'x1');
  ok(m.keyLog.length === 2 && m.keyLog.find((x) => x.id === 'ky1').returned === true
    && finishProgress(m.finishChecks).done === 2,
  '187·188 병합 합집합·반납/체크 표시 보존');
  const hand = handoverText(c, computeEstimate(c));
  ok(hand.includes('마무리 체크') && hand.includes('열쇠 반납') && hand.includes('서류 만료'),
    '187~189 인수인계에 마무리·열쇠·서류 표시');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('내부 열쇠') && !txt.includes('내부 서류'),
    '188·189 열쇠·서류 기록은 손님 문서에 안 나감');
}

// ── 190 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.completedDate = kstToday();
    c.finishChecks = toggleFinishCheck({}, 'cleaning', kstToday());
    c.keyLog = addKeyEntry([], { date: kstToday(), label: '내부 열쇠' });
    c.docLog = addDocEntry([], { kind: '공사보험', name: '내부 서류', expiryDate: '2026-12-01' });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `190 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 열쇠') && !txt.includes('내부 서류') && copyGateForText(txt).ok,
    `190 ${name} 줄합·보여주기·문서 누출 0 (마무리 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.keyLog.length === 1 && restored.docLog.length === 1,
    `190 ${name} 저장·복구 금액 동일·마무리 기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `190 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round186-190 total ${n} checks passed`);
