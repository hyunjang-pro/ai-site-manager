// 라운드191~195 회귀: 손님 민원·요청 기록 · 협력업체 연락처·평가 ·
// 현장 주차·엘베 예약 · 자재 납품 확인 · 공사 완료 축하·감사 문자 ·
// 케이스 0건 · 교차검수+실사용 판정. 페르소나는 시뮬레이션이며
// 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { hasScope } from '../src/lib/constants.js';
import {
  addComplaintEntry, toggleComplaintDone, removeComplaintEntry, normalizeComplaintLog, complaintSummary,
  addPartnerEntry, ratePartnerEntry, removePartnerEntry, normalizePartnerLog, partnerSummary,
  addAccessEntry, toggleAccessDone, removeAccessEntry, normalizeAccessLog, accessSummary,
  addDeliveryEntry, toggleDeliveryReceived, removeDeliveryEntry, normalizeDeliveryLog, deliverySummary,
  thanksGate, thanksMessageText, normalizeThanksSentDate,
} from '../src/lib/fieldRecords.js';
import { closingBlockers } from '../src/lib/closingRecords.js';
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
const bathCase = () => mk('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');

// ── 191 손님 민원·요청 기록 ──
{
  let log = addComplaintEntry([], { date: '2026-12-18', kind: '이웃·관리실 민원', text: '소음 민원' });
  log = addComplaintEntry(log, { date: '2026-12-18', kind: '손님 요청', text: '실리콘 다시 봐 달라' });
  ok(complaintSummary(log).open === 2 && complaintSummary(log).openComplaints === 1,
    '191 민원·요청 미처리 집계');
  log = toggleComplaintDone(log, log[0].id, '2026-12-19');
  ok(complaintSummary(log).open === 1 && log[0].doneDate === '2026-12-19', '191 처리 표시·처리일 기록');
  ok(addComplaintEntry(log, { text: '  ' }).length === 2, '191 빈 민원 추가 차단');
  ok(normalizeComplaintLog([{ text: '' }, null, { text: 'x', kind: '이상한값', done: 'yes' }]).length === 1
    && normalizeComplaintLog([{ text: 'x', kind: '이상한값', done: 'yes' }])[0].kind === '기타'
    && normalizeComplaintLog([{ text: 'x', done: 'yes' }])[0].done === false,
  '191 깨진 민원 저장본 정규화');
  ok(removeComplaintEntry(log, log[1].id).length === 1, '191 민원 기록 삭제');
  const c = { ...bathCase(), complaintLog: log };
  ok(closingBlockers(c, { finalPrice: 500, paid: 500 }, '2026-12-18').some((b) => b.includes('민원·요청')),
    '191 처리 안 된 민원은 종료 남은 것에 표시');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/손님 민원·요청 기록/.test(build), '191 시공 탭 민원 UI 배선');
}

// ── 192 협력업체 연락처·평가 ──
{
  let log = addPartnerEntry([], { date: '2026-12-18', name: '내부 타일업체', trade: '타일', phone: '010-0000-0000', rating: 5 });
  log = addPartnerEntry(log, { date: '2026-12-18', name: '내부 설비업체', trade: '설비', rating: 2 });
  const s = partnerSummary(log);
  ok(s.count === 2 && s.noPhone === 1 && s.lowRated === 1 && s.avgRating === 3.5,
    '192 협력업체 연락처 없음·평가 낮음·평균 집계');
  log = ratePartnerEntry(log, log.find((x) => x.rating === 2).id, 4);
  ok(partnerSummary(log).lowRated === 0 && partnerSummary(log).avgRating === 4.5, '192 평가 변경');
  ok(addPartnerEntry(log, { name: ' ' }).length === 2, '192 빈 업체 추가 차단');
  ok(normalizePartnerLog([{ name: '' }, { name: 'x', rating: 9 }]).length === 1
    && normalizePartnerLog([{ name: 'x', rating: 9 }])[0].rating === 0,
  '192 깨진 업체 저장본 정규화 (범위 밖 평가 버림)');
  ok(removePartnerEntry(log, log[0].id).length === 1, '192 업체 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/협력업체 연락처·평가/.test(build) && /평가 낮음/.test(build), '192 시공 탭 협력업체 UI·낮은 평가 경고 배선');
}

// ── 193 현장 주차·엘베 예약 ──
{
  let log = addAccessEntry([], { date: '2026-12-17', kind: '엘리베이터 예약', time: '09:00' });
  log = addAccessEntry(log, { date: '2026-12-20', kind: '주차 등록' });
  const s = accessSummary(log, '2026-12-18');
  ok(s.open === 2 && s.overdue === 1 && s.next.kind === '주차 등록',
    '193 지난 예약·다음 예약 집계');
  log = toggleAccessDone(log, log[0].id);
  ok(accessSummary(log, '2026-12-18').overdue === 0, '193 예약 완료 표시');
  ok(addAccessEntry(log, { date: '2026-12-20', kind: '이상한값' }).length === 2
    && addAccessEntry(log, { kind: '주차 등록' }).length === 2,
  '193 종류·날짜 없는 예약 추가 차단');
  ok(normalizeAccessLog([{ kind: '주차 등록', date: '2026-12-20', time: '25:99' }])[0].time === '',
    '193 깨진 시간 정규화');
  ok(removeAccessEntry(log, log[1].id).length === 1, '193 예약 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/현장 주차·엘베 예약/.test(build) && /날짜 지남/.test(build), '193 시공 탭 예약 UI·지난 예약 경고 배선');
}

// ── 194 자재 납품 확인 ──
{
  let log = addDeliveryEntry([], { item: '욕실 타일 20박스', expectedDate: '2026-12-17' });
  log = addDeliveryEntry(log, { item: '변기', expectedDate: '2026-12-20', issue: '깨진 것 1개' });
  const s = deliverySummary(log, '2026-12-18');
  ok(s.open === 2 && s.overdue === 1 && s.issues === 1, '194 납품 늦음·문제 집계');
  log = toggleDeliveryReceived(log, log[0].id, '2026-12-18');
  ok(deliverySummary(log, '2026-12-18').overdue === 0 && log[0].receivedDate === '2026-12-18',
    '194 받음 표시·받은 날 기록');
  ok(addDeliveryEntry(log, { item: ' ' }).length === 2, '194 빈 자재 추가 차단');
  ok(normalizeDeliveryLog([{ item: '' }, { item: 'x', expectedDate: '2026-13-40', received: 'yes' }]).length === 1
    && normalizeDeliveryLog([{ item: 'x', expectedDate: '2026-13-40' }])[0].expectedDate === '',
  '194 깨진 납품 저장본 정규화');
  ok(removeDeliveryEntry(log, log[1].id).length === 1, '194 납품 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/자재 납품 확인/.test(build) && /납품 늦음/.test(build), '194 시공 탭 납품 UI·늦음 경고 배선');
}

// ── 195 공사 완료 축하·감사 문자·케이스 ──
{
  const c = bathCase();
  ok(thanksGate(c, { finalPrice: 500, paid: 500 }).ok === false
    && thanksGate(c, { finalPrice: 500, paid: 500 }).missing.some((m) => m.includes('완료일')),
  '195 완료일 없으면 감사 문자 차단');
  c.completedDate = '2026-12-10';
  c.clientName = '김손님';
  ok(thanksGate(c, { finalPrice: 500, paid: 400 }).ok === false
    && thanksGate(c, { finalPrice: 500, paid: 400 }).missing.some((m) => m.includes('잔금')),
  '195 잔금 정산 전 감사 문자 차단');
  ok(thanksGate(c, { finalPrice: 500, paid: 500 }).ok === true, '195 완료·정산 후 감사 문자 가능');
  const msg = thanksMessageText(c, '우리업체');
  ok(msg.includes('김손님님') && msg.includes('감사합니다') && msg.includes('소개')
    && !INTERNAL.some((w) => msg.includes(w)) && !/\d+만원/.test(msg),
  '195 감사 문자 문안 (이름·감사·소개, 금액·내부 정보 없음)');
  ok(thanksMessageText({ completedDate: '2026-12-10' }).startsWith('안녕하세요'),
    '195 손님 이름 없으면 이름 지어내지 않음');
  ok(normalizeThanksSentDate('2026-13-40') === '' && normalizeThanksSentDate('2026-12-18') === '2026-12-18',
    '195 보낸 날 정규화');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/공사 완료 축하·감사 문자/.test(build) && /감사 문자 복사/.test(build), '195 시공 탭 감사 문자 UI 배선');
  ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483,
    '195 풀 686·범위확인 294·임베딩 483 유지 (신규 0건)');
  const extra32 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra32.json', import.meta.url), 'utf8'));
  ok(extra32.cases.length === 0 && extra32.meta.new === 0 && /템플릿/.test(extra32.meta.note),
    '195 extra32 0건·제외 사유 기록 (템플릿·평균·옛 견적)');
}

// ── 저장·복제·병합·인수인계 ──
{
  const c = bathCase();
  c.completedDate = kstToday();
  c.complaintLog = addComplaintEntry([], { date: kstToday(), kind: '손님 민원', text: '내부 민원' });
  c.partnerLog = addPartnerEntry([], { date: kstToday(), name: '내부 업체', trade: '타일', rating: 2 });
  c.accessLog = addAccessEntry([], { date: '2020-01-01', kind: '엘리베이터 예약' });
  c.deliveryLog = addDeliveryEntry([], { item: '내부 자재', expectedDate: '2020-01-01' });
  c.thanksSentDate = kstToday();
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.complaintLog.length === 1 && restored.partnerLog.length === 1
    && restored.accessLog.length === 1 && restored.deliveryLog.length === 1
    && restored.thanksSentDate === kstToday(),
  '191~195 저장·복구 운영 기록 보존');
  const dup = duplicateCase(c);
  ok(dup.complaintLog.length === 0 && dup.partnerLog.length === 0 && dup.accessLog.length === 0
    && dup.deliveryLog.length === 0 && dup.thanksSentDate === '',
  '191~195 복제본에 전 손님 운영 기록 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', complaintLog: [{ id: 'cp1', date: '2026-12-01', kind: '손님 민원', text: '민원', done: true, doneDate: '2026-12-10', memo: '' }], deliveryLog: [{ id: 'dl1', item: '타일', qty: '', expectedDate: '2026-12-05', received: true, receivedDate: '2026-12-06', issue: '' }], thanksSentDate: '2026-12-10' }],
    [{ ...c, id: 'x1', complaintLog: [{ id: 'cp1', date: '2026-12-01', kind: '손님 민원', text: '민원', done: false, doneDate: '', memo: '' }, { id: 'cp2', date: '2026-12-02', kind: '손님 요청', text: '요청', done: false, doneDate: '', memo: '' }], deliveryLog: [{ id: 'dl1', item: '타일', qty: '', expectedDate: '2026-12-05', received: false, receivedDate: '', issue: '' }], thanksSentDate: '' }],
    { x1: 'current' },
  );
  const m = merged.find((x) => x.id === 'x1');
  ok(m.complaintLog.length === 2 && m.complaintLog.find((x) => x.id === 'cp1').done === true
    && m.deliveryLog[0].received === true && m.thanksSentDate === '2026-12-10',
  '191·194·195 병합 합집합·처리/받음/보낸 날 보존');
  const hand = handoverText({ ...c, thanksSentDate: '' }, computeEstimate(c));
  ok(hand.includes('민원·요청 처리') && hand.includes('주차·엘베 예약 지난 것')
    && hand.includes('자재 납품 늦은 것') && hand.includes('협력업체')
    && hand.includes('감사 문자'),
  '191~195 인수인계에 민원·예약·납품·협력업체·감사 문자 표시');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('내부 민원') && !txt.includes('내부 업체') && !txt.includes('내부 자재'),
    '191·192·194 운영 기록은 손님 문서에 안 나감');
}

// ── 195 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.complaintLog = addComplaintEntry([], { date: kstToday(), kind: '손님 민원', text: '내부 민원' });
    c.partnerLog = addPartnerEntry([], { date: kstToday(), name: '내부 업체', trade: '타일', rating: 2 });
    c.accessLog = addAccessEntry([], { date: kstToday(), kind: '엘리베이터 예약' });
    c.deliveryLog = addDeliveryEntry([], { item: '내부 자재', expectedDate: kstToday() });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `195 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 민원') && !txt.includes('내부 업체') && !txt.includes('내부 자재')
      && copyGateForText(txt).ok,
    `195 ${name} 줄합·보여주기·문서 누출 0 (운영 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.complaintLog.length === 1 && restored.deliveryLog.length === 1,
    `195 ${name} 저장·복구 금액 동일·운영 기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `195 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round191-195 total ${n} checks passed`);
