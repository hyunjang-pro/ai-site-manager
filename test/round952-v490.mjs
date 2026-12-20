// 전수 43차 저장·병합 축 회귀: 비밀 키 조각/일부/접두/접미/QR/바코드/
// 이미지/사진/스캔/템플릿 접미사(tokenFragment·keyPiece·cardPart·
// tokenHalf·tokenShare·tokenQr·qrValue·tokenImage·idScan·토큰조각·
// 카드뒷자리·신분증사진·QR코드값), 메모 표지(QR 코드·바코드·토큰 조각·
// 비밀번호 앞자리/카드 뒷자리·역순), 기록 칸 변형(income/fee/charge/
// 금액원·paidValue류·{krw}/{val} 금액 객체·paidAt류 *At 날짜 칸·
// 입금일시/정산일·remarks/comment/detail/subject/purpose/reason/사유/
// 구분/종류/내역 메모 칸·1 Dec 2026 날짜 표기), 목록 별칭 칸
// (payments/paymentLog/deposits/입금기록/입금내역/수금기록 등) 소실과
// 같은 본 이중합산·스칼라/빈 목록 보존, 현장 id 칸 변형(_id/caseId/
// uuid/uid/현장id/caseKey/ref/key) 이중 병합, 삭제 표시 변형
// (isVoid/invalid/superseded/replaced/retracted/withdrawn/revoked/
// purged/erased/폐기/철회/무효화/삭제처리·status 값·purgedRecords류
// 컨테이너·~와 목록@id 구분자), 현장 삭제 칸(purgedCaseId/voidCaseId/
// targetRef/삭제현장/지운현장), 사진 칸(imageUrl/photoUrl/pic/snapshot/
// capture/imageData/photoData/fileUrl/attachmentUrl/첨부) 붕괴,
// 정상 보존(quoteTemplate·photoImage·바코드 단독·archived/hidden 기록·
// 명시 id 다른 입금·생존 복사본) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, sanitizeDeletedCases } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';
const base = { id: 'p1', amount: 100, date: OLD, memo: '계약금' };
const nb = { amount: 100, date: OLD, memo: '계약금' };

// 1. 비밀 키 — 조각/일부/QR/바코드/이미지/사진 접미사와 한글 변형
{
  const secretKeys = ['tokenFragment', 'keyFragment', 'tokenPiece', 'keyPiece',
    'cardPiece', 'tokenPart', 'keyPart', 'cardPart', 'tokenHalf', 'keyHalf',
    'cardHalf', 'tokenShare', 'keyShare', 'tokenShard', 'keyShard',
    'tokenChunk', 'keyChunk', 'tokenSegment', 'keySegment', 'tokenPortion',
    'tokenPrefix', 'tokenSuffix', 'keyPrefix', 'keySuffix', 'cardPrefix',
    'cardSuffix', 'pinPrefix', 'pinSuffix', 'tokenHead', 'tokenTail',
    'keyHead', 'keyTail', 'cardHead', 'cardTail', 'tokenQr', 'authQr',
    'loginQr', 'keyQr', 'cardQr', 'qrValue', 'qrCodeValue', 'barcodeValue',
    'tokenBarcode', 'authBarcode', 'cardBarcode', 'tokenImage', 'keyImage',
    'cardImage', 'idImage', 'passportImage', 'tokenPhoto', 'cardPhoto',
    'keyPhoto', 'tokenScan', 'cardScan', 'idScan', 'tokenTemplate',
    'keyTemplate', '토큰조각', '카드조각', '토큰일부', '카드일부',
    '토큰앞자리', '토큰뒷자리', '카드앞자리', '카드뒷자리', 'QR코드값',
    '큐알값', '바코드값', '토큰사진', '카드사진', '신분증사진', '토큰이미지',
    '카드이미지'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'ZZVALUE12345' });
    ok(!JSON.stringify(bk).includes('ZZVALUE12345'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'ZZVALUE12345' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['quoteTemplate', 'photoImage', 'sitePhoto', 'cardName',
    'qrCodeName', 'barcodeName', 'tokenCount', 'partName', '현장사진',
    '견적템플릿', '바코드', 'idName'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — QR/바코드/조각/앞·뒷자리와 역순
{
  const secretTexts = ['QR 코드 ZZVALUE12345', '큐알코드 ZZVALUE12345',
    '바코드 ZZVALUE12345', '토큰 조각 ZZVALUE12345', '비밀번호 앞자리 1234',
    '카드 뒷자리 3456', '비번 뒷자리 1234', '뒷자리 3456 카드',
    '토큰 사진 ZZVALUE12345', '신분증 사진 ZZVALUE12345'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('ZZVALUE')
      && !r.includes('1234') && !r.includes('3456'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['QR 코드 안내', '바코드 안내', '카드 뒷자리 확인 안내',
    '현장 사진 첨부', '토큰 안내', '신분증 사진 첨부 안내'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 기록 칸 변형 — 금액/날짜/메모 칸과 금액 객체·날짜 표기
{
  for (const f of ['paidValue', 'income', 'depositValue', 'transferValue',
    'cashValue', 'fee', 'charge', '금액원', '입금원']) {
    const v = { id: 'p1', [f]: 100, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 칸 변형 정화 ${f}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `금액 칸 변형 병합 ${f}`);
  }
  for (const amt of [{ krw: 100 }, { val: 100 }]) {
    const v = { id: 'p1', amount: amt, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 객체 정화 ${JSON.stringify(amt)}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `금액 객체 병합 ${JSON.stringify(amt)}`);
  }
  for (const f of ['paidAt', 'depositedAt', 'transferredAt', 'settledAt',
    'clearedAt', 'bookedAt', 'recordedAt', 'enteredAt', 'loggedAt',
    'occurredAt', '입금일시', '거래일시', '결제일시', '정산일', '확정일', '수금일']) {
    const v = { id: 'p1', amount: 100, [f]: OLD, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `날짜 칸 변형 이중합산 방지 ${f}`);
  }
  for (const f of ['remarks', 'comment', 'comments', 'detail', 'details',
    'subject', 'purpose', 'reason', '사유', '구분', '종류', '내역']) {
    const v = { id: 'p1', amount: 100, date: OLD, [f]: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `메모 칸 변형 이중합산 방지 ${f}`);
  }
  for (const d of ['1 Dec 2026', '1st December 2026', '2026 Dec 1', 'Dec 1st, 2026']) {
    const v = { id: 'p1', amount: 100, date: d, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `날짜 표기 이중합산 방지 ${d}`);
  }
  const distinct = M({ id: 'c1', title: 'A', paymentsLog: [nb] },
    { id: 'c1', title: 'A', paymentsLog: [{ id: 'p9', amount: 100, paidAt: NEW, comment: '잔금' }] });
  ok(paidOf(distinct) === 200, '다른 입금 보존 (paidAt/comment 칸)');
}

// 4. 목록 별칭 칸 — 소실·이중합산 방지, 스칼라·빈 목록 보존
{
  for (const f of ['payments', 'paymentLog', 'deposits', 'depositLog',
    '입금기록', '입금내역', '수금기록', '결제기록', '거래기록']) {
    const inc = { id: 'c1', title: 'A', [f]: [base] };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] }, inc)) === 100,
      `목록 별칭 병합 소실 방지 ${f}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] }, inc)) === 100,
      `목록 별칭 이중합산 방지 ${f}`);
    ok(paidOf(sanitizeStoredCase(inc)) === 100, `목록 별칭 정화 ${f}`);
  }
  ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [base], payments: [base] })) === 100, '같은 본 표준+별칭 같은 행 1건');
  ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [base],
    입금기록: [{ id: 'p2', amount: 50, date: NEW, memo: '잔금' }] })) === 150,
  '같은 본 표준+별칭 다른 행 보존');
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] },
    { id: 'c1', title: 'A', payments: [] })) === 100, '빈 별칭 목록이 입금을 지우지 않음');
  const scalar = sanitizeStoredCase({ id: 'c1', title: 'A', deposit: 100, paymentsLog: [base] });
  ok(paidOf(scalar) === 100, '스칼라 deposit 칸을 입금으로 오독하지 않음');
}

// 5. 현장 id 칸 변형 — 같은 현장 이중 병합 방지
{
  for (const f of ['_id', 'caseId', 'uuid', 'uid', '현장id', '현장아이디', 'caseKey', 'ref', 'key']) {
    const out = applyMerge([{ id: 'c1', title: 'A', paymentsLog: [base] }],
      [{ [f]: 'c1', title: 'A', paymentsLog: [base] }]);
    ok(out.length === 1 && paidOf(out[0]) === 100, `현장 id 칸 변형 ${f}`);
    ok(sanitizeStoredCase({ [f]: 'c1', title: 'A', paymentsLog: [base] }).id === 'c1',
      `현장 id 칸 변형 정화 ${f}`);
  }
}

// 6. 삭제 표시 변형 — 행 표시·상태값·컨테이너·구분자, 생존 복사본 보호
{
  for (const flag of [{ isVoid: true }, { invalid: true }, { invalidated: true },
    { superseded: true }, { replaced: true }, { retracted: true },
    { withdrawn: true }, { revoked: true }, { annulled: true },
    { purged: true }, { erased: true }, { 폐기: true }, { 폐기됨: true },
    { 철회: true }, { 철회됨: true }, { 무효화: true }, { 삭제처리: true },
    { status: 'invalid' }, { status: 'purged' }, { status: 'withdrawn' },
    { status: 'revoked' }, { status: 'superseded' }, { status: '폐기' },
    { status: '철회' }, { status: '삭제처리' }]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ ...base, ...flag }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 행 병합 부활 방지 ${JSON.stringify(flag)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0,
      `삭제 표시 행 정화 ${JSON.stringify(flag)}`);
  }
  for (const cont of ['purgedRecords', 'voidedRecords', 'cancelledRecords',
    'canceledRecords', 'withdrawnRecords', 'supersededRecords',
    'erasedRecords', 'invalidRecords', '폐기기록', '철회기록', '무효기록']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [base],
      [cont]: [{ list: 'paymentsLog', id: 'p1', at: NEW }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 컨테이너 병합 ${cont}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 컨테이너 정화 ${cont}`);
  }
  for (const t of ['paymentsLog~p1', 'paymentsLog@p1']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [base], deletedRecords: [t] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 구분자 병합 ${t}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 표시 구분자 정화 ${t}`);
  }
  const survivor = { id: 'c1', title: 'A',
    paymentsLog: [{ ...base, purged: true }, { ...base, amount: 200, memo: '잔금' }] };
  ok(paidOf(sanitizeStoredCase(survivor)) === 200, '삭제 표시와 생존 복사본 공존 정화');
  ok(paidOf(M(survivor, { id: 'c1', title: 'A', paymentsLog: [base] })) === 200,
    '삭제 표시와 생존 복사본 공존 병합');
  ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [{ ...base, archived: true }] })) === 100, 'archived 기록 보존');
  ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [{ ...base, hidden: true }] })) === 100, 'hidden 기록 보존');
  ok(paidOf(M({ id: 'c1', title: 'A', payments: [{ ...base, deleted: true }] },
    { id: 'c1', title: 'A', paymentsLog: [base] })) === 0, '별칭 목록 삭제 행 부활 방지');
}

// 7. 현장 삭제 칸·사진 칸
{
  for (const del of [[{ purgedCaseId: 'c9', at: NEW }], [{ voidCaseId: 'c9', at: NEW }],
    [{ targetRef: 'c9', at: NEW }], [{ 삭제현장: 'c9', at: NEW }],
    [{ 지운현장: 'c9', at: NEW }]]) {
    ok(sanitizeDeletedCases(del)[0]?.id === 'c9',
      `현장 삭제 기록 정화 ${JSON.stringify(del)}`);
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${JSON.stringify(del)}`);
  }
  for (const f of ['imageUrl', 'photoUrl', 'pic', 'snapshot', 'capture',
    'imageData', 'photoData', 'fileUrl', 'attachmentUrl', '첨부']) {
    const m = M({ id: 'c1', title: 'A', photos: [{ [f]: 'https://x/a.jpg' }] },
      { id: 'c1', title: 'A', photos: [{ [f]: 'https://x/b.jpg' }] });
    ok((m.photos || []).length === 2, `서로 다른 사진 보존 ${f}`);
  }
}

console.log(`round952 저장·병합 축 ${n}개 통과`);
