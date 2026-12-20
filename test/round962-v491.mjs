// 전수 44차 저장·병합 축 회귀: 비밀 키 표지(sso/oauth/saml/psk/iccid/
// puk/snmpCommunity·communityString·tokenEnvelope/Vault/Safe/Box·
// 시드값·복구값·세션값·와이파이값·복구코드값·인증앱값), 메모 표지
// (OTP번호·인증앱 값·시드/세션 값·oauth·psk·puk·snmp community·
// 보안카드 N번·역순 값 와이파이 비밀번호), 기록 칸 변형(settledValue류·
// earnings/credit/inflow·들어온돈·현금입금·{received}/{만원} 금액 객체·
// *일자 날짜 칸·annotation/메모내용 메모 칸·메모 객체/배열 래퍼·
// transferId/ledgerId/txnRef/전표번호 id 칸), 목록 별칭(ledger/
// transfers/collections/earnings/전표기록/장부기록·additionalLines/
// extras/추가내역/부가작업·images/pictures), 현장 id 칸(docId/guid/
// sid/pk/현장번호/케이스id/caseRef/ID), 삭제 표시(obsolete/deprecated/
// gone/tombstone·isDeleted Y/1·lifecycle/visibility·voidRecords/
// 취소기록 컨테이너·paymentsLog.p1·paymentsLog:p1:날짜), 현장 삭제 칸
// (obsoleteCaseId류·폐기/취소/무효현장), 삭제 기록 래퍼 병합
// ({deleted:[...]}·문자열 한 건·살아있는 객체 목록), 백업/저장본
// 래퍼({case:{...}} 현장·{data:{cases}} 저장본·cases JSON 문자열·
// items 래퍼·삭제 기록 래퍼/별칭 키), 업체 정보 래퍼·칸 별칭, 빈
// 단가표·빈 소개비가 이 폰 설정을 덮지 않음, 정상 보존(ssoProvider·
// photoBox·OTP 안내·archived/active:false 기록·빈값 기본 병합) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup, sanitizeImportedSettings } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState, dedupeCaseIds } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';
const base = { id: 'p1', amount: 100, date: OLD, memo: '계약금' };
const nb = { amount: 100, date: OLD, memo: '계약금' };

// 1. 비밀 키 — 새 표지·봉투/금고 접미사·한글 값 칸
{
  const secretKeys = ['ssoValue', 'oauthValue', 'samlValue', 'snmpCommunity',
    'communityString', 'pskValue', 'wifiPsk', 'iccidValue', 'pukCode',
    'tokenEnvelope', 'keyEnvelope', 'tokenVault', 'keyVault', 'tokenSafe',
    'authSafe', 'tokenBox', '시드값', '니모닉값', '복구값', '백업값',
    '세션값', '와이파이값', '복구코드값', '백업코드값', '인증앱값'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'ZZVALUE12345' });
    ok(!JSON.stringify(bk).includes('ZZVALUE12345'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'ZZVALUE12345' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['ssoProvider', 'oauthProvider', 'wifiName',
    'communityName', 'photoBox', 'storageBox', 'quoteTemplate', '바코드',
    '복구계획', '백업계획', '시드머니'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — OTP·시드/세션 값·oauth/psk/puk·보안카드·역순
{
  const secretTexts = ['OTP번호 123456', 'OTP 값 123456', '인증앱 값 123456',
    '시드 값 ZZVALUE12345', '세션 값 ZZVALUE12345', 'oauth ZZVALUE12345',
    'snmp community ZZVALUE12345', 'psk ZZVALUE12345', 'puk 12345678',
    '보안카드 12번 3456', '123456 OTP번호', 'ZZVALUE12345 와이파이 비밀번호'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('ZZVALUE')
      && !/\b123456\b|\b3456\b|\b12345678\b/.test(r), `메모 비밀 가림: ${t} -> ${r}`);
  }
  for (const t of ['OTP 안내', '와이파이 안내', '복구 계획', '백업 계획', '관리자 안내']) {
    ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
  }
}

// 3. 기록 칸 변형 — 금액/날짜/메모/id 칸과 금액·메모 래퍼
{
  for (const f of ['settledValue', 'clearedValue', 'collectedValue',
    'remittedValue', 'wiredValue', 'creditedValue', 'bankedValue',
    'earnings', 'proceeds', 'credit', 'inflow', '들어온돈', '입금된돈',
    '현금입금', '계좌입금']) {
    const v = { id: 'p1', [f]: 100, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 칸 변형 정화 ${f}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `금액 칸 변형 병합 ${f}`);
  }
  for (const amt of [{ received: 100 }, { settled: 100 }, { collected: 100 },
    { paid: 100 }, { deposit: 100 }, { income: 100 }, { 만원: 100 },
    { amountMan: 100 }, { valueMan: 100 }]) {
    const v = { id: 'p1', amount: amt, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 객체 정화 ${JSON.stringify(amt)}`);
  }
  for (const f of ['거래일자', '입금일자', '정산일자', '수령일자', '받은날짜',
    '들어온날', '결제일자', '송금일자', '이체일자', 'valueDate', 'bookingDate']) {
    const v = { id: 'p1', amount: 100, [f]: OLD, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `날짜 칸 변형 이중합산 방지 ${f}`);
  }
  for (const f of ['annotation', 'caption', 'heading', 'tag', '메모내용',
    '상세', '상세내용', '기록내용', '입금내용', '거래내용']) {
    const v = { id: 'p1', amount: 100, date: OLD, [f]: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `메모 칸 변형 이중합산 방지 ${f}`);
  }
  for (const memo of [{ text: '계약금' }, { value: '계약금' },
    { label: '계약금' }, ['계약금']]) {
    const v = { id: 'p1', amount: 100, date: OLD, memo };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
    `메모 래퍼 이중합산 방지 ${JSON.stringify(memo)}`);
  }
  for (const f of ['transferId', 'depositId', 'cashId', 'incomeId',
    'ledgerId', 'journalId', 'voucherId', 'slipId', 'txnRef',
    'transactionRef', 'paymentRef', 'receiptRef', '전표번호', '수금번호', '정산번호']) {
    const out = M({ id: 'c1', title: 'A', paymentsLog: [base] },
      { id: 'c1', title: 'A', paymentsLog: [{ [f]: 'p1', amount: 100, date: NEW, memo: '잔금' }] });
    ok(paidOf(out) === 100, `기록 id 칸 변형 이중합산 방지 ${f}`);
  }
  const distinct = M({ id: 'c1', title: 'A', paymentsLog: [nb] },
    { id: 'c1', title: 'A', paymentsLog: [{ id: 'p9', amount: 100, 거래일자: NEW, annotation: '잔금' }] });
  ok(paidOf(distinct) === 200, '다른 입금 보존 (거래일자/annotation 칸)');
}

// 4. 목록 별칭 — 입금·추가작업·사진
{
  for (const f of ['ledger', 'transfers', 'remittances', 'collections',
    'earnings', 'proceeds', '전표기록', '장부기록']) {
    const inc = { id: 'c1', title: 'A', [f]: [base] };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] }, inc)) === 100,
      `입금 목록 별칭 병합 ${f}`);
    ok(paidOf(sanitizeStoredCase(inc)) === 100, `입금 목록 별칭 정화 ${f}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] }, inc)) === 100,
      `입금 목록 별칭 이중합산 방지 ${f}`);
  }
  for (const f of ['additionalLines', 'additionalWorks', 'addLines',
    'extras', '추가내역', '추가항목', '부가작업']) {
    const inc = { id: 'c1', title: 'A', [f]: [{ id: 'e1', label: '추가', amount: 50 }] };
    ok((M({ id: 'c1', title: 'A', extraLines: [] }, inc).extraLines || []).length === 1,
      `추가작업 목록 별칭 병합 ${f}`);
    ok((sanitizeStoredCase(inc).extraLines || []).length === 1,
      `추가작업 목록 별칭 정화 ${f}`);
  }
  for (const f of ['images', 'pictures']) {
    const out = M({ id: 'c1', title: 'A', photos: [{ id: 'a', dataUrl: 'https://x/a.jpg' }] },
      { id: 'c1', title: 'A', [f]: [{ id: 'b', dataUrl: 'https://x/b.jpg' }] });
    ok((out.photos || []).length === 2, `사진 목록 별칭 병합 ${f}`);
  }
}

// 5. 현장 id 칸 변형
{
  for (const f of ['docId', 'guid', 'sid', 'pk', '현장번호', '케이스id',
    'caseRef', 'refId', 'targetId', '_key', 'id_', 'ID', 'Id']) {
    const out = applyMerge([{ id: 'c1', title: 'A', paymentsLog: [base] }],
      [{ [f]: 'c1', title: 'A', paymentsLog: [base] }]);
    ok(out.length === 1 && paidOf(out[0]) === 100, `현장 id 칸 변형 ${f}`);
    ok(sanitizeStoredCase({ [f]: 'c1', title: 'A', paymentsLog: [base] }).id === 'c1',
      `현장 id 칸 변형 정화 ${f}`);
  }
  const deduped = dedupeCaseIds([{ id: 'c1', title: 'A', paymentsLog: [base] },
    { _id: 'c1', title: 'A', paymentsLog: [base] }]);
  ok(deduped.length === 1, '같은 내용 _id 복사본 dedupe');
}

// 6. 삭제 표시 변형 — 행 표시·상태 칸·컨테이너·구분자
{
  for (const flag of [{ obsolete: true }, { deprecated: true },
    { isObsolete: true }, { gone: true }, { isGone: true },
    { tombstone: true }, { isTombstone: true }, { isDeleted: 'Y' },
    { isDeleted: '1' }, { deleted: 'Y' }, { lifecycle: 'deleted' },
    { visibility: 'deleted' }, { status: 'obsolete' }, { obsoleteAt: NEW }]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ ...base, ...flag }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 행 병합 부활 방지 ${JSON.stringify(flag)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0,
      `삭제 표시 행 정화 ${JSON.stringify(flag)}`);
  }
  for (const cont of ['voidRecords', '취소기록', 'obsoleteRecords']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [base],
      [cont]: [{ list: 'paymentsLog', id: 'p1', at: NEW }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 컨테이너 병합 ${cont}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 컨테이너 정화 ${cont}`);
  }
  for (const t of ['paymentsLog.p1', 'paymentsLog:p1:2026-12-10']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [base], deletedRecords: [t] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 구분자 병합 ${t}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 표시 구분자 정화 ${t}`);
  }
  // 미확정 표시는 삭제가 아니다 — 돈 기록 보존
  for (const flag of [{ active: false }, { confirmed: false },
    { archived: true }, { hidden: true }]) {
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A',
      paymentsLog: [{ ...base, ...flag }] })) === 100,
    `미확정·보관 기록 보존 ${JSON.stringify(flag)}`);
  }
}

// 7. 현장 삭제 칸·삭제 기록 래퍼 병합
{
  for (const del of [[{ obsoleteCaseId: 'c9', at: NEW }],
    [{ supersededCaseId: 'c9', at: NEW }], [{ replacedCaseId: 'c9', at: NEW }],
    [{ withdrawnCaseId: 'c9', at: NEW }], [{ revokedCaseId: 'c9', at: NEW }],
    [{ annulledCaseId: 'c9', at: NEW }], [{ retractedCaseId: 'c9', at: NEW }],
    [{ invalidatedCaseId: 'c9', at: NEW }], [{ 폐기현장: 'c9', at: NEW }],
    [{ 취소현장: 'c9', at: NEW }], [{ 무효현장: 'c9', at: NEW }],
    [{ 삭제된현장: 'c9', at: NEW }]]) {
    ok(sanitizeDeletedCases(del)[0]?.id === 'c9',
      `현장 삭제 기록 정화 ${JSON.stringify(del)}`);
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${JSON.stringify(del)}`);
  }
  for (const raw of [{ deleted: [{ id: 'c9', at: NEW }] },
    { removed: [{ id: 'c9', at: NEW }] }, { trash: [{ id: 'c9', at: NEW }] },
    { 휴지통: [{ id: 'c9', at: NEW }] }, { ids: ['c9'] },
    { deletedIds: ['c9'] }, 'c9']) {
    ok(sanitizeDeletedCases(raw).some((x) => x.id === 'c9'),
      `삭제 기록 래퍼 정화 ${JSON.stringify(raw)}`);
    ok(mergeDeletedCases([], raw, []).some((x) => x.id === 'c9'),
      `삭제 기록 래퍼 병합(새것) ${JSON.stringify(raw)}`);
    ok(mergeDeletedCases(raw, [], []).some((x) => x.id === 'c9'),
      `삭제 기록 래퍼 병합(이전) ${JSON.stringify(raw)}`);
  }
  ok(mergeDeletedCases([{ id: 'c9', at: NEW }], [], [{ id: 'c9' }]).length === 0,
    '살아 있는 객체 목록은 삭제 기록에서 제외');
  ok(mergeDeletedCases([{ id: 'c9', at: NEW }], [], { c9: true }).length === 0,
    '살아 있는 맵은 삭제 기록에서 제외');
}

// 8. 백업·저장본 래퍼와 업체/설정 불러오기
{
  const caseObj = { id: 'c1', title: 'A', paymentsLog: [base] };
  for (const obj of [{ cases: [{ case: caseObj }] }, { cases: [{ data: caseObj }] },
    { cases: { c1: { case: caseObj } } }]) {
    const r = parseBackupText(JSON.stringify(obj));
    ok(r && r.rawCases.length === 1 && r.rawCases[0].id === 'c1'
      && paidOf(sanitizeStoredCase(r.rawCases[0])) === 100,
    `감싼 현장 백업 ${JSON.stringify(obj).slice(0, 60)}`);
  }
  for (const c of [{ case: caseObj }, { data: caseObj }, { 현장: caseObj }]) {
    const s = sanitizeStoredCase(c);
    ok(s.id === 'c1' && s.title === 'A' && paidOf(s) === 100,
      `감싼 현장 정화 ${Object.keys(c)}`);
  }
  const sup = supplierFromBackup(
    { supplier: { companyName: '새업체', representative: '홍길동', tel: '010-9999-8888', addr: '안동시 새길 1' } },
    { name: '옛업체', account: 'KEEP' });
  ok(sup.name === '새업체' && sup.owner === '홍길동'
    && sup.phone === '010-9999-8888' && sup.address === '안동시 새길 1'
    && sup.account === 'KEEP', '업체 정보 래퍼·칸 별칭 불러오기');
  const supEmpty = supplierFromBackup({ supplierPublic: { name: '', phone: '' } },
    { name: '옛업체', phone: '010-1111-2222', account: 'KEEP' });
  ok(supEmpty.name === '옛업체' && supEmpty.phone === '010-1111-2222'
    && supEmpty.account === 'KEEP', '빈 업체 정보가 이 폰 값을 지우지 않음');
  const customRates = { labor: { demolition: 99 } };
  ok(sanitizeImportedSettings({ rates: {} }, { rates: customRates }).rates === customRates,
    '빈 단가표가 맞춤 단가를 덮지 않음');
  ok(sanitizeImportedSettings({ agencyFeeRate: '' }, { agencyFeeRate: 5 }).agencyFeeRate === 5,
    '빈 소개비가 이 폰 설정을 덮지 않음');

  const store = {};
  globalThis.localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const K = 'aiSiteManager.v1';
  for (const [label, val] of [
    ['data 래퍼', { data: { cases: [caseObj] } }],
    ['payload 래퍼', { payload: { cases: [caseObj] } }],
    ['cases 문자열', { cases: JSON.stringify([caseObj]) }],
    ['items 래퍼', { items: [caseObj] }],
    ['감싼 현장', { cases: [{ case: caseObj }] }],
  ]) {
    for (const k of Object.keys(store)) delete store[k];
    store[K] = JSON.stringify(val);
    const s = loadState();
    ok(s.cases.length === 1 && s.cases[0].id === 'c1' && paidOf(s.cases[0]) === 100,
      `저장본 래퍼 불러오기 ${label}`);
  }
  for (const [label, val] of [
    ['삭제 래퍼', { cases: [caseObj], deletedCases: { deleted: [{ id: 'c9', at: NEW }] } }],
    ['삭제 별칭 키', { cases: [caseObj], deletedCaseIds: ['c9'] }],
    ['삭제 칸 변형', { cases: [caseObj], deletedCases: [{ purgedCaseId: 'c9', at: NEW }] }],
  ]) {
    for (const k of Object.keys(store)) delete store[k];
    store[K] = JSON.stringify(val);
    const s = loadState();
    ok(s.deletedCases.some((x) => x.id === 'c9'), `저장본 삭제 기록 ${label}`);
  }
}

// 9. 빈값 기본 병합 보존
{
  const cur = { id: 'c1', title: 'A현장', clientName: '김철수',
    agreedPrice: 1000, updatedAt: OLD, paymentsLog: [base] };
  const inc = { id: 'c1', title: '', clientName: '', agreedPrice: 0,
    updatedAt: NEW, paymentsLog: [] };
  const out = M(cur, inc);
  ok(out.title === 'A현장' && out.clientName === '김철수'
    && out.agreedPrice === 1000 && paidOf(out) === 100,
  '빈값 본이 기본 병합에서 돈·이름을 지우지 않음');
}

console.log(`round962 저장·병합 축 ${n}개 통과`);
