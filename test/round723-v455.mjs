// 전수 20차 회귀: 저장·병합·백업 축 — 입금 이중합산·백업 비밀키·삭제 전파·
// 객체맵 id 승계·중복 돈줄·extraWorks 합집합·원 단위 문자열·id trim/해시.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const base = (o = {}) => sanitizeStoredCase({
  id: 'c1', title: '현장', trade: 'demolition', sizeValue: 20, sizeUnit: '평', calibrationVersion: 3, ...o,
});

// 1. legacy-paid 누적값 + 다른 폰 상세 원장(60+40) = 100 (200 금지), 양방향
{
  const a = base({ paidAmount: 100 });
  const b = base({
    paymentsLog: [
      { id: 'p1', date: '2026-12-01', amount: 60, memo: '계약금' },
      { id: 'p2', date: '2026-12-10', amount: 40, memo: '중도금' },
    ],
    notes: '다름',
  });
  ok(paidOf(applyMerge([a], [b], { c1: 'current' })[0]) === 100, 'legacy+상세 current 100');
  ok(paidOf(applyMerge([a], [b], { c1: 'incoming' })[0]) === 100, 'legacy+상세 incoming 100');
  ok(paidOf(applyMerge([b], [a], {})[0]) === 100, '상세+legacy 100');
  // 상세 합계가 누적값에 못 미치면 모자란 만큼만 잔여로 남는다
  const partial = base({ paymentsLog: [{ id: 'p1', amount: 60, memo: '계약금' }], notes: 'x' });
  ok(paidOf(applyMerge([a], [partial], {})[0]) === 100, 'legacy100+상세60=100');
}

// 2. 백업 비밀키 확장 + 검사 동기화, shipping 오탐 방지, pin 숫자 적발
{
  const secretKeys = ['사업자등록번호', '개인키', 'api키', 'authCode', 'passcode', 'pwd',
    'acctNumber', 'businessRegNumber', 'corpRegNo', 'encryptionKey', 'jwt', 'rrn', '보안카드번호'];
  const extra = {};
  secretKeys.forEach((k) => { extra[k] = 'SECRET-VALUE-1234'; });
  const bk = buildBackup({ cases: [{ id: 'c1', extra, keyLog: [{ id: 'k1', label: '현관' }] }], settings: {} }, {});
  ok(Object.keys(bk.cases[0].extra).length === 0, '백업 비밀키 전부 제거');
  ok(bk.cases[0].keyLog.length === 1, 'keyLog는 백업에 유지');
  ok(backupHasSecrets(bk) === false, '제거 후 검사 통과');
  secretKeys.forEach((k) => ok(backupHasSecrets({ [k]: 'SECRET-VALUE-1234' }) === true, `검사 적발 ${k}`));
  ok(backupHasSecrets({ shipping: '택배로 보냄' }) === false, 'shipping 오탐 없음');
  ok(backupHasSecrets({ pin: 123 }) === true, 'pin 숫자 적발');
  ok(backupHasSecrets({ pin: '' }) === false, '빈 pin은 비밀 아님');
}

// 3. 삭제 전파 recordCount 확장 — 기록만 있는 현장은 지우지 않고 충돌로
{
  const entry = { id: 'x1', date: '2026-12-01', text: '기록', work: '기록', label: '기록', item: '자재', name: '업체' };
  for (const k of ['defectLog', 'diaryLog', 'docLog', 'partnerLog', 'stockLog', 'deliveryLog',
    'keyLog', 'complaintLog', 'visitLog', 'referralLog', 'materialSpecLog', 'customChecklist']) {
    const c = base({ [k]: [entry] });
    const an = analyzeMerge([c], [], { deletedThere: [{ id: 'c1' }] });
    ok(an.removedByDelete.length === 0 && an.conflicts.length === 1, `${k} 삭제 차단·충돌`);
  }
  for (const [k, v] of [
    ['safetyChecks', { ppe: { done: true, date: '2026-12-01' } }],
    ['finishChecks', { cleaning: { done: true, date: '2026-12-01' } }],
    ['finishChecks', { clean: { done: true, date: '2026-12-01' } }],
    ['orderChecks', { tile: { done: true } }],
    ['gates', { deposit: true }],
    ['bid', { amount: 500 }],
    ['negotiation', { proposal: '500' }],
    ['waste', { actualCost: 80, applyActual: true }],
    ['customPlan', { people: '2', days: '3', wage: '22', material: '100' }],
    ['clientPhone', '010-1234-5678'],
  ]) {
    const c = base({ [k]: v });
    const an = analyzeMerge([c], [], { deletedThere: [{ id: 'c1' }] });
    ok(an.removedByDelete.length === 0 && an.conflicts.length === 1, `${k} 삭제 차단·충돌`);
  }
  // 기록 없는 현장은 삭제가 전파된다 (기존 동작 유지)
  const empty = base({});
  ok(analyzeMerge([empty], [], { deletedThere: [{ id: 'c1' }] }).removedByDelete.length === 1,
    '빈 현장은 삭제 전파');
}

// 4. 객체맵 id 승계 — {p1:{...}}와 [{id:'p1'}] 병합 시 한 건
{
  const a = base({ paymentsLog: { p1: { amount: 100, memo: '계약금' } }, notes: 'a' });
  const b = base({ paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금' }], notes: 'b' });
  ok(a.paymentsLog[0].id === 'p1', '객체맵 입금 id 승계');
  ok(paidOf(applyMerge([a], [b], {})[0]) === 100, '객체맵 입금 병합 100');
  const crewA = base({ crewLog: { cw1: { date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 } }, notes: 'a' });
  const crewB = base({ crewLog: [{ id: 'cw1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 }], notes: 'b' });
  ok(applyMerge([crewA], [crewB], {})[0].crewLog.length === 1, '객체맵 crewLog 병합 1건');
  const lineA = base({ extraLines: { e1: { name: '콘센트', amount: 10, agreed: true } }, notes: 'a' });
  const lineB = base({ extraLines: [{ id: 'e1', name: '콘센트', amount: 10, agreed: true }], notes: 'b' });
  const mergedLine = applyMerge([lineA], [lineB], {})[0];
  ok(mergedLine.extraLines.length === 1 && caseMoneySummary(mergedLine).agreedMan === 10,
    '객체맵 extraLines 병합 1건');
  // 정화를 거치지 않은 원본 객체맵도 병합에서 펴진다
  const raw = applyMerge(
    [{ id: 'c1', title: 'A', paymentsLog: { p1: { amount: 100, memo: '계약금' } } }],
    [{ id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금' }] }], {})[0];
  ok(paidOf(raw) === 100, '원본 객체맵 입금 병합 100');
}

// 5. 중복 id 돈줄 정화 — 같은 id·같은 내용 1건, 다른 내용은 둘 다
{
  const s = base({
    extraLines: [
      { id: 'e1', name: '콘센트', amount: 10, agreed: true },
      { id: 'e1', name: '콘센트', amount: 10, agreed: true },
    ],
    changeLogs: [
      { id: 'g1', type: 'increase', amount: 30, agreed: true },
      { id: 'g1', type: 'increase', amount: 30, agreed: true },
    ],
  });
  ok(s.extraLines.length === 1 && s.changeLogs.length === 1, '중복 id 동일 내용 1건');
  ok(caseMoneySummary(s).agreedMan === 40, '합의금 이중합산 없음');
  const diff = base({
    extraLines: [
      { id: 'e1', name: '콘센트', amount: 10, agreed: true },
      { id: 'e1', name: '조명', amount: 20, agreed: true },
    ],
  });
  ok(diff.extraLines.length === 2, '같은 id 다른 내용은 유지');
}

// 6. extraWorks 문자열 합집합
{
  const a = base({ extraWorks: ['바닥 미장'], notes: 'a' });
  const b = base({ extraWorks: ['난방 보강', '타일'], notes: 'b' });
  ok(JSON.stringify(applyMerge([a], [b], {})[0].extraWorks) === JSON.stringify(['바닥 미장', '난방 보강', '타일']),
    'extraWorks 문자열 합집합');
  ok(applyMerge([base({ notes: 'a' })], [b], {})[0].extraWorks.length === 2,
    'extraWorks 빈 쪽 선택에도 합집합');
}

// 7. 원 단위 문자열 정규화
{
  const act = base({ actuals: { contractMan: '5000000', settledMan: '3000000', costMan: '2000000', sentMan: '5500000' } });
  ok(act.actuals.contractMan === '500' && act.actuals.settledMan === '300'
    && act.actuals.costMan === '200' && act.actuals.sentMan === '550', 'actuals 원 단위');
  const rec = base({
    crewLog: [{ id: 'cw1', date: '2026-12-01', role: '철거공', count: 1, wageMan: '220000' }],
    materialReturns: [{ id: 'mr1', date: '2026-12-01', item: '타일', amountMan: '1000000', done: true }],
  });
  ok(rec.crewLog[0].wageMan === 22, 'crewLog 일당 원 단위');
  ok(rec.materialReturns[0].amountMan === 100, 'materialReturns 원 단위');
  const dsp = base({
    dispatch: { dayPay: '220000' },
    negotiation: { proposal: '5000000' },
    waste: { actualCost: '3000000', applyActual: true },
  });
  ok(dsp.dispatch.dayPay === '22' && dsp.negotiation.proposal === '500' && dsp.waste.actualCost === 300,
    'dayPay·proposal·waste.actualCost 원 단위');
  ok(base({ calledPrice: '50000' }).calledPrice === '5', 'calledPrice 5자리 원 단위');
  ok(base({ calledPrice: '₩500000' }).calledPrice === '50', 'calledPrice ₩ 파싱');
  ok(base({ calledPrice: '５０００００' }).calledPrice === '50', 'calledPrice 전각 파싱');
  ok(base({ calledPrice: '500' }).calledPrice === '500', 'calledPrice 만원 유지');
  ok(paidOf(base({ paymentsLog: [{ id: 'p1', amount: '50000', memo: '계약금' }] })) === 5,
    '입금 5자리 원 단위');
}

// 8. id trim + 해시 씨앗에 전화 포함
{
  ok(base({ id: ' c1 ' }).id === 'c1', '현장 id trim');
  const mk = (phone) => sanitizeStoredCase({
    title: '같은현장', createdAt: '2026-12-01', trade: 'demolition', sizeValue: 20,
    location: '안동 101호', clientPhone: phone,
  });
  ok(mk('010-1111-2222').id !== mk('010-3333-4444').id, '전화 다르면 해시 id 다름');
  ok(mk('010-1111-2222').id === mk('01011112222').id, '전화 표기만 다르면 같은 id');
  const both = applyMerge([], [mk('010-1111-2222'), mk('010-3333-4444')], {});
  ok(both.length === 2, '같은 제목 다른 손님 현장 둘 다 유지');
}

console.log(`round723-v455 ${n} checks ok`);
