// 전수 42차 저장·병합 축 회귀: 비밀 키 접미사 일반화(tokenContents·
// tokenDetail·tokenEntry·tokenThumbprint·tokenSignature·tokenCert·
// tokenSeed·tokenWallet·tokenRecovery·tokenBackup·tokenMaster·
// tokenNonce·tokenIv·tokenCiphertext·nonceValue·encryptedValue·
// ciphertext/plaintext 단독·보안답변/보안질문답/복구답변/비밀번호힌트),
// 메모 표지(와이파이·인증 앱·힌트 답변·비밀번호 힌트·암호키·api 키·
// 키 값·비밀번호 /·역순 현관 비번/영숫자 비밀번호·🗝·한글 숫자말),
// 기록 JSON 문자열·금액 객체·id 칸(transactionId/txId/receiptId/
// externalId/syncId/거래번호/영수증번호 등)·금액 칸(*Amount/val/cash/
// won/krw/돈/입금/지급액 등)·날짜 칸(depositDate/거래일/createdAt 등)·
// 메모 칸(notes/text/label/적요 등), id 있는 본과 id 없는 같은 내용
// 입금 이중합산 방지(명시 id끼리 다른 기록·복사본 건수 보존),
// 기록 자체 삭제 표시(deleted/deletedAt/status/삭제됨/취소/무효) 부활
// 방지와 생존 복사본 보호, 삭제 표시 역슬래시 구분자·id 배열,
// 현장 삭제 target/deletedId/현장 칸, 사진 data/small/사진 칸 붕괴,
// cases JSON 문자열 백업, 정상 보존(cardHolder·publicKey·힌트/답변
// 단독 칸·archived 기록·빈값 덮어쓰기) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, sanitizeDeletedCases, parseBackupText } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';
const base = { id: 'p1', amount: 100, date: OLD, memo: '계약금' };

// 1. 비밀 키 — 내용/상세/서명/시드/논스/암호문 접미사와 답·힌트 칸
{
  const secretKeys = ['tokenContents', 'authContents', 'keyContents', 'codeContents',
    'cardContents', 'tokenDetail', 'tokenDetails', 'tokenEntry', 'tokenRecord',
    'tokenItem', 'tokenThumbprint', 'keyThumbprint', 'tokenSignature',
    'keySignature', 'authSignature', 'codeSignature', 'cardSignature',
    'tokenCert', 'keyCert', 'authCert', 'tokenCertificate', 'keyCertificate',
    'tokenSeed', 'keySeed', 'authSeed', 'tokenWallet', 'tokenRecovery',
    'keyRecovery', 'tokenBackup', 'keyBackup', 'tokenMaster', 'keyMaster',
    'tokenNonce', 'keyNonce', 'authNonce', 'codeNonce', 'nonceValue',
    'tokenIv', 'keyIv', 'authIv', 'tokenCiphertext', 'keyCiphertext',
    'authCiphertext', 'ciphertext', 'plaintext', 'encryptedValue',
    'tokenDecrypted', 'decryptedValue', 'tokenAnswer', 'authHint',
    '보안답변', '보안질문답', '복구답변', '힌트답변', '비밀번호힌트',
    '보안힌트', '복구힌트', '토큰힌트', '카드힌트', '인증힌트', '비밀힌트', '핀힌트'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'ZZVALUE12345' });
    ok(!JSON.stringify(bk).includes('ZZVALUE12345'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'ZZVALUE12345' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['cardHolder', 'publicKey', 'publicKeyValue', 'tokenPublic',
    '힌트', '답변', 'tokenDetailName', 'nonceCount', 'ciphertextLength'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — 와이파이·인증 앱·힌트·구분자·역순·이모지·한글 숫자말
{
  const secretTexts = ['와이파이 alpha12345', '인증 앱 123456',
    '힌트 답변 alpha12345', '비밀번호 힌트 alpha12345', '암호키 alpha12345',
    'api 키 alpha12345', '키 값 alpha12345', '비밀번호 / 1234',
    '비밀번호 · 1234', '1234 현관 비번', 'alpha12345 비밀번호',
    '🗝 alpha12345', '현관 사천오백', '계좌 일일공일 이삼사',
    '카드 일 이 삼 사', '비번 사천오백'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('1234')
      && !r.includes('alpha') && !r.includes('사천'),
    `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['와이파이 안내', '힌트 안내', '카드 일요일 행사',
    '현관문 수리', '비밀번호 변경 안내', '계좌 값 확인'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 기록 모양·칸 변형 — JSON 문자열·금액 객체·id/금액/날짜/메모 칸
{
  for (const log of [[JSON.stringify(base)], [{ data: JSON.stringify(base) }],
    [{ unknownWrap: JSON.stringify(base) }], JSON.stringify([base]),
    [{ id: 'p1', amount: { value: 100 }, date: OLD, memo: '계약금' }],
    [{ id: 'p1', amount: { amount: 100 }, date: OLD, memo: '계약금' }]]) {
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log },
      { id: 'c1', title: 'A', paymentsLog: [] })) === 100,
    `기록 모양 병합 ${JSON.stringify(log).slice(0, 80)}`);
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: log })) === 100,
      `기록 모양 정화 ${JSON.stringify(log).slice(0, 80)}`);
  }
  for (const f of ['transactionId', 'txId', 'receiptId', 'refKey', 'externalId',
    'sourceId', 'originId', 'localId', 'remoteId', 'syncId', 'serverId',
    'lineId', '입금id', '입금아이디', '거래id', '거래번호', '영수증번호']) {
    const v = { [f]: 'p1', amount: 100, date: OLD, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `id 칸 변형 이중합산 방지 ${f}`);
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `id 칸 변형 정화 ${f}`);
  }
  for (const f of ['val', 'cash', 'won', 'krw', '돈', '입금', '수금', '받은돈',
    '지급액', '지급금액', '송금액', '이체액', '이체금액', '현금액', '계좌이체액',
    'paid', 'received', 'deposit', 'depositAmount', 'paymentAmount',
    'transferAmount', 'cashAmount', 'amountWon', 'amountKrw', 'totalAmount',
    'sumAmount', 'netAmount', 'grossAmount']) {
    const v = { id: 'p1', [f]: 100, date: OLD, memo: '계약금' };
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `금액 칸 변형 정화 ${f}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `금액 칸 변형 병합 ${f}`);
  }
  const nb = { amount: 100, date: OLD, memo: '계약금' };
  for (const f of ['paidDate', 'depositDate', 'transferDate', 'paymentDate',
    'transactionDate', 'txDate', '날짜', '일자', '거래일', '지급일', '송금일',
    '이체일', '수령일', '받은날', '입금날짜', 'createdAt', 'timestamp',
    'time', 'datetime', 'when', 'day']) {
    const v = { id: 'p1', amount: 100, [f]: OLD, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `날짜 칸 변형 이중합산 방지 ${f}`);
  }
  for (const f of ['note', 'notes', 'text', 'label', 'name', 'title', '메모',
    '설명', '적요', '용도', '항목']) {
    const v = { id: 'p1', amount: 100, date: OLD, [f]: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `메모 칸 변형 이중합산 방지 ${f}`);
  }
}

// 4. id 있는 본 ↔ id 없는 같은 내용 — 이중합산 방지, 건수·명시 id 보존
{
  const nb = { amount: 100, date: OLD, memo: '계약금' };
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
    { id: 'c1', title: 'A', paymentsLog: [base] })) === 100, 'id없음↔id 같은 입금 1건');
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] },
    { id: 'c1', title: 'A', paymentsLog: [nb] })) === 100, 'id↔id없음 같은 입금 1건');
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] },
    { id: 'c1', title: 'A', paymentsLog: [{ ...base, id: 'p2' }] })) === 200,
  '명시 id 다른 같은 내용 입금 2건 보존');
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base, nb] },
    { id: 'c1', title: 'A', paymentsLog: [base] })) === 200,
  '복사본 2건 중 1건만 온 경우 건수 보존');
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb, nb] },
    { id: 'c1', title: 'A', paymentsLog: [base] })) === 200,
  'id 없는 복사본 2건 건수 보존');
  const distinct = M({ id: 'c1', title: 'A', paymentsLog: [nb] },
    { id: 'c1', title: 'A', paymentsLog: [{ id: 'p9', amount: 100, date: NEW, memo: '잔금' }] });
  ok(paidOf(distinct) === 200, '다른 입금 보존');
}

// 5. 기록 자체 삭제 표시 — 부활 방지, 생존 복사본·archived 보존
{
  for (const flag of [{ deleted: true }, { isDeleted: true }, { removed: true },
    { isRemoved: true }, { deletedAt: NEW }, { removedAt: NEW },
    { status: 'deleted' }, { state: 'deleted' }, { 삭제: true },
    { 삭제됨: true }, { 지움: true }, { trashed: true }, { void: true },
    { cancelled: true }, { canceled: true }, { 취소: true }, { 무효: true }]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ ...base, ...flag }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 행 병합 부활 방지 ${JSON.stringify(flag)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0,
      `삭제 표시 행 정화 ${JSON.stringify(flag)}`);
  }
  const survivor = { id: 'c1', title: 'A',
    paymentsLog: [{ ...base, deleted: true }, { ...base, amount: 200, memo: '잔금' }] };
  ok(paidOf(sanitizeStoredCase(survivor)) === 200, '삭제 표시와 생존 복사본 공존 정화');
  ok(paidOf(M(survivor, { id: 'c1', title: 'A', paymentsLog: [base] })) === 200,
    '삭제 표시와 생존 복사본 공존 병합');
  const archived = { id: 'c1', title: 'A', paymentsLog: [{ ...base, archived: true }] };
  ok(paidOf(sanitizeStoredCase(archived)) === 100, 'archived 기록 보존');
  // 삭제 표시 구분자·id 배열
  for (const t of [['paymentsLog\\p1'],
    [{ list: 'paymentsLog', id: ['p1'], at: NEW }],
    [{ list: 'paymentsLog', id: ['p1', 'p2'], at: NEW }]]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [base], deletedRecords: t };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [base] })) === 0,
      `삭제 표시 모양 병합 ${JSON.stringify(t)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 표시 모양 정화 ${JSON.stringify(t)}`);
  }
}

// 6. 현장 삭제 칸·사진 칸·백업 모양·빈값 덮어쓰기
{
  for (const del of [[{ target: 'c9', at: NEW }], [{ targetCaseId: 'c9', at: NEW }],
    [{ deletedId: 'c9', at: NEW }], [{ removedCaseId: 'c9', at: NEW }],
    [{ 현장: 'c9', at: NEW }], [{ 현장아이디: 'c9', at: NEW }]]) {
    ok(sanitizeDeletedCases(del)[0]?.id === 'c9',
      `현장 삭제 기록 정화 ${JSON.stringify(del)}`);
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${JSON.stringify(del)}`);
  }
  for (const f of ['data', 'base64', 'small', 'medium', '사진', '이미지', '원본', '미리보기']) {
    const m = M({ id: 'c1', title: 'A', photos: [{ [f]: 'https://x/a.jpg' }] },
      { id: 'c1', title: 'A', photos: [{ [f]: 'https://x/b.jpg' }] });
    ok((m.photos || []).length === 2, `서로 다른 사진 보존 ${f}`);
  }
  const parsed = parseBackupText(JSON.stringify({
    cases: JSON.stringify([{ id: 'c1', title: 'A', paymentsLog: [base] }]),
  }));
  ok(parsed && parsed.rawCases.length === 1
    && paidOf(sanitizeStoredCase(parsed.rawCases[0])) === 100,
  'cases JSON 문자열 백업');
  const m = M({ id: 'c1', title: 'A현장', clientPhone: '010-1111-2222',
    calledPrice: 500, notes: '메모', paymentsLog: [base] },
  { id: 'c1', title: '', clientPhone: '', calledPrice: 0, notes: '', paymentsLog: [] });
  ok(m.title === 'A현장' && m.clientPhone && m.calledPrice === 500
    && paidOf(m) === 100, '빈값 덮어쓰기 방지');
}

console.log(`round942 저장·병합 축 ${n}개 통과`);
