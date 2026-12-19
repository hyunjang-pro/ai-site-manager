// 전수 23차 회귀: 저장·병합 축 — 다중집합 tombstone 잔여.
// 동일 기록 여러 건에서 표시 하나로 전부 죽거나, 접미사(-2) 표시가
// 아무것도 못 죽여 지운 기록이 되살아나고 건수가 불어났다.
// 표시 {list,id,at,count,keep}: count=지운 복사본 수, keep=생존 예약.
import assert from 'node:assert';
import { buildBackup } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseFingerprint, caseMoneySummary, purgeTombstoned, recordKeyOf } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { migratePayments, normalizePaymentLog, paidOf } from '../src/lib/payments.js';
import { normalizeCrewLog } from '../src/lib/siteRecords.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const base = (o = {}) => sanitizeStoredCase({
  id: 'c1', title: '현장', trade: 'demolition', sizeValue: 20, sizeUnit: '평', calibrationVersion: 3, ...o,
});
const crew = { date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 };
const crewBase = 'cw-2026-12-01-철거공-1-22';

// 1. id 없는 동일 기록 — 접미사 표시가 해당 복사본만 죽인다
{
  const cur = { id: 'c1', title: 'A', crewLog: normalizeCrewLog([crew]),
    deletedRecords: [{ list: 'crewLog', id: `${crewBase}-2` }] };
  const inc = { id: 'c1', title: 'B', crewLog: [crew, crew] };
  ok(applyMerge([cur], [inc], {})[0].crewLog.length === 1, '둘째 복사본 삭제·이 폰 선택 1건');
  ok(applyMerge([cur], [inc], { c1: 'incoming' })[0].crewLog.length === 1, '둘째 복사본 삭제·다른 쪽 선택 1건');
  const cur1 = { id: 'c1', title: 'A', crewLog: [{ ...crew, id: `${crewBase}-2` }],
    deletedRecords: [{ list: 'crewLog', id: crewBase }] };
  ok(applyMerge([cur1], [inc], {})[0].crewLog.length === 1, '첫 복사본 삭제·생존본 유지 1건');
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase }] }).crewLog.length === 1, '정화: base 표시 하나로 둘 다 죽지 않음');
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew],
    deletedRecords: [{ list: 'crewLog', id: `${crewBase}-2` }] }).crewLog.length === 1, '정화: 접미사 표시가 둘째를 죽임');
  const three = { id: 'c1', title: 'B', crewLog: [crew, crew, crew] };
  const cur3 = { id: 'c1', title: 'A', crewLog: normalizeCrewLog([crew, crew]),
    deletedRecords: [{ list: 'crewLog', id: `${crewBase}-3` }] };
  ok(applyMerge([cur3], [three], {})[0].crewLog.length === 2, '셋째 복사본 삭제 2건 유지');
  // 다른 기록 모듈도 같은 규칙
  const contact = { date: '2026-12-01', kind: '전화', memo: 'hi' };
  ok(purgeTombstoned({ id: 'c1', contactLog: [contact, contact],
    deletedRecords: [{ list: 'contactLog', id: 'ct-2026-12-01-전화-hi-2' }] }).contactLog.length === 1,
  '연락 기록 둘째 복사본 삭제');
  const waste = { date: '2026-12-01', vehicle: '1톤', trips: 1, costMan: 10 };
  ok(purgeTombstoned({ id: 'c1', wasteLog: [waste, waste],
    deletedRecords: [{ list: 'wasteLog', id: 'wl-2026-12-01-1톤-1-10' }] }).wasteLog.length === 1,
  '폐기물 기록 첫 복사본만 삭제');
  const diary = { date: '2026-12-01', work: '철거' };
  ok(applyMerge([{ id: 'c1', title: 'A', diaryLog: [{ ...diary, id: 'di-2026-12-01-철거' }],
    deletedRecords: [{ list: 'diaryLog', id: 'di-2026-12-01-철거-2' }] }],
  [{ id: 'c1', title: 'B', diaryLog: [diary, diary] }], {})[0].diaryLog.length === 1, '일지 둘째 복사본 삭제 병합');
}

// 2. count·keep 다중집합 표시
{
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase, count: 2 }] }).crewLog.length === 1,
  'count 2 표시가 복사본 2건 삭제');
  const once = purgeTombstoned({ id: 'c1', crewLog: [crew, crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase, count: 2 }] });
  ok(purgeTombstoned(once).crewLog.length === 1, 'count 표시 재적용 때 생존본 안 죽음');
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase }, { list: 'crewLog', id: crewBase }] }).crewLog.length === 0,
  '중복 표시는 복사본을 하나씩 지운 것으로 합산');
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew],
    deletedRecords: { crewLog: [crewBase, crewBase] } }).crewLog.length === 0, '맵형 중복 표시 합산');
  // 양쪽에 전파된 같은 표시는 더하지 않는다
  const both = applyMerge(
    [{ id: 'c1', title: 'A', crewLog: [crew], deletedRecords: [{ list: 'crewLog', id: crewBase, count: 1 }] }],
    [{ id: 'c1', title: 'B', crewLog: [crew, crew], deletedRecords: [{ list: 'crewLog', id: crewBase, count: 1 }] }], {})[0];
  ok(both.crewLog.length === 1 && !both.deletedRecords[0].count, '전파된 표시는 병합에서 합산 금지');
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase, count: 1, keep: 1 }] }).crewLog.length === 1,
  'keep 1 생존 예약');
  ok(purgeTombstoned({ id: 'c1', crewLog: [{ ...crew, id: `${crewBase}-2` }],
    deletedRecords: [{ list: 'crewLog', id: crewBase, count: 1, keep: 1 }] }).crewLog.length === 1,
  'keep 있는 표시가 생존 접미사본 안 죽임');
  ok(!base({ deletedRecords: [{ list: 'crewLog', id: 'x', count: 0 }] }).deletedRecords, 'count 0 표시는 버림');
  ok(base({ deletedRecords: [{ list: 'crewLog', id: 'x', count: '2', keep: '1' }] })
    .deletedRecords[0].count === 2, '문자열 count·keep 보존');
  ok(base({ deletedRecords: [{ list: 'crewLog', id: 'x', count: 1.9 }] }).deletedRecords[0].count === undefined
    || base({ deletedRecords: [{ list: 'crewLog', id: 'x', count: 1.9 }] }).deletedRecords[0].count === 1,
  '소수 count 내림');
  ok(base({ deletedRecords: [{ list: 'crewLog', id: 'x', count: true }] }).deletedRecords.length === 1,
    '불리언 count는 기본 1로 표시 유지');
  ok(caseFingerprint({ id: 'c1', deletedRecords: [{ list: 'crewLog', id: 'x', count: 2 }] })
    !== caseFingerprint({ id: 'c1', deletedRecords: [{ list: 'crewLog', id: 'x' }] }),
  'count 차이는 지문 충돌로 표시');
}

// 3. 같은 id 다른 내용 — 갈라진 둘째 기록 삭제
{
  const ecur = { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: '콘센트', amount: 10, agreed: true }],
    deletedRecords: [{ list: 'extraLines', id: 'e1-2' }] };
  const einc = { id: 'c1', title: 'B', extraLines: [
    { id: 'e1', name: '콘센트', amount: 10, agreed: true },
    { id: 'e1', name: '조명', amount: 20, agreed: true }] };
  const em = applyMerge([ecur], [einc], {})[0];
  ok(em.extraLines.length === 1 && em.extraLines[0].name === '콘센트', 'extraLines 둘째 줄 삭제 부활 금지');
  ok(normalizePaymentLog([{ id: 'p1', amount: 100 }, { id: 'p1', amount: 50 }])[1].id === 'p1-2',
    '입금 접미사 발생 순서 규칙');
  const pcur = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1-2' }] };
  const pinc = { id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 50 }] };
  ok(paidOf(applyMerge([pcur], [pinc], {})[0]) === 100, '입금 둘째 기록 삭제 병합');
  const pLegacy = { ...pcur, deletedRecords: [{ list: 'paymentsLog', id: 'p1-1' }] };
  ok(applyMerge([pLegacy], [pinc], {})[0].paymentsLog.length === 1, '옛 순번 접미사(p1-1) 표시 별칭');
  ok(purgeTombstoned({ id: 'c1', paymentsLog: pinc.paymentsLog,
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] }).paymentsLog.length === 1,
  '입금 첫 기록만 지우면 둘째 생존');
  const crewDiff = purgeTombstoned({ id: 'c1', crewLog: [
    { id: 'cw1', date: '2026-12-01', role: 'a', count: 1, wageMan: 20 },
    { id: 'cw1', date: '2026-12-02', role: 'b', count: 1, wageMan: 30 }],
  deletedRecords: [{ list: 'crewLog', id: 'cw1-2' }] });
  ok(crewDiff.crewLog.length === 1 && crewDiff.crewLog[0].role === 'a', '같은 id 다른 인부 둘째 삭제');
  const change = purgeTombstoned({ id: 'c1', changeLogs: [
    { id: 'ch1', date: '2026-12-01', amount: 10, text: 'a', agreed: true },
    { id: 'ch1', date: '2026-12-02', amount: 20, text: 'b', agreed: true }],
  deletedRecords: [{ list: 'changeLogs', id: 'ch1-2' }] });
  ok(change.changeLogs.length === 1 && change.changeLogs[0].amount === 10, '변경 기록 둘째 삭제');
  // 접미사가 이미 있는 id와 겹치지 않는다
  const collide = base({ extraLines: [
    { id: 'e1', name: 'a', amount: 1, agreed: true },
    { id: 'e1', name: 'b', amount: 2, agreed: true },
    { id: 'e1-2', name: 'c', amount: 3, agreed: true }] });
  ok(new Set(collide.extraLines.map((x) => x.id)).size === 3, '접미사 id 충돌 없이 갈라짐');
}

// 4. 명시 id 동일 복사본은 같은 기록 — 함께 죽는다
{
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] }) === 0, '입금 복사본 표시 하나로 전부 제외');
  ok(purgeTombstoned({ id: 'c1', crewLog: [{ ...crew, id: 'cw1' }, { ...crew, id: 'cw1' }],
    deletedRecords: [{ list: 'crewLog', id: 'cw1' }] }).crewLog.length === 0, '인부 복사본 함께 삭제');
  ok(base({ extraLines: [{ id: 'e1', name: 'a', amount: 10, agreed: true },
    { id: 'e1', name: 'a', amount: 10, agreed: true }],
  deletedRecords: [{ list: 'extraLines', id: 'e1' }] }).extraLines.length === 0, '합의 줄 복사본 함께 삭제');
}

// 5. 정규화 모듈 없는 목록 — 내용 키 표시
{
  ok(purgeTombstoned({ id: 'c1', customChecklist: [{ label: '점검' }, { label: '점검' }],
    deletedRecords: [{ list: 'customChecklist', id: '점검' }] }).customChecklist.length === 1,
  '직접체크 동일 2건 중 1건 삭제');
  ok(purgeTombstoned({ id: 'c1', crew: [{ role: '철거공', people: 2 }, { role: '철거공', people: 2 }],
    deletedRecords: [{ list: 'crew', id: '철거공|2|' }] }).crew.length === 1, '인원계획 동일 2건 중 1건 삭제');
  const photo = { name: 'a.jpg', dataUrl: 'data:image/jpeg;base64,AAAA' };
  ok(purgeTombstoned({ id: 'c1', photos: [photo, photo],
    deletedRecords: [{ list: 'photos', id: recordKeyOf('photos', photo) }] }).photos.length === 1,
  '사진 동일 2건 중 1건 삭제');
  ok(purgeTombstoned({ id: 'c1', quoteVersions: [{ finalPrice: 500 }, { finalPrice: 500 }],
    deletedRecords: [{ list: 'quoteVersions', id: '||500' }] }).quoteVersions.length === 1,
  '보낸 판 동일 2건 중 1건 삭제');
  ok(purgeTombstoned({ id: 'c1', changeLogs: [{ date: '2026-12-01', amount: 10, text: '추가', agreed: true }],
    deletedRecords: [{ list: 'changeLogs', id: '2026-12-01|10|추가' }] }).changeLogs.length === 0,
  'id 없는 변경 기록 내용 키 삭제');
  ok(purgeTombstoned({ id: 'c1', extraLines: [{ name: '콘센트', amount: 10, agreed: true },
    { name: '콘센트', amount: 10, agreed: true }],
  deletedRecords: [{ list: 'extraLines', id: '콘센트|10' }] }).extraLines.length === 1,
  'id 없는 합의 줄 동일 2건 중 1건 삭제');
  const demo = purgeTombstoned({ id: 'c1', demolition: { items: [{ label: '타일' }, { label: '타일' }] },
    deletedRecords: [{ list: 'demolition.items', id: '타일' }] });
  ok(demo.demolition.items.length === 1, '철거 항목 동일 2건 중 1건 삭제');
  const design = purgeTombstoned({ id: 'c1', design: { details: [{ label: '조명' }, { label: '조명' }] },
    deletedRecords: [{ list: 'design.details', id: '조명' }] });
  ok(design.design.details.length === 1, '디자인 상세 동일 2건 중 1건 삭제');
  ok(purgeTombstoned({ id: 'c1', editJournal: [{ at: '2026-12-01', label: '수정' },
    { at: '2026-12-01', label: '수정' }],
  deletedRecords: [{ list: 'editJournal', id: '2026-12-01|수정' }] }).editJournal.length === 1,
  '변경일지 동일 2건 중 1건 삭제');
  // extraWorks 문자열은 집합 — 항목 삭제는 복사본 전부
  ok(purgeTombstoned({ id: 'c1', extraWorks: ['타일', '타일'],
    deletedRecords: [{ list: 'extraWorks', id: '타일' }] }).extraWorks.length === 0,
  'extraWorks 문자열 집합 삭제');
  ok(purgeTombstoned({ id: 'c1', extraWorks: [{ label: '타일', amount: 10 }, { label: '타일', amount: 10 }],
    deletedRecords: [{ list: 'extraWorks', id: '타일|10' }] }).extraWorks.length === 1,
  'extraWorks 객체 동일 2건 중 1건 삭제');
}

// 6. 입금 다중집합 — paidOf·migrate·잔여
{
  const noid = [{ date: '2026-12-01', amount: 100, memo: '계약금' },
    { date: '2026-12-01', amount: 100, memo: '계약금' }];
  ok(paidOf({ paymentsLog: noid, deletedRecords: [{ list: 'paymentsLog', id: 'pay-1' }] }) === 100,
    'id 없는 동일 입금 둘째 삭제 paidOf');
  ok(paidOf({ paymentsLog: noid, deletedRecords: [{ list: 'paymentsLog', id: 'pay-0', count: 2 }] }) === 0,
    '입금 count 표시가 접미사 복사본까지 삭제');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 50 }, { id: 'p1', amount: 30 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', count: 2 }] }) === 30,
  '같은 id 입금 3건 중 2건 삭제');
  ok(paidOf({ paymentsLog: [{ id: 'p1-2', amount: 50 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1' }] }) === 50, '생존 접미사 입금 안 죽음');
  ok(paidOf({ paymentsLog: noid,
    deletedRecords: [{ list: 'paymentsLog', id: 'pay-0', count: 1, keep: 1 }] }) === 100,
  '입금 keep 생존 예약 paidOf');
  ok(migratePayments({ paymentsLog: noid,
    deletedRecords: [{ list: 'paymentsLog', id: 'pay-1' }] }).length === 1, 'migrate 동일 입금 1건만 옮김');
  ok(paidOf({ paidAmount: 100, deletedRecords: [{ list: 'paymentsLog', id: 'legacy-paid', keep: 1 }] }) === 100,
    'legacy keep이면 누적값 유지');
  // 잔여 paidAmount로 지운 복사본이 되살아나지 않는다
  const residual = applyMerge(
    [{ id: 'c1', title: 'A', paidAmount: 200,
      deletedRecords: [{ list: 'paymentsLog', id: 'p2' }] }],
    [{ id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p2', amount: 100 }] }], {})[0];
  ok(paidOf(residual) === 100, '잔여로 지운 입금 복사본 부활 금지');
  const mergedNoid = applyMerge(
    [{ id: 'c1', title: 'A', paymentsLog: [{ ...noid[0], id: 'pay-0' }],
      deletedRecords: [{ list: 'paymentsLog', id: 'pay-1' }] }],
    [{ id: 'c1', title: 'B', paymentsLog: noid }], {})[0];
  ok(mergedNoid.paymentsLog.length === 1 && paidOf(mergedNoid) === 100, 'id 없는 동일 입금 병합 1건');
}

// 7. 멱등성·분석·돈 판정
{
  const cur = { id: 'c1', title: 'A', crewLog: normalizeCrewLog([crew]),
    deletedRecords: [{ list: 'crewLog', id: `${crewBase}-2` }] };
  const inc = { id: 'c1', title: 'B', crewLog: [crew, crew] };
  const merged = applyMerge([cur], [inc], {})[0];
  ok(applyMerge([merged], [inc], {})[0].crewLog.length === 1, '낡은 본과 재병합해도 1건');
  ok(applyMerge([merged], [merged], {})[0].crewLog.length === 1, '자기 병합 멱등');
  const sanitized = base({ crewLog: [crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase, count: 1 }] });
  ok(sanitized.crewLog.length === 1 && base(sanitized).crewLog.length === 1, '정화 반복 멱등');
  const an = analyzeMerge([cur], [inc]);
  ok(an.conflicts[0].reasons.some((r) => r.kind === 'recordDeleted' && /1건/.test(r.label)),
    '삭제 건수 분석 표시 1건');
  ok(caseMoneySummary({ id: 'c1', crewLog: [crew, crew],
    deletedRecords: [{ list: 'crewLog', id: crewBase }] }).recordCount === 1,
  '돈 판정 기록 건수 다중집합');
  ok(caseMoneySummary({ id: 'c1', paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 50 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1-2' }] }).paymentsMan === 100,
  '돈 판정 입금 다중집합');
}

// 8. 삭제 뒤 재기록 면제 — 복사본별
{
  const rows = [
    { ...crew, updatedAt: '2026-12-10' },
    { ...crew, updatedAt: '2026-12-20' },
  ];
  ok(purgeTombstoned({ id: 'c1', crewLog: rows,
    deletedRecords: [{ list: 'crewLog', id: crewBase, at: '2026-12-15', count: 2 }] }).crewLog.length === 1,
  '재기록 복사본은 count 표시에서도 생존');
  ok(paidOf({ paymentsLog: [
    { id: 'p1', amount: 100, updatedAt: '2026-12-10' },
    { id: 'p1', amount: 50, updatedAt: '2026-12-20' }],
  deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-15', count: 2 }] }) === 50,
  '입금 재기록 복사본 생존');
}

// 9. 백업·정화 보존
{
  const c = base({ deletedRecords: [{ list: 'crewLog', id: 'x', count: 3, keep: 1, at: '2026-12-19' }] });
  ok(c.deletedRecords[0].count === 3 && c.deletedRecords[0].keep === 1, '정화 count·keep 보존');
  const bk = buildBackup({ cases: [c], settings: {} }, {});
  ok(bk.cases[0].deletedRecords[0].count === 3 && bk.cases[0].deletedRecords[0].keep === 1,
    '백업 count·keep 보존');
  const dupSan = base({ deletedRecords: [{ list: 'crewLog', id: 'x' }, { list: 'crewLog', id: 'x' }] });
  ok(dupSan.deletedRecords.length === 1 && dupSan.deletedRecords[0].count === 2, '정화 중복 표시 합산');
  const mapSan = base({ deletedRecords: { crewLog: [{ id: 'x', count: 2, keep: 1 }] } });
  ok(mapSan.deletedRecords[0].count === 2 && mapSan.deletedRecords[0].keep === 1, '맵형 count·keep 보존');
  // 백업 왕복 뒤에도 삭제가 유지된다
  const roundTrip = JSON.parse(JSON.stringify(bk.cases[0]));
  ok(base(roundTrip).deletedRecords[0].count === 3, '백업 왕복 count 유지');
}

console.log(`round752-v463 ${n} checks ok`);
