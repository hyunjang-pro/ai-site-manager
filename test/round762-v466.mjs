// 전수 24차 회귀: 저장·병합 축 — 표기 변형·겹친 삭제 표시·상한 잔여.
// 같은 id/기록이 NFD·전각·제로폭 표기로 갈라져 현장이 둘로 병합되고
// 삭제 표시가 닿지 않았으며, 겹친 삭제 표시({base,count:2}+{base-2})는
// 적용 순서에 따라 생존 복사본까지 죽였다. epoch·한국어 날짜 시각은
// 읽히지 않아 삭제 뒤 재기록이 죽었고, 상한 없는 목록이 저장을 막았다.
import assert from 'node:assert';
import { buildBackup, redactSecretsInText, sanitizeDeletedCases, sanitizeImportedSettings, supplierFromBackup } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseFingerprint, purgeTombstoned } from '../src/lib/merge.js';
import { sanitizeStoredCase, dedupeCaseIds, prunePhotosForStorage, photoChars } from '../src/lib/storage.js';
import { normalizePaymentLog, paidOf, addPayment, updatePayment, ensureStagePayment } from '../src/lib/payments.js';
import { normalizeCrewLog } from '../src/lib/siteRecords.js';
import { normalizeContactLog } from '../src/lib/contactLog.js';
import { normalizeDiaryLog } from '../src/lib/diaryRecords.js';
import { normalizeWasteLog } from '../src/lib/wasteLog.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const base = (o = {}) => sanitizeStoredCase({
  id: 'c1', title: '현장', trade: 'demolition', sizeValue: 20, sizeUnit: '평', calibrationVersion: 3, ...o,
});
const crew = { date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 };
const cb = 'cw-2026-12-01-철거공-1-22';
const many = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));

// 1. 겹친 삭제 표시 — 순서와 무관하게 구간 합집합만 죽는다
{
  const t1 = [{ list: 'crewLog', id: cb, count: 2 }, { list: 'crewLog', id: `${cb}-2` }];
  const t2 = [...t1].reverse();
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew, crew], deletedRecords: t1 }).crewLog.length === 1,
    '겹친 표시 정방향 생존 1건');
  ok(purgeTombstoned({ id: 'c1', crewLog: [crew, crew, crew], deletedRecords: t2 }).crewLog.length === 1,
    '겹친 표시 역방향 생존 1건');
  const p1 = [{ list: 'paymentsLog', id: 'p1', count: 2 }, { list: 'paymentsLog', id: 'p1-2' }];
  const pays = [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 50 }, { id: 'p1', amount: 30 }];
  ok(paidOf({ paymentsLog: pays, deletedRecords: p1 }) === 30, '입금 겹친 표시 정방향');
  ok(paidOf({ paymentsLog: pays, deletedRecords: [...p1].reverse() }) === 30, '입금 겹친 표시 역방향');
  const explicit = [{ ...crew, id: cb }, { ...crew, id: `${cb}-2` }, { ...crew, id: `${cb}-3` }];
  ok(purgeTombstoned({ id: 'c1', crewLog: explicit, deletedRecords: [{ list: 'crewLog', id: cb, count: 2 }] })
    .crewLog.map((x) => x.id).join() === `${cb}-3`, '명시 접미사 행도 count 구간으로 삭제');
  ok(purgeTombstoned({ id: 'c1', crewLog: explicit, deletedRecords: [{ list: 'crewLog', id: `${cb}-2`, count: 2 }] })
    .crewLog.map((x) => x.id).join() === cb, '접미사 표시 count 구간 삭제');
  const killedLabel = (tombs) => analyzeMerge(
    [{ id: 'c1', title: 'A', deletedRecords: tombs }],
    [{ id: 'c1', title: 'B', crewLog: [crew, crew, crew] }]).conflicts[0].reasons
    .find((r) => r.kind === 'recordDeleted')?.label;
  ok(/2건/.test(killedLabel(t1)) && /2건/.test(killedLabel(t2)), '분석 삭제 건수 순서 무관');
  const cur = { id: 'c1', title: 'A', crewLog: [crew], deletedRecords: [{ list: 'crewLog', id: `${cb}-2` }] };
  const inc = { id: 'c1', title: 'B', crewLog: [crew, crew, crew], deletedRecords: [{ list: 'crewLog', id: cb, count: 2 }] };
  ok(applyMerge([cur], [inc], {})[0].crewLog.length === 1, '병합 겹친 표시 이 폰 선택');
  ok(applyMerge([cur], [inc], { c1: 'incoming' })[0].crewLog.length === 1, '병합 겹친 표시 다른 쪽 선택');
  ok(purgeTombstoned({ id: 'c1', crewLog: [{ ...crew, updatedAt: '2026-12-20' }, crew],
    deletedRecords: [{ list: 'crewLog', id: cb, at: '2026-12-15' }] }).crewLog.length === 2,
  '재기록 복사본 구간 밖 복사본까지 죽이지 않음');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }, { id: 'p1', amount: 50 }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-15' }] }) === 150,
  '입금 재기록 구간 판정 일치');
}

// 2. 유니코드 표기 변형 — 같은 id·기록으로 맞춘다
{
  const nfd = '철거공'.normalize('NFD');
  ok(normalizeCrewLog([{ date: '2026-12-01', role: nfd, count: 1, wageMan: 22 }])[0].id === cb,
    'NFD 역할 생성 id NFC 통일');
  ok(purgeTombstoned({ id: 'c1', crewLog: [{ date: '2026-12-01', role: nfd, count: 1, wageMan: 22 }],
    deletedRecords: [{ list: 'crewLog', id: cb }] }).crewLog.length === 0, 'NFD 기록 삭제 표시 도달');
  ok(applyMerge([{ id: '현장'.normalize('NFD'), title: 'A' }], [{ id: '현장', title: 'B' }], {}).length === 1,
    'NFD 현장 id 병합 하나로');
  ok(applyMerge([{ id: 'c1\u200b', title: 'A' }], [{ id: 'c1', title: 'B' }], {}).length === 1,
    '제로폭 현장 id 병합 하나로');
  ok(applyMerge([{ id: 'ｃ１', title: 'A' }], [{ id: 'c1', title: 'B' }], {}).length === 1,
    '전각 현장 id 병합 하나로');
  ok(base({ id: '현장'.normalize('NFD') }).id === '현장', '정화 현장 id NFC');
  ok(dedupeCaseIds([{ id: '현장'.normalize('NFD'), title: 'A' }, { id: '현장', title: 'A' }]).length === 1,
    '중복 id 정리 표기 변형');
  const contactIds = normalizeContactLog([
    { date: '2026-12-01', kind: '전화', memo: nfd },
    { date: '2026-12-01', kind: '전화', memo: '철거공' }]).map((x) => x.id);
  ok(contactIds[1] === `${contactIds[0]}-2`, 'NFD/NFC 동일 연락 기록 복사본으로 갈라짐');
  ok(applyMerge([{ id: 'c1', title: 'A', extraWorks: ['타일'.normalize('NFD')] }],
    [{ id: 'c1', title: 'B', extraWorks: ['타일'] }], {})[0].extraWorks.length === 1,
  'NFD 추가작업 병합 중복 금지');
  ok(purgeTombstoned({ id: 'c1', extraWorks: ['타일'.normalize('NFD')],
    deletedRecords: [{ list: 'extraWorks', id: '타일' }] }).extraWorks.length === 0,
  'NFD 추가작업 삭제 표시 도달');
  ok(base({ subScopes: ['타일'.normalize('NFD'), '타일'] }).subScopes.length === 1, '범위 목록 표기 변형 중복 제거');
  ok(normalizeDiaryLog([{ date: '2026-12-01', work: '철거'.normalize('NFD') }])[0].id === 'di-2026-12-01-철거',
    'NFD 일지 생성 id 통일');
  ok(normalizeWasteLog([{ date: '2026-12-01', vehicle: '집게차'.normalize('NFD'), trips: 1, costMan: 10 }])[0].vehicle === '집게차',
    'NFD 차량 종류 인식');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'paymentsLog\u200b', id: 'p1' }] }) === 0, '제로폭 목록명 삭제 표시');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'ｐａｙｍｅｎｔｓＬｏｇ', id: 'ｐ１' }] }) === 0, '전각 목록명·id 삭제 표시');
  ok(caseFingerprint({ id: 'c1', title: '현장'.normalize('NFD') })
    === caseFingerprint({ id: 'c1', title: '현장' }), 'NFD 제목 지문 동일');
}

// 3. 시각 표기 변형 — epoch·한국어 날짜·Date 객체
{
  const epoch19 = Date.parse('2026-12-19T00:00:00+09:00');
  ok(base({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: epoch19 }] }).paymentsLog.length === 1,
  'epoch 삭제 시각 뒤 재기록 생존');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: Date.parse('2026-12-20T00:00:00+09:00') }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19' }] }) === 100,
  'epoch 수정 시각 재기록 생존');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026년 12월 19일' }] }) === 100,
  '한국어 날짜 삭제 시각');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026년 12월 19일 오후 3시' }] }) === 100,
  '한국어 datetime 삭제 시각');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: Math.floor(epoch19 / 1000) }] }) === 100,
  'epoch 초 삭제 시각');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: '2026-12-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: String(epoch19) }] }) === 100,
  'epoch 문자열 삭제 시각');
  ok(paidOf({ paymentsLog: [{ id: 'p1', amount: 100, updatedAt: new Date('2026-12-20T00:00:00+09:00') }],
    deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19' }] }) === 100,
  'Date 객체 수정 시각');
  ok(base({ deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19T25:00:00+09:00' }] })
    .deletedRecords[0].at === '', '없는 시각 삭제 표시는 날짜 없음으로 엄격 적용');
  ok(sanitizeDeletedCases([{ id: 'a', at: epoch19 }])[0].at.startsWith('2026-12-18T15:00'),
    '삭제 현장 epoch 시각 보존');
  ok(sanitizeDeletedCases([{ id: 'a', at: '2026년 12월 19일' }])[0].at === '2026-12-19',
    '삭제 현장 한국어 날짜 보존');
  ok(sanitizeDeletedCases([{ id: '현장'.normalize('NFD'), at: '2026-12-19' }])[0].id === '현장',
    '삭제 현장 id 표기 통일');
}

// 4. 입금 복사본·단계 기록 잔여
{
  const dup = normalizePaymentLog([
    { id: 'p1', amount: 100, date: '2026-12-01', memo: '계약금', updatedAt: '2026-12-10' },
    { id: 'p1', amount: 100, date: '2026-12-01', memo: '계약금', updatedAt: '2026-12-20' }]);
  ok(dup.length === 1 && dup[0].updatedAt === '2026-12-19T15:00:00.000Z', '입금 복사본 최신 수정 시각 합침');
  ok(paidOf({ paymentsLog: [
    { id: 'p1', amount: 100, updatedAt: '2026-12-10' },
    { id: 'p1', amount: 100, updatedAt: '2026-12-20' }],
  deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-15' }] }) === 100,
  '복사본 재기록이 삭제 표시에서 생존');
  ok(normalizePaymentLog([
    { id: 'p1', amount: 100, memo: '입금', kind: 'deposit' },
    { id: 'p1', amount: 100, memo: '입금', kind: 'balance' }]).length === 2,
  '단계만 다른 같은 id 입금 둘 다 유지');
  const stage = ensureStagePayment([{ id: 'pay-stage-deposit-2', kind: 'deposit', amount: 50 }],
    { kind: 'deposit', amount: 100, cumulative: 100 });
  ok(new Set(stage.map((x) => x.id)).size === stage.length, '단계 입금 보충 id 충돌 금지');
  const added = addPayment([], { amount: 100, memo: { x: 1 }, kind: 'hacked', date: '2026년 12월 20일' });
  ok(added[0].memo === '입금' && added[0].kind === 'etc' && added[0].date === '2026-12-20',
    '입금 추가 깨진 메모·종류·한국어 날짜 정리');
  const updated = updatePayment([{ id: 'p1', amount: 100 }], 'ｐ１',
    { kind: 'hacked', date: '2026.12.20', updatedAt: '2026-12-20' });
  ok(updated[0].kind === 'etc' && updated[0].date === '2026-12-20', '입금 수정 전각 id·깨진 종류 정리');
}

// 5. 백업 비밀값 표기·타입 잔여
{
  ok(!redactSecretsInText('계좌번호는 110 123 456789 입니다').includes('456789'), '공백 그룹 계좌번호 가림');
  ok(!redactSecretsInText('카드 1234 5678 9012 3456').includes('9012'), '공백 카드번호 가림');
  ok(!redactSecretsInText('사업자번호 123 45 67890').includes('67890'), '공백 사업자번호 가림');
  ok(!redactSecretsInText('계좌번호 １１０-１２３-４５６７８９').includes('４５６７８９'), '전각 계좌번호 가림');
  const bk = buildBackup(JSON.parse('{"cases":[],"__proto__":{"polluted":1}}'), {});
  ok(bk.polluted === undefined && !JSON.stringify(bk).includes('__proto__'), '백업 __proto__ 키 차단');
  ok(JSON.stringify(buildBackup({ cases: [{ id: 'c1', x: 10n }] }, {})).includes('"10"'),
    '백업 BigInt JSON 가능');
  const supplier = supplierFromBackup(
    { supplierPublic: { name: { x: 1 }, owner: 123, phone: ['010'], address: true } }, { name: 'cur' });
  ok(supplier.name === 'cur' && supplier.owner === '123' && supplier.phone === '' && supplier.address === '',
    '공급자 공개 정보 타입 정리');
  const settings = sanitizeImportedSettings({ useAi: 'true', agencyFeeRate: '5%' }, {});
  ok(settings.useAi === true && settings.agencyFeeRate === 5, '가져온 설정 문자열 불리언·퍼센트 정리');
}

// 6. 위험 키·지문 잔여
{
  const sc = base(JSON.parse('{"surveyAmounts":{"__proto__":100}}'));
  ok(Object.keys(sc.surveyAmounts).length === 0 && {}.polluted === undefined, '정화 __proto__ 금액 차단');
  ok(Object.keys(applyMerge([{ id: 'c1', title: 'A', safetyChecks: ['__proto__'] }],
    [{ id: 'c1', title: 'B' }], {})[0].safetyChecks).length === 0, '병합 __proto__ 체크 차단');
  ok(caseFingerprint({ id: 'c1', x: 10n }).includes('bigint'), '지문 BigInt throw 금지');
  ok(caseFingerprint({ id: 'c1', x: NaN }) !== caseFingerprint({ id: 'c1', x: null }), '지문 NaN과 null 구분');
}

// 7. 상한 없던 목록 — 최신 유지 + 절단 표시
{
  const pay = base({ paymentsLog: many(1500, (i) => ({ id: `p${i}`, amount: 1, date: '2026-12-01' })) });
  ok(pay.paymentsLog.length === 1000 && pay.needsCheck === true
    && pay.truncatedRecords.some((x) => x.list === 'paymentsLog' && x.dropped === 500),
  '입금 상한 1000·절단 표시');
  for (const [list, make, cap] of [
    ['changeLogs', (i) => ({ id: `ch${i}`, amount: 1, agreed: true }), 300],
    ['customChecklist', (i) => ({ id: `k${i}`, label: `x${i}` }), 300],
    ['editJournal', (i) => ({ at: '2026-12-01', label: `x${i}` }), 100],
    ['extraWorks', (i) => `w${i}`, 300],
    ['crew', (i) => ({ id: `cr${i}`, role: `r${i}`, people: 1 }), 300],
    ['photos', (i) => ({ id: `ph${i}`, name: `a${i}`, dataUrl: 'data:x' }), 300],
  ]) {
    const c = base({ [list]: many(500, make) });
    ok(c[list].length === cap && c.truncatedRecords.some((x) => x.list === list),
      `${list} 상한 ${cap}·절단 표시`);
  }
  const el = base({ extraLines: many(250, (i) => ({ id: `e${i}`, name: `n${i}`, amount: 1, agreed: true })) });
  ok(el.extraLines[0].id === 'e50' && el.extraLines.at(-1).id === 'e249', '합의줄 상한에서 최신 유지');
  const demo = base({ demolition: { items: many(500, (i) => ({ id: `d${i}`, label: `x${i}` })) } });
  ok(demo.demolition.items.length === 300
    && demo.truncatedRecords.some((x) => x.list === 'demolition.items'), '철거 항목 상한·절단 표시');
  const design = base({ design: { details: many(500, (i) => ({ id: `d${i}`, label: `x${i}` })) } });
  ok(design.design.details.length === 300
    && design.truncatedRecords.some((x) => x.list === 'design.details'), '디자인 상세 상한·절단 표시');
}

// 8. 긴 id·이모지 절단·날짜 칸
{
  const longId = 'x'.repeat(150);
  ok(base({ crewLog: [{ id: longId, date: '2026-12-01', role: 'x', count: 1, wageMan: 22 }],
    deletedRecords: [{ list: 'crewLog', id: longId }] }).crewLog.length === 0,
  '긴 기록 id 삭제 표시 도달');
  const memoA = `${'a'.repeat(150)}FIRST`;
  const memoB = `${'a'.repeat(150)}SECOND`;
  const genIds = normalizeContactLog([
    { date: '2026-12-01', kind: '전화', memo: memoA },
    { date: '2026-12-01', kind: '전화', memo: memoB }]).map((x) => x.id);
  ok(genIds[0].endsWith('FIRST') && genIds[1].endsWith('SECOND'), '긴 메모 생성 id 충돌 금지');
  ok(!base({ title: `${'a'.repeat(119)}😀b` }).title.includes('\uFFFD')
    && [...base({ title: `${'a'.repeat(119)}😀b` }).title].length === 120, '제목 이모지 절단 방지');
  ok(normalizePaymentLog([{ id: 'p1', amount: 100, date: new Date('2026-12-01T00:00:00+09:00') }])[0].date === '2026-12-01',
    '입금일 Date 객체 KST 날짜');
  ok(normalizePaymentLog([{ id: 'p1', amount: 100, date: '2026-11-30T16:00:00Z' }])[0].date === '2026-12-01',
    '입금일 시간대 datetime KST 날짜');
  ok(normalizeCrewLog([{ date: '2026년 12월 1일', role: '철거공', count: 1, wageMan: 22 }])[0].date === '2026-12-01',
    '인부 기록 한국어 날짜');
  ok(base({ createdAt: new Date('2026-12-01T00:00:00+09:00') }).createdAt === '2026-12-01',
    '현장 만든 날 Date 객체 KST 날짜');
  ok(base({ startDate: '2026년 12월 5일' }).startDate === '2026-12-05', '공사 시작일 한국어 날짜');
}

// 9. 사진 정리 잔여
{
  const st = { cases: [
    { id: 'c1', photos: [{ dataUrl: 'x'.repeat(100) }] },
    { id: 'c1', photos: [{ dataUrl: 'y'.repeat(100) }] }] };
  const pruned = prunePhotosForStorage(st, 150).state.cases.map((c) => c.photos[0].dataUrl.length);
  ok(pruned.filter((len) => len === 0).length === 1, '같은 id 현장 사진 과잉 비움 금지');
  // 라운드792: 객체맵 사진 본문도 용량에 센다 (무시하면 절단이 안 걸린다).
  ok(photoChars({ cases: [{ photos: { a: { dataUrl: 'xx' } } }] }) === 2, '객체맵 사진 용량 계산');
}

console.log(`round762-v466 ${n} checks ok`);
