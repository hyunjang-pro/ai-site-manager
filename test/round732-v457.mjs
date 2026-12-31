// 전수 21차 회귀: 저장·병합 축 — 중복 id·기록 삭제 부활·합집합 상한·
// id 없는 동일 기록·금액 정정·객체맵 잔여·규모 단위·삭제기록 상한·
// 빈 장부 백업·노트 속 비밀값·깊은 중첩·불리언/배열 금액.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, sanitizeDeletedCases, sanitizeImportedSettings } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseFingerprint, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase, dedupeCaseIds, saveStateDetailed, loadState } from '../src/lib/storage.js';
import { paidOf, normalizePaymentLog, parseManwonInput } from '../src/lib/payments.js';
import { normalizeCrewLog, normalizeMaterialReturns } from '../src/lib/siteRecords.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const base = (o = {}) => sanitizeStoredCase({
  id: 'c1', title: '현장', trade: 'demolition', sizeValue: 20, sizeUnit: '평', calibrationVersion: 3, ...o,
});

// 1. 중복 id 현장 — 동일 복사본 불러오기 이중합산 금지, 다른 내용은 병합 소실 금지
{
  const c = base({ paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금' }] });
  const imp = dedupeCaseIds([c, JSON.parse(JSON.stringify(c))]);
  ok(imp.length === 1 && paidOf(imp[0]) === 100, '동일 복사본 1건·입금 100');
  const a = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
  const b = { id: 'c1', title: 'B', paymentsLog: [{ id: 'p2', amount: 50 }], extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }] };
  const sameSide = applyMerge([a, b], [], {});
  ok(sameSide.length === 1 && paidOf(sameSide[0]) === 150 && sameSide[0].extraLines.length === 1,
    '같은 쪽 중복 id 기록 합집합');
  ok(paidOf(applyMerge([], [a, b], {})[0]) === 150, '오는 쪽 중복 id 기록 합집합');
  const diff = dedupeCaseIds([base({ title: '하나' }), base({ title: '둘' })]);
  ok(diff.length === 2 && diff[1].id !== 'c1', '다른 내용 중복 id는 둘 다 유지');
  const diffAgain = dedupeCaseIds([base({ title: '하나' }), base({ title: '둘' })]);
  ok(diff[1].id === diffAgain[1].id, '중복 id 새 이름은 결정적(재불러오기 증식 방지)');
}

// 2. 기록 삭제 부활 — 삭제 표시(tombstone)는 되살리지 않고, 없으면 충돌로 표시
{
  const inc = base({ notes: 'b', paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금' }],
    crewLog: [{ id: 'cw1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 22 }] });
  const cur = base({ notes: 'a' });
  const an = analyzeMerge([cur], [inc]);
  ok(an.conflicts[0].reasons.some((r) => r.kind === 'record' && /되살아날 수/.test(r.label)),
    '삭제 가능 기록은 충돌 표시');
  const tomb = base({ notes: 'a', deletedRecords: [{ list: 'paymentsLog', id: 'p1' }, { list: 'crewLog', id: 'cw1' }] });
  const merged = applyMerge([tomb], [inc], {})[0];
  ok(paidOf(merged) === 0 && merged.crewLog.length === 0, '삭제 표시 기록 부활 금지');
  ok(merged.deletedRecords.length === 2, '삭제 표시 전파');
  ok(analyzeMerge([tomb], [inc]).conflicts[0].reasons.some((r) => r.kind === 'recordDeleted'),
    '삭제 표시 충돌 사유');
  // 삭제 뒤 다시 적은 기록(수정 시각이 더 늦음)은 살린다
  const reAdded = base({ notes: 'b', paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금', updatedAt: '2026-12-20' }] });
  const tombAt = base({ notes: 'a', deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19' }] });
  ok(paidOf(applyMerge([tombAt], [reAdded], {})[0]) === 100, '삭제 뒤 재기록은 유지');
}

// 3. 병합 합집합 상한 절단 — extraLines 60건이 정화에서 50으로 잘리지 않는다
{
  const lines = (from, count) => Array.from({ length: count }, (_, i) => ({ id: `e${from + i}`, name: `작업${from + i}`, amount: 1, agreed: true }));
  const merged = applyMerge([base({ extraLines: lines(0, 30), notes: 'a' })],
    [base({ extraLines: lines(30, 30), notes: 'b' })], {})[0];
  ok(merged.extraLines.length === 60 && sanitizeStoredCase(merged).extraLines.length === 60,
    'extraLines 합집합 60 유지');
  ok(base({ quoteVersions: Array.from({ length: 60 }, (_, i) => ({ id: `v${i}`, finalPrice: 100 + i })) })
    .quoteVersions.length === 60, 'quoteVersions 60 유지');
  const over = base({ extraLines: lines(0, 210) });
  ok(over.extraLines.length === 200 && over.needsCheck === true
    && over.truncatedRecords.some((x) => x.list === 'extraLines' && x.dropped === 10),
  '상한 초과는 확인 표시+잘린 건수');
}

// 4. id 없는 동일 기록 붕괴 금지 (crewLog 2건)
{
  const row = { date: '2026-12-01', role: '철거공', count: 2, wageMan: 22 };
  ok(normalizeCrewLog([row, row]).length === 2, 'crewLog 동일 2건 유지');
  ok(base({ crewLog: [row, row] }).crewLog.length === 2, '정화 후에도 crewLog 2건');
  ok(normalizeMaterialReturns([
    { date: '2026-12-01', item: '타일', amountMan: 10 }, { date: '2026-12-01', item: '타일', amountMan: 10 },
  ]).length === 2, 'materialReturns 동일 2건 유지');
  const raw = applyMerge([{ id: 'c1', title: 'A', crewLog: [row, row] }],
    [{ id: 'c1', title: 'B', crewLog: [row] }], {})[0];
  ok(raw.crewLog.length === 2, '병합에서도 동일 기록 건수 유지');
  const both = applyMerge([{ id: 'c1', title: 'A', crewLog: [row, row] }],
    [{ id: 'c1', title: 'B', crewLog: [row, row] }], {})[0];
  ok(both.crewLog.length === 2, '양쪽 2건이면 2건(4건 금지)');
}

// 5. 같은 id 금액 정정 소실 금지 — 표시 + 최신 수정 우선
{
  const cur = base({ paymentsLog: [{ id: 'p1', date: '2026-12-01', amount: 100, memo: '계약금' }], notes: 'a' });
  const inc = base({ paymentsLog: [{ id: 'p1', date: '2026-12-01', amount: 90, memo: '계약금 정정' }], notes: 'b' });
  ok(analyzeMerge([cur], [inc]).conflicts[0].reasons.some((r) => r.kind === 'correction'),
    '금액 정정 충돌 표시');
  ok(paidOf(applyMerge([cur], [inc], { c1: 'incoming' })[0]) === 90, '고른 쪽 정정 금액');
  const newer = base({ paymentsLog: [{ id: 'p1', date: '2026-12-01', amount: 90, memo: '정정', updatedAt: '2026-12-20' }], notes: 'b' });
  const older = base({ paymentsLog: [{ id: 'p1', date: '2026-12-01', amount: 100, memo: '계약금', updatedAt: '2026-12-10' }], notes: 'a' });
  ok(paidOf(applyMerge([older], [newer], {})[0]) === 100, '기본 선택 금액 유지 (전수25차: 선택 존중, 최신 정정이 덮지 않음)');
  const sameIdDiff = base({ extraLines: [
    { id: 'e1', name: '콘센트', amount: 10, agreed: true },
    { id: 'e1', name: '조명', amount: 20, agreed: true },
  ] });
  ok(sameIdDiff.extraLines.length === 2 && sameIdDiff.extraLines[0].id !== sameIdDiff.extraLines[1].id,
    '같은 id 다른 줄은 id를 갈라 둘 다 유지');
  ok(applyMerge([sameIdDiff], [base({ notes: 'b', extraLines: [{ id: 'e1', name: '콘센트', amount: 10, agreed: true }] })], {})[0]
    .extraLines.length === 2, '병합에서도 같은 id 다른 줄 유지');
}

// 6. 객체맵 잔여 — subScopes·excludedScopes·demolition.items·quoteVersions lines·
//    safetyChecks 배열형·gates 배열형
{
  const s = base({
    subScopes: { wallpaper: true, kitchen: true, floor: false },
    excludedScopes: { bathroom: true },
    demolition: { items: { tile: { label: '타일', qty: 5 }, wall: { label: '벽체' } } },
    quoteVersions: [{ id: 'v1', finalPrice: 500, lines: { l1: { name: '철거', amount: 300 }, l2: { name: '폐기물', amount: 200 } } }],
    safetyChecks: [{ id: 'ppe', done: true, date: '2026-12-01' }, 'powerOff', { gasOff: true }],
    finishChecks: [{ id: 'cleaning', done: true }],
    gates: ['deposit', 'strip'],
  });
  ok(JSON.stringify(s.subScopes) === JSON.stringify(['wallpaper', 'kitchen']), 'subScopes 객체맵');
  ok(JSON.stringify(s.excludedScopes) === JSON.stringify(['bathroom']), 'excludedScopes 객체맵');
  ok(s.demolition.items.length === 2 && s.demolition.items[0].id === 'tile', 'demolition.items 객체맵');
  ok(s.quoteVersions[0].lines.length === 2 && s.quoteVersions[0].lines[0].amount === 300, 'quoteVersions lines 객체맵');
  ok(s.safetyChecks.ppe?.done && s.safetyChecks.powerOff?.done && s.safetyChecks.gasOff?.done, 'safetyChecks 배열형');
  ok(s.finishChecks.cleaning?.done, 'finishChecks 배열형');
  ok(s.gates.deposit === true && s.gates.strip === true, 'gates 배열형');
  const g2 = base({ gates: [{ id: 'deposit', done: true }, { lift: ['notice'] }, { waterproof: { checks: ['level'] } }] });
  ok(g2.gates.deposit === true && g2.gates.lift.notice === true && g2.gates.waterproof.checks.level === true,
    'gates 객체 배열형·중첩 배열형');
  const raw = applyMerge(
    [{ id: 'c1', title: 'A', safetyChecks: [{ id: 'ppe', done: true }], gates: ['deposit'], subScopes: { wallpaper: true } }],
    [{ id: 'c1', title: 'B', safetyChecks: { powerOff: { done: true } }, gates: { strip: true } }], {})[0];
  ok(raw.safetyChecks.ppe?.done && raw.safetyChecks.powerOff?.done, '병합 safetyChecks 배열형');
  ok(raw.gates.deposit === true && raw.gates.strip === true && !('0' in raw.gates), '병합 gates 배열형');
  ok(JSON.stringify(raw.subScopes) === JSON.stringify(['wallpaper']), '병합 subScopes 객체맵');
  ok(caseMoneySummary({ id: 'x', extraLines: { e1: { amount: 10, agreed: true } } }).agreedMan === 10,
    '객체맵 합의금 돈 판정');
}

// 7. 규모 단위 변형
{
  const size = (v, u) => sanitizeStoredCase({ id: 'x', trade: 'demolition', sizeValue: v, ...(u ? { sizeUnit: u } : {}) });
  ok(size('24평형').sizeValue === '24' && size('24평형').sizeUnit === '평', '24평형');
  ok(size('79m²').sizeValue === '79' && size('79m²').sizeUnit === '㎡', '79m²');
  ok(size('79/m²').sizeValue === '79' && size('79/m²').sizeUnit === '㎡', '79/m²');
  ok(size('24,5평').sizeValue === '24.5', '24,5평 쉼표 소수점(245 금지)');
  ok(size('1,024평').sizeValue === '1024', '1,024평 천 단위 쉼표');
  ok(size('79 m^2').sizeUnit === '㎡' && size('24평수').sizeUnit === '평', 'm^2·평수');
  ok(size(24, 'm²').sizeUnit === '㎡' && size(24, '/m²').sizeUnit === '㎡'
    && size(24, 'm^2').sizeUnit === '㎡' && size(24, '평수').sizeUnit === '평'
    && size(24, 'PY').sizeUnit === '평' && size(24, 'sq.m').sizeUnit === '㎡', 'sizeUnit 변형');
  ok(size(true).sizeValue === '' && size([24]).sizeValue === '', '불리언·배열 규모 금지');
}

// 8. 삭제기록 200 상한
{
  const many = Array.from({ length: 250 }, (_, i) => ({ id: `d${i}`, at: '2026-12-01' }));
  ok(sanitizeDeletedCases(many).length === 250, '삭제기록 250 유지');
  const over = Array.from({ length: 2100 }, (_, i) => ({ id: `d${i}`, at: i < 200 ? '2026-01-01' : '2026-12-01' }));
  const capped = sanitizeDeletedCases(over);
  ok(capped.length === 2000 && !capped.some((x) => x.id === 'd0') && capped.some((x) => x.id === 'd2099'),
    '상한 초과 시 오래된 것부터 절단');
  const reDeleted = sanitizeDeletedCases([{ id: 'a', at: '2026-01-01' }, { id: 'b', at: '2026-06-01' }, { id: 'a', at: '2026-12-01' }]);
  ok(reDeleted.length === 2 && reDeleted.find((x) => x.id === 'a').at === '2026-12-01', '재삭제 최신 날짜');
}

// 9. 빈 장부 백업 덮음 금지
{
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const full = { cases: [base({})], settings: {}, deletedCases: [] };
  const empty = { cases: [], settings: {}, deletedCases: [{ id: 'c1', at: '2026-12-19' }] };
  saveStateDetailed(full);
  saveStateDetailed({ ...full, cases: [base({ title: '수정' })] });
  const backupKey = Object.keys(store).find((k) => k.endsWith('.backup'));
  ok(JSON.parse(store[backupKey]).cases.length === 1, '백업 사본 존재');
  saveStateDetailed(empty);
  saveStateDetailed(empty);
  ok(JSON.parse(store[backupKey]).cases.length === 1, '빈 장부가 백업을 덮지 않음');
  ok(loadState().cases.length === 0, '빈 장부 자체는 그대로 읽힘(되살리기 금지)');
}

// 10. 노트 속 비밀값 패턴
{
  const state = { cases: [{ id: 'c1',
    notes: '입금 계좌 110-123-456789 로. 비밀번호 1234, 사업자번호 123-45-67890, 주민번호 123456-1234567, api key ' + ('AI' + 'za' + 'Sy' + 'A'.repeat(33)) + ', 카드번호 1234-5678-9012-3456',
    memo: '손님 전화 010-1234-5678, 계약금 100만원, 현관 비밀번호는 안 적음' }], settings: {} };
  const bk = buildBackup(state, {});
  ok(!bk.cases[0].notes.includes('AI' + 'za') && !/110-123|123-45-67890|123456-1234567|1234-5678-9012-3456/.test(bk.cases[0].notes),
    '노트 속 비밀값 제거');
  ok(!/비밀번호 1234/.test(bk.cases[0].notes), '노트 속 비밀번호 제거');
  ok(bk.cases[0].memo.includes('010-1234-5678') && bk.cases[0].memo.includes('비밀번호는 안 적음'),
    '전화·서술은 유지(오탐 방지)');
  ok(backupHasSecrets(state) === true && backupHasSecrets(bk) === false, '검사·제거 동기화');
}

// 11. 깊은 중첩 RangeError 금지
{
  let deep = { id: 'c1' };
  let cur = deep;
  for (let i = 0; i < 10000; i += 1) { cur.next = {}; cur = cur.next; }
  ok(!!buildBackup({ cases: [deep] }, {}), '깊은 중첩 백업');
  ok(backupHasSecrets(deep) === false, '깊은 중첩 검사');
  ok(typeof caseFingerprint(deep) === 'string', '깊은 중첩 지문');
  ok(!!base({ extraLines: [{ id: 'e1', amount: 1, agreed: true, deep }] }), '깊은 중첩 정화');
  const cyc = { id: 'c1' };
  cyc.self = cyc;
  ok(!!buildBackup({ cases: [cyc] }, {}) && backupHasSecrets(cyc) === false, '순환 참조 백업·검사');
}

// 12. 불리언·배열 금액
{
  ok(normalizePaymentLog([{ id: 'a', amount: true }, { id: 'b', amount: [100] }]).length === 0,
    '불리언·배열 입금 금지');
  ok(paidOf({ paidAmount: true }) === 0 && paidOf({ paidAmount: [100] }) === 0, '불리언·배열 누적값 금지');
  ok(parseManwonInput([100]).ok === false && parseManwonInput(true).ok === false, '배열·불리언 금액 입력 금지');
  const s = base({ calledPrice: [500], marginRate: [30],
    extraLines: [{ id: 'e1', amount: [10], agreed: true, qty: [2] }],
    crewLog: [{ id: 'cw1', date: '2026-12-01', role: 'x', count: [2], wageMan: true }],
    actuals: { contractMan: [500] } });
  ok(s.calledPrice === '' && s.extraLines[0].amount === 0 && s.extraLines[0].qty === 0, '배열 금액·수량 금지');
  ok(s.crewLog[0].wageMan === 0 && s.crewLog[0].count === 1, '불리언 일당·배열 인원 금지');
  ok(s.actuals.contractMan === '', '배열 실측 금액 금지');
  ok(sanitizeImportedSettings({ agencyFeeRate: true }, { agencyFeeRate: 7 }).agencyFeeRate === 7,
    '불리언 소개비 금지');
}

console.log(`round732-v457 ${n} checks ok`);
