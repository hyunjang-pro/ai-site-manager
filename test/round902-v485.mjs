// 전수 38차 저장·병합 축 회귀: 비밀 키 접미사(string/val/num)·단독 표지
// (signature/wallet/seed/mfa·토큰값)·연결 URL, 메모 표지(code is·pin no·
// wifi pw/pass·secret token·2fa code·wallet address·시드 문구 전체),
// 삭제 표시 컨테이너 동적 발견·칸 이름 변형·목록명(돈/거래/영수증 등)·
// 개수 표기(2개/전각), 겹친 배열·감싼 객체 기록, 날짜·메모 표기만 다른
// 같은 입금 이중합산, 현장 삭제 기록 칸 변형, NDJSON 백업, 완료 표기
// (체크/☑/있음/해당), 띄어 쓴 점 날짜.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases } from '../src/lib/backup.js';
import { applyMerge, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 — 접미사·단독 표지·연결 URL·한글 값 접미사
{
  const secretKeys = ['tokenString', 'authString', 'tokenVal', 'codeString',
    'codeNum', 'tokenNum', 'keyString', 'keyVal', 'keyNum', 'accessString',
    'signingString', 'verificationString', 'resetString', 'shareString',
    'inviteString', 'loginString', 'bankString', 'cardString', 'bizString',
    'licenseString', 'walletString', 'walletValue', 'recoveryWords',
    'signature', 'sig', 'hmac', 'webhook', 'cert', 'certificate', 'license',
    'serial', 'activation', 'wallet', 'seed', 'recovery', 'mfa', 'twoFactor',
    'biometric', 'fingerprint', 'retinaScan', 'palmScan', 'irisScan',
    'voiceprint', 'faceprint', 'redisUrl', 'mongoUri', 'amqpUrl', 'smtpUrl',
    'databaseUri', 'dbUri', '인증값', '토큰값', '비밀값', '카드값', '면허값',
    '토큰', '인증앱'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['statusCodeString', 'productCodeNum', 'publicKeyString',
    'sortKeyString', 'modelSerialNumber', 'licensePlate', 'serialNumber',
    'walletName', 'signatureName', 'seedCount', 'recoveryDate', 'mfaEnabled',
    'databaseName', 'redisName', 'tokenCount', 'passwordLength', 'keySize',
    'secretLength', 'passwordStringLength', 'sessionStringLength',
    'orderCodeString', 'customerCodeNum', 'certDate', 'licenseName'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — code is·pin no·pw/pass·secret token·2fa·지갑/연결·시드 문구
{
  const secretTexts = ['code is 1234', '메모 code is 1234', 'pin no 1234',
    'pin number is 1234', 'wifi pw abc12345', 'wifi pass abc12345',
    'door pw 1234', 'gate pw 1234', 'secret token abc123456',
    '2fa code 123456', 'mfa code 123456', 'wallet address abc123456',
    'crypto wallet abc123456', 'database url postgres://x',
    'redis url redis://x', 'webhook url https://x',
    'connection string abc123456'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('1234')
      && !r.includes('abc123'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const seed = redactSecretsInText('seed phrase alpha bravo charlie');
  ok(!seed.includes('alpha') && !seed.includes('bravo') && !seed.includes('charlie'),
    `시드 문구 전체 가림: ${seed}`);
  const normalTexts = ['status code is 200', 'error code is 404',
    'zip code is 12345', 'product code is 1234', 'hall pass 1234',
    'bus pass 1234', 'boarding pass abc123', 'token economy',
    'secret recipe', 'wallet color brown', 'database name ledger',
    'connection string 확인', 'code review is done'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 삭제 표시 — 컨테이너 동적 발견·칸 이름·목록명·개수 표기
{
  const other = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
  for (const k of ['deleted_records', 'deleted-records', 'tombstone', 'removed',
    'deletions', 'trash', '휴지통', '삭제목록', '지운목록', '삭제된기록',
    'deleted', 'removedItems', 'deletedEntries', 'tombstoneList',
    'recordDeletions', '삭제', '지움', '삭제표시', '삭제기록목록']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      [k]: [{ list: 'paymentsLog', id: 'p1', at: NEW }] };
    ok(paidOf(M(c, other)) === 0, `삭제 컨테이너 병합 ${k}`);
    const s = sanitizeStoredCase(c);
    ok(s.paymentsLog.length === 0 && !(k in s), `삭제 컨테이너 정화 ${k}`);
  }
  // 삭제 뜻만 든 다른 정보는 정화에서 버리지 않는다
  const di = sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [{ id: 'p1', amount: 100 }], deletedInfo: { by: '김', reason: '중복' } });
  ok(di.deletedInfo?.by === '김' && paidOf(di) === 100, 'deletedInfo 보존');
  for (const lf of ['name', 'field', 'path', 'source', 'origin', 'section',
    'bucket', 'namespace', 'scope', '대상', '항목', '구분', '분류', '목록명',
    '기록종류', '테이블', '컬렉션']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      deletedRecords: [{ [lf]: 'paymentsLog', id: 'p1', at: NEW }] };
    ok(paidOf(M(c, other)) === 0, `삭제 목록칸 병합 ${lf}`);
    ok(sanitizeStoredCase(c).paymentsLog.length === 0, `삭제 목록칸 정화 ${lf}`);
  }
  for (const idf of ['record', 'item', 'entryId', 'docId', 'keyId', '삭제id',
    '기록id', '대상id', 'recordKey', 'entry', 'row', 'target', '삭제아이디', '지운id']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      deletedRecords: [{ list: 'paymentsLog', [idf]: 'p1', at: NEW }] };
    ok(paidOf(M(c, other)) === 0, `삭제 id칸 병합 ${idf}`);
    ok(sanitizeStoredCase(c).paymentsLog.length === 0, `삭제 id칸 정화 ${idf}`);
  }
  for (const af of ['deleted_at', 'removed_at', 'when', 'deletedOn', '삭제시각',
    '삭제시간', '지운날짜', 'deletedTime', 'removedTime', 'atDate', 'on']) {
    const c = { id: 'c1', title: 'A',
      paymentsLog: [{ id: 'p1', amount: 100, date: NEW }],
      deletedRecords: [{ list: 'paymentsLog', id: 'p1', [af]: OLD }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [] })) === 100,
      `삭제일 칸 변형 재기록 보존 ${af}`);
  }
  for (const ln of ['돈기록', '돈', '금액기록', '입출금', '거래기록', '거래내역',
    '수입기록', '매출기록', '영수증', '영수증기록', '계좌기록', '통장기록',
    'bankRecords', 'transactionLog', 'transactions', 'deposits', 'revenueLog',
    'salesLog', '입금건']) {
    ok(canonRecordList(ln) === 'paymentsLog', `목록명 ${ln}`);
  }
  for (const cnt of ['2', '2개', '2건', '２']) {
    const c = { id: 'c1', title: 'A',
      paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 200 }],
      deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: NEW, count: cnt }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [] })) === 0,
      `삭제 개수 표기 ${cnt}`);
  }
  // 맵형 표시의 단일 문자열 id
  for (const cont of [{ paymentsLog: 'p1' }, { paymentsLog: { id: 'p1', at: NEW } }]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      deletedRecords: cont };
    ok(paidOf(M(c, other)) === 0, `맵형 삭제 표시 병합 ${JSON.stringify(cont)}`);
    ok(sanitizeStoredCase(c).paymentsLog.length === 0, `맵형 삭제 표시 정화 ${JSON.stringify(cont)}`);
  }
}

// 4. 기록 모양 변형 — 겹친 배열·감싼 객체, 날짜/메모 표기 이중합산 방지
{
  for (const log of [[[{ id: 'p1', amount: 100, date: OLD }]],
    { items: [{ id: 'p1', amount: 100, date: OLD }] },
    { rows: [{ id: 'p1', amount: 100, date: OLD }] },
    { data: [{ id: 'p1', amount: 100, date: OLD }] },
    { p1: [{ amount: 100, date: OLD }] }]) {
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log },
      { id: 'c1', title: 'A', paymentsLog: [] })) === 100,
    `기록 모양 병합 ${JSON.stringify(log)}`);
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: log })) === 100,
      `기록 모양 정화 ${JSON.stringify(log)}`);
  }
  const dateFmt = M(
    { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: '2026-12-01', memo: '계약금' }] },
    { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: '2026.12.01', memo: '계약금' }] });
  ok(paidOf(dateFmt) === 100, '날짜 표기만 다른 입금 이중합산 방지');
  const memoSpace = M(
    { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: OLD, memo: '계약금 입금' }] },
    { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: OLD, memo: '계약금  입금 ' }] });
  ok(paidOf(memoSpace) === 100, '메모 띄어쓰기만 다른 입금 이중합산 방지');
  const extra = M(
    { id: 'c1', title: 'A', extraLines: [{ name: '추가 작업', amount: 10, agreed: true }] },
    { id: 'c1', title: 'A', extraLines: [{ name: '추가  작업', amount: '10만원', agreed: true }] });
  ok(extra.extraLines.length === 1, '합의 줄 표기 변형 이중합산 방지');
}

// 5. 현장 삭제 기록 칸 변형·문자열 표기, NDJSON 백업
{
  for (const del of [[{ case_id: 'c9', at: NEW }], [{ key: 'c9', at: NEW }],
    [{ uid: 'c9', at: NEW }], [`c9:${NEW}`], [`c9|${NEW}`],
    [{ id: 'c9', deleted_at: NEW }]]) {
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${JSON.stringify(del)}`);
    ok(sanitizeDeletedCases(del)[0]?.id === 'c9'
      && sanitizeDeletedCases(del)[0]?.at === NEW,
    `현장 삭제 기록 정화 ${JSON.stringify(del)}`);
  }
  ok(applyMerge([{ id: 'c9', title: 'A', createdAt: NEW }], [], {},
    { deletedThere: [{ case_id: 'c9', deleted_at: OLD }] }).length === 1,
  '삭제 뒤 재생성 현장 보존');
  const nd = parseBackupText(`${JSON.stringify({ id: 'c1', title: 'A' })}\n${JSON.stringify({ id: 'c2', title: 'B' })}`);
  ok(nd?.rawCases.length === 2 && nd.rawCases[1].id === 'c2', 'NDJSON 백업 불러오기');
}

// 6. 정화 완료 표기·띄어 쓴 점 날짜·게이트 시각 변형
{
  for (const v of ['체크', '☑', '■', '있음', '해당']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true,
      `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['미체크', '☐', '□', '없음', '해당없음']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }] });
    ok(c.extraLines[0].agreed === false, `미완료 표기 거짓 복구 ${v}`);
  }
  const dotted = sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [{ id: 'p1', amount: 100, date: '2026. 12. 1.' }] });
  ok(dotted.paymentsLog[0]?.date === '2026-12-01', '띄어 쓴 점 입금일 보존');
  const gate = M(
    { id: 'c1', title: 'A', updatedAt: '2026. 12. 1.', gates: { deposit: false } },
    { id: 'c1', title: 'A', updatedAt: '2026. 12. 10.', gates: { deposit: true } });
  ok(gate.gates.deposit === true, '띄어 쓴 점 날짜 게이트 채움');
}

console.log(`round902 저장·병합 축 ${n}개 통과`);
