// 전수 22차 회귀: 저장·병합 축 — 기록 상한 100 절단 표시·tombstone 잔여.
// 상한이 목록마다 100/200/300으로 갈려 뒤 기록(방금 적은 것 포함)이 무음으로
// 잘렸고, 삭제 표시가 있어도 정화·단독 병합·paidOf에서 돈이 되살아났다.
import assert from 'node:assert';
import { sanitizeDeletedCases } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
import { normalizeContactLog, addContactEntry } from '../src/lib/contactLog.js';
import { normalizeDefectLog } from '../src/lib/defectLog.js';
import { normalizeWasteLog, wasteLogSummary } from '../src/lib/wasteLog.js';
import { normalizeCrewLog, addCrewEntry, crewLogSummary } from '../src/lib/siteRecords.js';
import { normalizeVehicleLog, normalizeCompetitorQuotes, vehicleSummary } from '../src/lib/opsRecords.js';
import { normalizeDiaryLog } from '../src/lib/diaryRecords.js';
import { normalizeComplaintLog, normalizePartnerLog } from '../src/lib/fieldRecords.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const base = (o = {}) => sanitizeStoredCase({
  id: 'c1', title: '현장', trade: 'demolition', sizeValue: 20, sizeUnit: '평', calibrationVersion: 3, createdAt: '2026-12-01', ...o,
});
const day = (i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
const rows = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));

// 1. 모든 기록 목록 상한 300 + 절단 표시 (needsCheck·truncatedRecords·최신 유지)
{
  const factories = {
    contactLog: (i) => ({ id: `r${i}`, date: day(i), kind: '전화', memo: `m${i}` }),
    defectLog: (i) => ({ id: `r${i}`, date: day(i), text: `t${i}` }),
    wasteLog: (i) => ({ id: `r${i}`, date: day(i), vehicle: '1톤', trips: 1, costMan: 1 }),
    materialReturns: (i) => ({ id: `r${i}`, date: day(i), item: `자재${i}`, amountMan: 1 }),
    crewLog: (i) => ({ id: `r${i}`, date: day(i), role: '철거공', count: 1, wageMan: 1 }),
    equipmentLog: (i) => ({ id: `r${i}`, item: `장비${i}`, rentDate: day(i), costMan: 1 }),
    referralLog: (i) => ({ id: `r${i}`, date: day(i), kind: '재방문', memo: `m${i}` }),
    competitorQuotes: (i) => ({ id: `r${i}`, date: day(i), company: `업체${i}`, amountMan: 1 }),
    visitLog: (i) => ({ id: `r${i}`, date: day(i), kind: '답사', memo: `m${i}` }),
    stockLog: (i) => ({ id: `r${i}`, date: day(i), item: `자재${i}` }),
    vehicleLog: (i) => ({ id: `r${i}`, date: day(i), kind: '주유', amountMan: 1 }),
    diaryLog: (i) => ({ id: `r${i}`, date: day(i), work: `w${i}` }),
    optionLog: (i) => ({ id: `r${i}`, date: day(i), item: `항목${i}`, choice: 'A' }),
    materialSpecLog: (i) => ({ id: `r${i}`, date: day(i), item: `자재${i}` }),
    delayLog: (i) => ({ id: `r${i}`, startDate: day(i), reason: '날씨' }),
    keyLog: (i) => ({ id: `r${i}`, date: day(i), label: `열쇠${i}` }),
    docLog: (i) => ({ id: `r${i}`, kind: '공사보험', name: `서류${i}`, expiryDate: day(i) }),
    complaintLog: (i) => ({ id: `r${i}`, date: day(i), text: `민원${i}` }),
    partnerLog: (i) => ({ id: `r${i}`, date: day(i), name: `업체${i}` }),
    accessLog: (i) => ({ id: `r${i}`, date: day(i), kind: '엘리베이터 예약' }),
    deliveryLog: (i) => ({ id: `r${i}`, item: `자재${i}`, expectedDate: day(i) }),
  };
  for (const [list, make] of Object.entries(factories)) {
    const c = base({ [list]: rows(350, make) });
    ok(c[list].length === 300 && c.needsCheck === true
      && c.truncatedRecords.some((x) => x.list === list && x.dropped === 50)
      && c[list].some((x) => x.id === 'r349') && !c[list].some((x) => x.id === 'r0'),
    `${list} 상한 300·절단 50 표시·최신 유지`);
  }
  // 상한 아래(옛 100 초과)는 잘리지 않는다
  const c150 = base({ contactLog: rows(150, factories.contactLog) });
  ok(c150.contactLog.length === 150 && !c150.truncatedRecords, 'contactLog 150건 유지·절단 표시 없음');
  const v150 = base({ vehicleLog: rows(150, factories.vehicleLog) });
  ok(vehicleSummary(v150.vehicleLog).totalMan === 150, 'vehicleLog 150건 금액 합계 유지');
  ok(wasteLogSummary(rows(150, factories.wasteLog)).costMan === 150, 'wasteLog 150건 실비 합계 유지');
}

// 2. 상한에서 새 기록 추가 — 방금 적은 것이 사라지지 않고 절단이 표시된다
{
  const full = normalizeContactLog(rows(300, (i) => ({ id: `ct${i}`, date: day(i), kind: '전화', memo: `m${i}` })));
  const added = addContactEntry(full, { date: '2026-12-31', kind: '전화', memo: 'NEW' });
  ok(added.length === 300 && added.some((x) => x.memo === 'NEW'), '상한에서 새 연락 기록 유지');
  ok(added.truncatedCount === 1, '상한 절단 건수 표시(truncatedCount)');
  ok(!JSON.stringify(added).includes('truncatedCount'), '절단 표시는 저장 JSON에 안 실림');
  const crewFull = normalizeCrewLog(rows(300, (i) => ({ id: `cw${i}`, date: day(i), role: 'x', count: 1, wageMan: 1 })));
  const crewAdded = addCrewEntry(crewFull, { date: '2026-12-31', role: '새인부', count: 1, wageMan: 22 });
  ok(crewAdded.some((x) => x.role === '새인부') && crewLogSummary(crewFull).dropped === 0
    && crewLogSummary(rows(350, (i) => ({ id: `cw${i}`, date: day(i), role: 'x', count: 1, wageMan: 1 }))).dropped === 50,
  '인부 상한 절단 요약 표시');
  // 병합 합집합이 상한을 넘으면 정화에서 절단 표시
  const a = base({ contactLog: rows(200, (i) => ({ id: `a${i}`, date: day(i), kind: '전화', memo: `a${i}` })), notes: 'a' });
  const b = base({ contactLog: rows(200, (i) => ({ id: `b${i}`, date: day(i), kind: '전화', memo: `b${i}` })), notes: 'b' });
  const merged = sanitizeStoredCase(applyMerge([a], [b], {})[0]);
  ok(merged.contactLog.length === 300 && merged.needsCheck === true
    && merged.truncatedRecords.some((x) => x.list === 'contactLog' && x.dropped === 100),
  '병합 합집합 상한 절단 표시');
  // 절단 표시는 재정화·재병합으로 중복 누적되지 않는다
  const again = sanitizeStoredCase(merged);
  ok(again.truncatedRecords.filter((x) => x.list === 'contactLog').length === 1, '절단 표시 중복 누적 금지');
  const junk = base({ truncatedRecords: [{ list: 123, dropped: 'x' }, { list: 'contactLog', dropped: 5 }] });
  ok(junk.truncatedRecords.length === 1 && junk.truncatedRecords[0].list === 'contactLog', '깨진 절단 표시 정리');
  ok(!base({ truncatedRecords: [{ list: 123, dropped: 'x' }] }).truncatedRecords, '깨진 절단 표시만 있으면 제거');
}

// 3. 객체맵 입력·id 없는 동일 기록·같은 id 다른 내용 (전 기록 모듈)
{
  ok(normalizeCompetitorQuotes({ cq1: { company: 'A', amountMan: 100 } })[0]?.id === 'cq1', '객체맵 competitorQuotes');
  ok(normalizeContactLog({ ct1: { date: '2026-12-01', kind: '전화', memo: 'hi' } }).length === 1, '객체맵 contactLog');
  ok(normalizeDiaryLog({ di1: { date: '2026-12-01', work: '철거' } }).length === 1, '객체맵 diaryLog');
  ok(normalizeWasteLog({ wl1: { date: '2026-12-01', vehicle: '1톤', trips: 1, costMan: 10 } }).length === 1, '객체맵 wasteLog');
  ok(addCrewEntry({ cw1: { date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 } },
    { date: '2026-12-02', role: '인부', count: 1, wageMan: 20 }).length === 2, '객체맵에 추가해도 기존 기록 유지');
  ok(normalizeVehicleLog([{ date: '2026-12-01', kind: '주유', amountMan: 5 },
    { date: '2026-12-01', kind: '주유', amountMan: 5 }]).length === 2, 'id 없는 동일 vehicleLog 2건');
  ok(normalizeDiaryLog([{ date: '2026-12-01', work: '철거' }, { date: '2026-12-01', work: '철거' }]).length === 2,
    'id 없는 동일 diaryLog 2건');
  ok(normalizeComplaintLog([{ date: '2026-12-01', text: '소음' }, { date: '2026-12-01', text: '소음' }]).length === 2,
    'id 없는 동일 complaintLog 2건');
  ok(normalizeWasteLog([{ date: '2026-12-01', vehicle: '1톤', trips: 1, costMan: 10 },
    { date: '2026-12-01', vehicle: '1톤', trips: 1, costMan: 10 }]).length === 2, 'id 없는 동일 wasteLog 2건');
  ok(normalizeContactLog([{ date: '2026-12-01', kind: '전화', memo: 'hi' },
    { date: '2026-12-01', kind: '전화', memo: 'hi' }]).length === 2, 'id 없는 동일 contactLog 2건');
  const sameIdDiff = normalizeCrewLog([
    { id: 'cw1', date: '2026-12-01', role: 'a', count: 1, wageMan: 20 },
    { id: 'cw1', date: '2026-12-02', role: 'b', count: 1, wageMan: 30 },
  ]);
  ok(sameIdDiff.length === 2 && sameIdDiff[0].id !== sameIdDiff[1].id, '같은 id 다른 인부 기록 둘 다 유지');
  const sameIdSame = normalizeDefectLog([
    { id: 'df1', date: '2026-12-01', text: '누수', done: false },
    { id: 'df1', date: '2026-12-01', text: '누수', done: true, doneDate: '2026-12-05' },
  ]);
  ok(sameIdSame.length === 1 && sameIdSame[0].done === true && sameIdSame[0].doneDate === '2026-12-05',
    '같은 id 복사본은 처리 표시만 합침');
}

// 4. 불리언·배열·객체 오염과 원 단위 문자열 (직접 정규화)
{
  ok(normalizeVehicleLog([{ id: 'v1', date: '2026-12-01', kind: '주유', amountMan: true },
    { id: 'v2', date: '2026-12-01', kind: '주유', amountMan: [22] }]).every((x) => x.amountMan === 0),
  '불리언·배열 차량 금액 금지');
  ok(normalizeWasteLog([{ id: 'w1', date: '2026-12-01', vehicle: '1톤', trips: true, costMan: [10] }])[0].costMan === 0,
    '배열 폐기물 실비 금지');
  ok(normalizeContactLog([{ id: 'c1', date: '2026-12-01', kind: '전화', memo: { a: 1 } },
    { id: 'c2', date: '2026-12-01', kind: '전화', memo: ['a', 'b'] },
    { id: 'c3', date: '2026-12-01', kind: '전화', memo: true }]).every((x) => x.memo === ''),
  '객체·배열·불리언 메모 금지');
  const partner = normalizePartnerLog([{ id: 'p1', name: '업체', rating: true, phone: ['010', '1234'] }])[0];
  ok(partner.rating === 0 && partner.phone === '', '불리언 평점·배열 전화 금지');
  ok(normalizeVehicleLog([{ id: 'v1', date: '2026-12-01', kind: '주유', amountMan: '220000' }])[0].amountMan === 22,
    '차량 금액 원 단위 문자열');
  ok(normalizeCrewLog([{ id: 'cw1', date: '2026-12-01', role: 'x', count: 1, wageMan: '220000' }])[0].wageMan === 22,
    '일당 원 단위 문자열 직접 정규화');
}

// 5. tombstone 잔여 — 정화·단독 병합·paidOf에서 되살아나지 않는다
{
  const selfTomb = base({ paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] });
  ok(paidOf(selfTomb) === 0 && selfTomb.paymentsLog.length === 0, '정화에서 삭제 표시 입금 제거');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100 }], deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] }) === 0,
    'paidOf 삭제 표시 입금 제외');
  ok(paidOf({ paidAmount: 100, deletedRecords: [{ list: 'paymentsLog', id: 'legacy-paid' }] }) === 0,
    'paidOf legacy 삭제 표시 제외');
  const added = applyMerge([], [{ id: 'c9', title: '새', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] }], {});
  ok(paidOf(added[0]) === 0 && added[0].paymentsLog.length === 0, '새로 오는 현장 자기 삭제 표시 적용');
  const ident = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] };
  ok(paidOf(applyMerge([ident], [JSON.parse(JSON.stringify(ident))], {})[0]) === 0, '똑같은 현장 자기 삭제 표시 적용');
  const onlyHere = applyMerge([ident], [], {});
  ok(paidOf(onlyHere[0]) === 0, '이 폰에만 있는 현장 자기 삭제 표시 적용');
  ok(applyMerge([{ id: 'c1', title: 'A', extraWorks: ['바닥 미장'],
    deletedRecords: [{ list: 'extraWorks', id: '바닥 미장' }] }],
  [{ id: 'c1', title: 'B', extraWorks: ['바닥 미장', '타일'] }], {})[0].extraWorks.join() === '타일',
  'extraWorks 문자열 삭제 표시');
  ok(applyMerge([{ id: 'c1', title: 'A', deletedRecords: [{ list: 'contactLog', id: 'ct-2026-12-01-전화-hi' }] }],
    [{ id: 'c1', title: 'B', contactLog: [{ date: '2026-12-01', kind: '전화', memo: 'hi' }] }], {})[0]
    .contactLog.length === 0, 'id 없는 연락 기록 생성 id 삭제 표시');
  ok(applyMerge([{ id: 'c1', title: 'A', deletedRecords: [{ list: 'crewLog', id: 'cw-2026-12-01-철거공-1-22' }] }],
    [{ id: 'c1', title: 'B', crewLog: [{ date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 }] }], {})[0]
    .crewLog.length === 0, 'id 없는 인부 기록 생성 id 삭제 표시');
  const demo = applyMerge([{ id: 'c1', title: 'A', demolition: { items: [{ id: 'tile' }] },
    deletedRecords: [{ list: 'demolition.items', id: 'tile' }] }],
  [{ id: 'c1', title: 'B', demolition: { items: [{ id: 'tile' }, { id: 'wall' }] } }], {})[0];
  ok(demo.demolition.items.length === 1 && demo.demolition.items[0].id === 'wall', '철거 항목 삭제 표시');
  const design = applyMerge([{ id: 'c1', title: 'A', design: { details: [{ id: 'd1', label: '조명' }] },
    deletedRecords: [{ list: 'design.details', id: 'd1' }] }],
  [{ id: 'c1', title: 'B', design: { details: [{ id: 'd1', label: '조명' }, { id: 'd2', label: '도배' }] } }], {})[0];
  ok(design.design.details.length === 1 && design.design.details[0].id === 'd2', '디자인 상세 합집합·삭제 표시');
}

// 6. tombstone 시각·별칭·상한
{
  ok(base({ deletedRecords: [{ list: 'paymentsLog', id: 'p1', deletedAt: '2026-12-19' }] })
    .deletedRecords[0].at === '2026-12-19', 'deletedAt 별칭');
  ok(base({ deletedRecords: [{ list: ' paymentsLog ', id: ' p1 ' }] }).deletedRecords[0].list === 'paymentsLog',
    '목록명 공백 정리');
  ok(!base({ deletedRecords: [{ list: 'junkList', id: 'j1' }] }).deletedRecords, '모르는 목록 삭제 표시 제거');
  const junkFirst = base({ deletedRecords: [{ list: 'paymentsLog', id: 'pReal' },
    ...rows(600, (i) => ({ list: 'junkList', id: `j${i}` }))] });
  ok(junkFirst.deletedRecords.some((x) => x.id === 'pReal'), '쓰레기 표시가 진짜 표시를 밀어내지 않음');
  const tomb600 = base({ deletedRecords: rows(600, (i) => ({ list: 'paymentsLog', id: `p${i}`, at: day(i) })) });
  ok(tomb600.deletedRecords.length === 600, '삭제 표시 600건 유지(옛 상한 500)');
  const tomb2100 = base({ deletedRecords: [{ list: 'paymentsLog', id: 'pUndated' },
    ...rows(2100, (i) => ({ list: 'paymentsLog', id: `p${i}`, at: day(i) }))] });
  ok(tomb2100.deletedRecords.length === 2000 && tomb2100.needsCheck === true
    && tomb2100.truncatedRecords.some((x) => x.list === 'deletedRecords' && x.dropped === 101)
    && tomb2100.deletedRecords.some((x) => x.id === 'pUndated')
    && !tomb2100.deletedRecords.some((x) => x.id === 'p0'),
  '삭제 표시 상한 2000·절단 표시·날짜 없는 표시 우선 유지');
  const latestWins = applyMerge(
    [{ id: 'c1', title: 'A', deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19' }] }],
    [{ id: 'c1', title: 'B', deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-01' }] }], {})[0];
  ok(latestWins.deletedRecords[0].at === '2026-12-19', '늦은 삭제 표시가 병합에서 이김');
  const tz = applyMerge(
    [{ id: 'c1', title: 'A', deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19T16:00:00Z' }] }],
    [{ id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20T00:30:00+09:00' }] }], {})[0];
  ok(paidOf(tz) === 0, '시간대 오프셋 시각 비교(삭제가 더 늦음)');
  const dot = applyMerge(
    [{ id: 'c1', title: 'A', deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026.12.19' }] }],
    [{ id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }] }], {})[0];
  ok(paidOf(dot) === 100, '점 표기 삭제일 뒤 재기록 유지');
  const invalid = applyMerge(
    [{ id: 'c1', title: 'A', deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19' }] }],
    [{ id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 100, updatedAt: 'zzz' }] }], {})[0];
  ok(paidOf(invalid) === 0, '깨진 수정 시각으로 되살아나지 않음');
  // 수정 시각이 정규화를 거쳐도 남아 삭제 뒤 재기록이 산다
  const reAdded = base({ crewLog: [{ id: 'cw1', date: '2026-12-20', role: '철거공', count: 1, wageMan: 22, updatedAt: '2026-12-20' }],
    deletedRecords: [{ list: 'crewLog', id: 'cw1', at: '2026-12-19' }] });
  ok(reAdded.crewLog.length === 1 && reAdded.crewLog[0].updatedAt === '2026-12-20', '기록 수정 시각 보존·재기록 유지');
  const emptyTomb = analyzeMerge([{ id: 'c1', title: 'A', deletedRecords: [] }], [{ id: 'c1', title: 'A' }]);
  ok(emptyTomb.identical === 1 && emptyTomb.conflicts.length === 0, '빈 삭제 표시는 가짜 충돌 아님');
}

// 7. 삭제 전파 판정 잔여 — 기록만 있는 현장, 지운 기록만 남은 현장
{
  for (const [k, v] of [
    ['delayLog', [{ id: 'dl1', startDate: '2026-12-01', reason: '날씨' }]],
    ['accessLog', [{ id: 'ac1', date: '2026-12-01', kind: '엘리베이터 예약' }]],
    ['editJournal', [{ at: '2026-12-01', label: '수정' }]],
    ['crew', [{ id: 'cr1', role: '철거공', people: 2 }]],
    ['thanksSentDate', '2026-12-01'],
    ['satisfaction', { score: 5 }],
  ]) {
    const an = analyzeMerge([base({ [k]: v })], [], { deletedThere: [{ id: 'c1' }] });
    ok(an.removedByDelete.length === 0 && an.conflicts.length === 1, `${k}만 있는 현장 삭제 차단`);
  }
  ok(analyzeMerge([base({})], [], { deletedThere: { c1: { at: '2026-12-19' } } }).removedByDelete.length === 1,
    '객체맵 삭제 기록 전파');
  const tombOnly = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] };
  ok(caseMoneySummary(tombOnly).paymentCount === 0, '삭제 표시 입금은 돈 판정에서 제외');
  ok(analyzeMerge([tombOnly], [], { deletedThere: [{ id: 'c1' }] }).removedByDelete.length === 1,
    '지운 기록만 남은 현장은 삭제 전파');
  ok(sanitizeDeletedCases([{ id: 123, at: '2026-12-01' }])[0]?.id === '123', '숫자 id 삭제 기록 유지');
  ok(sanitizeDeletedCases([{ id: 'a', at: '2026-13-99' }])[0].at === '', '없는 날짜 삭제 기록 정리');
  ok(sanitizeDeletedCases([{ id: 'a', at: '2026.12.19' }])[0].at === '2026-12-19', '점 표기 삭제일 정규화');
  const dup = duplicateCase(base({ needsCheck: true,
    contactLog: rows(350, (i) => ({ id: `ct${i}`, date: day(i), kind: '전화', memo: `m${i}` })) }));
  ok(dup.needsCheck === false && dup.contactLog.length === 0 && !dup.truncatedRecords, '복제본에 절단·확인 표시 안 묻음');
}

console.log(`round742-v460 ${n} checks ok`);
