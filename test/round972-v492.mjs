// 전수 45차 저장·병합 축 회귀: 비밀 키 표지(kerberos·puk2·imsi/eid/
// meid/esn/idfa/gaid·advertisingId/androidId·잠금패턴·화면잠금·
// 지문/얼굴/생체 인식값), 메모 표지(잠금패턴·kerberos ticket·puk2·
// 카드키·지문인식), 기록 칸 변형(*Received·입금합계 금액 칸·
// {amountWon}/{만원금액} 금액 객체·*시각 날짜 칸·*Text/비고내용·
// 내용값 메모 칸), 추가작업 별칭(addOns), 현장 id 칸(docKey·
// objectId·_uuid·caseUuid·siteId·projectId·recordId·현장ref),
// 삭제 표시(wiped/binned·삭제여부/취소여부·deletedFlag/removeFlag·
// status wiped), 현장 삭제 칸(wipedCaseId·제거/없앤/취소된/폐기된
// 현장), 삭제 기록 래퍼({entries}/{value}/{삭제목록}), 백업/저장본
// 래퍼({value:{...}}·{현장정보:{...}} 현장·{snapshot:{cases}}
// 저장본·삭제목록 키), 업체 business 래퍼·칸 별칭(상호명·대표자명·
// 연락처번호·사업장주소·ownerName·contactPhone·businessAddress),
// deletedRecords JSON 문자열, 정상 보존(kerberosRealm·wifiChannel·
// 잠금패턴이름·화면잠금여부·잠금패턴 안내·다른 입금) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';
const base = { id: 'p1', amount: 100, date: OLD, memo: '계약금' };
const nb = { amount: 100, date: OLD, memo: '계약금' };

// 1. 비밀 키 — kerberos·기기 식별자·잠금패턴·생체 인식값
{
  const secretKeys = ['kerberosTicket', 'kerberosValue', 'kerberos', 'puk2',
    'imsiNumber', 'imsiValue', 'eidValue', 'meidValue', 'esnValue',
    'idfaValue', 'gaidValue', 'advertisingId', 'androidIdValue',
    '잠금패턴', '화면잠금', '화면패턴', '지문인식값', '얼굴인식값', '생체인식값'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'ZZVALUE12345' });
    ok(!JSON.stringify(bk).includes('ZZVALUE12345'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'ZZVALUE12345' }) === true, `비밀 키 검사 ${k}`);
  }
  for (const k of ['kerberosRealm', 'wifiChannel', 'simCarrier', 'deviceModel',
    '잠금패턴이름', '화면잠금여부', 'advertisingName', 'androidVersion']) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — 잠금패턴·kerberos·puk2·카드키·지문인식
{
  const secretTexts = ['잠금패턴 12369', 'kerberos ticket ZZVALUE12345',
    'puk2 12345678', '카드키 ZZVALUE12345', '지문인식 ZZVALUE12345',
    '화면잠금 1234', '얼굴인식 ZZVALUE12345'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('ZZVALUE')
      && !/\b1234\b|\b12369\b|\b12345678\b/.test(r), `메모 비밀 가림: ${t} -> ${r}`);
  }
  for (const t of ['잠금패턴 안내', '출입카드 발급 안내', '와이파이 안내', '엘리베이터 점검']) {
    ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
  }
}

// 3. 기록 칸 변형 — *Received·합계 금액, 금액 객체, *시각, *Text 메모
{
  for (const f of ['cashReceived', 'sumReceived', 'totalReceived', '입금합계', '수금합계']) {
    const v = { id: 'p1', [f]: 100, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 칸 변형 정화 ${f}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `금액 칸 변형 병합 ${f}`);
  }
  for (const amt of [{ amountWon: 100 }, { 만원금액: 100 }, { amountManwon: 100 }]) {
    const v = { id: 'p1', amount: amt, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 객체 정화 ${JSON.stringify(amt)}`);
  }
  for (const f of ['입금시각', '거래시각', '정산시각']) {
    const v = { id: 'p1', amount: 100, [f]: OLD, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `날짜 칸 변형 이중합산 방지 ${f}`);
  }
  for (const f of ['noteText', 'memoText', 'commentText', 'descriptionText',
    'detailText', '비고내용', '적요내용', '설명내용', '내용값', '메모값', '비고값']) {
    const v = { id: 'p1', amount: 100, date: OLD, [f]: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `메모 칸 변형 이중합산 방지 ${f}`);
  }
  const distinct = M({ id: 'c1', title: 'A', paymentsLog: [nb] },
    { id: 'c1', title: 'A', paymentsLog: [{ id: 'p9', amount: 100, 입금시각: NEW, noteText: '잔금' }] });
  ok(paidOf(distinct) === 200, '다른 입금 보존 (입금시각/noteText 칸)');
}

// 4. 추가작업 별칭 addOns
for (const f of ['addOns', 'addons']) {
  const inc = { id: 'c1', title: 'A', [f]: [{ id: 'e1', label: '추가', amount: 50 }] };
  ok((M({ id: 'c1', title: 'A', extraLines: [] }, inc).extraLines || []).length === 1,
    `추가작업 목록 별칭 병합 ${f}`);
  ok((sanitizeStoredCase(inc).extraLines || []).length === 1,
    `추가작업 목록 별칭 정화 ${f}`);
}

// 5. 현장 id 칸 변형
for (const f of ['docKey', '케이스키', 'objectId', '_uuid', 'caseUuid',
  'siteId', 'siteRef', 'projectId', '현장ref', '케이스ref', 'docRef',
  'recordId', 'entryId']) {
  const out = applyMerge([{ id: 'c1', title: 'A', paymentsLog: [base] }],
    [{ [f]: 'c1', title: 'A', paymentsLog: [base] }]);
  ok(out.length === 1 && paidOf(out[0]) === 100, `현장 id 칸 변형 ${f}`);
  ok(sanitizeStoredCase({ [f]: 'c1', title: 'A', paymentsLog: [base] }).id === 'c1',
    `현장 id 칸 변형 정화 ${f}`);
}

// 6. 삭제 표시 변형 — wiped/binned·여부·Flag
{
  for (const flag of [{ wiped: true }, { binned: true }, { isWiped: true },
    { 삭제여부: 'Y' }, { 취소여부: true }, { 무효여부: true }, { 폐기여부: true },
    { deletedFlag: true }, { removeFlag: true },
    { status: 'wiped' }, { status: 'binned' }, { wipedAt: NEW }, { binnedAt: NEW }]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ ...base, ...flag }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 행 병합 부활 방지 ${JSON.stringify(flag)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0,
      `삭제 표시 행 정화 ${JSON.stringify(flag)}`);
  }
  // deletedRecords JSON 문자열
  const c = { id: 'c1', title: 'A', paymentsLog: [base],
    deletedRecords: JSON.stringify([{ list: 'paymentsLog', id: 'p1', at: NEW }]) };
  ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
    'deletedRecords JSON 문자열 병합');
  ok(paidOf(sanitizeStoredCase(c)) === 0, 'deletedRecords JSON 문자열 정화');
}

// 7. 현장 삭제 칸·삭제 기록 래퍼
{
  for (const f of ['wipedCaseId', 'binnedCaseId', '제거현장', '없앤현장',
    '취소된현장', '폐기된현장']) {
    const del = [{ [f]: 'c9', at: NEW }];
    ok(sanitizeDeletedCases(del)[0]?.id === 'c9', `현장 삭제 기록 정화 ${f}`);
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${f}`);
  }
  for (const raw of [{ entries: [{ id: 'c9', at: NEW }] },
    { value: [{ id: 'c9', at: NEW }] },
    { 삭제목록: [{ id: 'c9', at: NEW }] },
    { 삭제기록: [{ id: 'c9', at: NEW }] }]) {
    ok(sanitizeDeletedCases(raw).some((x) => x.id === 'c9'),
      `삭제 기록 래퍼 정화 ${JSON.stringify(raw)}`);
    ok(mergeDeletedCases([], raw, []).some((x) => x.id === 'c9'),
      `삭제 기록 래퍼 병합 ${JSON.stringify(raw)}`);
  }
}

// 8. 백업·저장본 래퍼와 업체 불러오기
{
  const caseObj = { id: 'c1', title: 'A', paymentsLog: [base] };
  for (const obj of [{ cases: [{ value: caseObj }] },
    { cases: [{ 현장정보: caseObj }] }, { cases: [{ 현장데이터: caseObj }] }]) {
    const r = parseBackupText(JSON.stringify(obj));
    ok(r && r.rawCases.length === 1 && r.rawCases[0].id === 'c1'
      && paidOf(sanitizeStoredCase(r.rawCases[0])) === 100,
    `감싼 현장 백업 ${Object.keys(obj.cases[0])}`);
  }
  for (const c of [{ value: caseObj }, { 현장정보: caseObj }, { 현장데이터: caseObj }]) {
    const s = sanitizeStoredCase(c);
    ok(s.id === 'c1' && s.title === 'A' && paidOf(s) === 100,
      `감싼 현장 정화 ${Object.keys(c)}`);
  }
  const sup = supplierFromBackup(
    { business: { name: '새업체', owner: '홍길동', phone: '010-9999-8888', address: '안동시 새길 1' } },
    { name: '옛업체', account: 'KEEP' });
  ok(sup && sup.name === '새업체' && sup.account === 'KEEP', '업체 business 래퍼 불러오기');
  for (const pub of [
    { 업체명: '새업체', 대표자명: '홍길동', 연락처번호: '010-9999-8888', 사업장주소: '안동시 새길 1' },
    { 상호명: '새업체', 대표명: '홍길동', 전화번호: '010-9999-8888', 회사주소: '안동시 새길 1' },
    { businessName: '새업체', ownerName: '홍길동', contactPhone: '010-9999-8888', businessAddress: '안동시 새길 1' },
  ]) {
    const s2 = supplierFromBackup({ supplier: pub }, { name: '옛업체', account: 'KEEP' });
    ok(s2 && s2.name === '새업체' && s2.owner === '홍길동'
      && s2.phone === '010-9999-8888' && s2.address === '안동시 새길 1'
      && s2.account === 'KEEP', `업체 칸 별칭 불러오기 ${Object.keys(pub)}`);
  }

  const store = {};
  globalThis.localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const K = 'aiSiteManager.v1';
  for (const [label, val] of [
    ['snapshot 래퍼', { snapshot: { cases: [caseObj] } }],
    ['export 래퍼', { export: { cases: [caseObj] } }],
  ]) {
    for (const k of Object.keys(store)) delete store[k];
    store[K] = JSON.stringify(val);
    const s = loadState();
    ok(s.cases.length === 1 && s.cases[0].id === 'c1' && paidOf(s.cases[0]) === 100,
      `저장본 래퍼 불러오기 ${label}`);
  }
  for (const [label, val] of [
    ['삭제목록 키', { cases: [caseObj], 삭제목록: [{ id: 'c9', at: NEW }] }],
    ['삭제 entries 래퍼', { cases: [caseObj], deletedCases: { entries: [{ id: 'c9', at: NEW }] } }],
    ['삭제 value 래퍼', { cases: [caseObj], deletedCases: { value: [{ id: 'c9', at: NEW }] } }],
  ]) {
    for (const k of Object.keys(store)) delete store[k];
    store[K] = JSON.stringify(val);
    const s = loadState();
    ok(s.deletedCases.some((x) => x.id === 'c9'), `저장본 삭제 기록 ${label}`);
  }
}

console.log(`round972 저장·병합 축 ${n}개 통과`);
