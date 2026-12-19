// 전수 27차 저장·병합 축 회귀: 백업 비밀값 변형(도어락·인코딩·계좌 형태)·
// 단일 객체 기록 소실·기본값이 채워진 값을 덮는 병합·사진 본문 절단 부활·
// BOM/이중 인코딩 복구·용량 초과 텍스트 절단·삭제 전파 사각.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase, dedupeCaseIds, loadState, saveStateDetailed, prunePhotosForStorage, photoChars } from '../src/lib/storage.js';
import { STORAGE_KEY } from '../src/lib/constants.js';
import { paidOf } from '../src/lib/payments.js';
import { detectExternalChange, storageUsage } from '../src/lib/storageSync.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];

// 1. 백업 비밀 키 변형 — 자격증명 이름은 제거, 메타데이터 칸은 보존
{
  const secretKeys = ['Authorization', 'authHeader', 'xAuth', 'passphrase', 'sshKey',
    'firebaseKey', 'serviceRoleKey', 'anonKey', 'access_key_id', 'verificationToken',
    'resetToken', 'shareToken', 'keyLink', 'doorCode', '공동현관번호', '도어락번호',
    '출입번호', 'bankbookNo', 'swift', 'routing', 'mnemonic', 'seedPhrase',
    'recoveryCode', 'backupCodes', 'keystore'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['accountantName', 'secretaryName', 'tokenCount', 'keyLog',
    'passwordChangedAt', 'pinCount', 'sessionCount', 'cookieConsent', 'privateMemo',
    'refreshDate', 'encryptionEnabled', 'passportPhotoCount', 'seedMoney', 'backupDate'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 비밀값 변형
{
  const cases = [
    ['현관 비밀번호 1 2 3 4 입니다', '2 3 4'],
    ['비밀번호 12 34', '34'],
    ['도어락 1234* 누르세요', '1234'],
    ['공동현관 5678', '5678'],
    ['키패드 번호 1234', '1234'],
    ['현관문 비밀번호 1234#', '1234'],
    ['https://admin:hunter2pass@example.com/path', 'hunter2pass'],
    ['Authorization: Basic dXNlcjpwYXNz1234', 'dXNlcjpwYXNz1234'],
    ['입금 계좌 국민은행110-123-456789', '110-123-456789'],
    ['bank account 110-123-456789', '110-123-456789'],
    ['account number: 110123456789', '110123456789'],
    ['보안코드 123', '123'],
    ['인증코드 123456', '123456'],
    ['송금: 110-123-456789 국민', '110-123-456789'],
    ['110-123-456789 로 보내주세요', '110-123-456789'],
  ];
  for (const [text, secret] of cases) {
    ok(!redactSecretsInText(text).includes(secret), `메모 비밀 가림: ${text}`);
    ok(backupHasSecrets({ notes: text }) === true, `메모 비밀 검사: ${text}`);
  }
  // 정상 문장은 그대로 — 전화번호·입금 금액·날짜·서술
  for (const text of ['손님 전화 010-1234-5678', '입금 100만원 확인', '입금 2026-12-01 확인',
    '비밀번호는 안 적음', '도어락 교체 예정', '계좌이체로 받기로 함']) {
    ok(redactSecretsInText(text) === text, `정상 문장 보존: ${text}`);
  }
  // base64·hex로 감싼 비밀 문장
  const b64 = Buffer.from('계좌 110-123-456789 비밀번호 1234', 'utf8').toString('base64');
  ok(!redactSecretsInText(`메모 ${b64}`).includes(b64), 'base64 비밀 토큰 가림');
  const hex = Buffer.from('계좌 110-123-456789', 'utf8').toString('hex');
  ok(!redactSecretsInText(hex).includes(hex), 'hex 비밀 토큰 가림');
  const plainB64 = Buffer.from('현장 사진 설명입니다 내일 방문 예정', 'utf8').toString('base64');
  ok(redactSecretsInText(plainB64) === plainB64, '비밀 없는 base64 보존');
}

// 3. 단일 객체·스칼라 기록 소실 방지 (정화·병합)
{
  const c = sanitizeStoredCase({ id: 'c1', trade: 'demolition',
    paymentsLog: { id: 'p1', amount: 100, date: '2026-12-01' },
    extraLines: { id: 'e1', name: '추가', amount: 50, clientDelta: 60, agreed: true },
    crewLog: { id: 'w1', wageMan: 25, paid: true },
    photos: { id: 'ph1', name: '전', dataUrl: 'data:x' } });
  ok(paidOf(c) === 100 && c.extraLines.length === 1 && c.crewLog.length === 1
    && c.photos.length === 1, '단일 객체 기록 정화 보존');
  ok(paidOf(sanitizeStoredCase({ id: 'c1', trade: 'demolition', paymentsLog: [100, '50만원'] })) === 150,
    '스칼라 입금 목록 보존');
  ok(paidOf(sanitizeStoredCase({ id: 'c1', trade: 'demolition', paymentsLog: '100만원' })) === 100,
    '스칼라 입금 원장 보존');
  const merged = M({ id: 'c1', title: 'A', paymentsLog: { id: 'p1', amount: 100 } },
    { id: 'c1', title: 'B', paymentsLog: [{ id: 'p2', amount: 50 }] });
  ok(paidOf(merged) === 150, '단일 객체 입금 병합 합산');
  const deduped = dedupeCaseIds([{ title: 'a' }, { title: 'b' }]);
  ok(deduped.every((x) => typeof x.id === 'string' && x.id.startsWith('case-h'))
    && deduped[0].id !== deduped[1].id, 'id 없는 현장 결정적 id');
}

// 4. 같은 id 기록 정정 — 최신 행의 합의·종류·메모, 돈 칸은 고른 쪽
{
  const agreed = M(
    { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: '추가', amount: 50, clientDelta: 60, agreed: false, updatedAt: '2026-12-01' }] },
    { id: 'c1', title: 'B', extraLines: [{ id: 'e1', name: '추가', amount: 50, clientDelta: 60, agreed: true, updatedAt: '2026-12-20' }] });
  ok(agreed.extraLines[0].agreed === true, '최신 합의 표시 보존');
  const explicit = M(
    { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: '추가', amount: 50, clientDelta: 60, agreed: true, updatedAt: '2026-12-01' }] },
    { id: 'c1', title: 'B', extraLines: [{ id: 'e1', name: '추가', amount: 50, clientDelta: 60, agreed: false, updatedAt: '2026-12-20' }] },
    { c1: 'current' });
  ok(explicit.extraLines[0].agreed === true, '명시 선택 합의 표시 존중');
  const pay = M(
    { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100, date: '2026-12-01', memo: '계약금', kind: 'deposit', updatedAt: '2026-12-01' }] },
    { id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 50, date: '2026-12-05', memo: '잔금', kind: 'balance', updatedAt: '2026-12-20' }] });
  ok(pay.paymentsLog[0].amount === 100 && pay.paymentsLog[0].memo === '잔금'
    && pay.paymentsLog[0].kind === 'balance', '입금 금액은 고른 쪽·메모/종류는 최신');
  const change = M(
    { id: 'c1', title: 'A', changeLogs: [{ id: 'g1', amount: 50, type: 'increase', agreed: true, updatedAt: '2026-12-01' }] },
    { id: 'c1', title: 'B', changeLogs: [{ id: 'g1', amount: 50, type: 'decrease', agreed: true, updatedAt: '2026-12-20' }] });
  ok(change.changeLogs[0].type === 'decrease', '최신 변경 방향 보존');
}

// 5. 기본값이 채워진 값을 덮지 않음 + 사진 본문 보존
{
  const empty = sanitizeStoredCase({ id: 'c1', trade: 'demolition', title: 'A' });
  const filled = sanitizeStoredCase({ id: 'c1', trade: 'demolition', title: 'B',
    actuals: { contractMan: '450', settledMan: '450', costMan: '300', days: '3' },
    paymentPlan: { deposit: 50, mid: 0, balance: 50 },
    stage: 'closed', collection: 'settled', archived: true });
  const m = M(empty, filled);
  ok(m.actuals.contractMan === '450' && m.actuals.costMan === '300', '빈 실측 채움');
  ok(m.paymentPlan.deposit === 50 && m.stage === 'closed' && m.collection === 'settled'
    && m.archived === true, '기본 단계·비율·보관 채움');
  const explicit = M(filled, empty, { c1: 'incoming' });
  ok(!explicit.actuals.contractMan && explicit.stage === 'prelim', '명시 선택 기본값 존중');
  const photo = M(
    { id: 'c1', title: 'A', photos: [{ id: 'ph1', name: '전', dataUrl: '', strippedForStorage: true }],
      preview: { before: '', beforeStrippedForStorage: true, after: '' } },
    { id: 'c1', title: 'B', photos: [{ id: 'ph1', name: '전', dataUrl: 'data:image/png;base64,BBBB' }],
      preview: { before: 'data:image/png;base64,BBBB', after: 'data:image/png;base64,CCCC' } });
  ok(photo.photos[0].dataUrl.includes('BBBB') && !photo.photos[0].strippedForStorage
    && photo.preview.before.includes('BBBB') && photo.preview.after.includes('CCCC'),
  '절단된 사진 본문 복원');
  const photoExplicit = M(
    { id: 'c1', title: 'A', photos: [{ id: 'ph1', name: '전', dataUrl: 'data:image/png;base64,AAAA' }] },
    { id: 'c1', title: 'B', photos: [{ id: 'ph1', name: '전', dataUrl: '', strippedForStorage: true }] },
    { c1: 'incoming' });
  ok(photoExplicit.photos[0].dataUrl.includes('AAAA'), '명시 선택해도 사진 본문 보존');
}

// 6. 맵 항목 — 합집합 유지(기록 소실 방지) + 한쪽에만 있는 항목 사유 표시
{
  const explicit = M(
    { id: 'c1', title: 'B', lineEdits: { tile: { amount: 10 }, bath: { amount: 99 } },
      surveyAmounts: { tile: 10, bath: 99 }, orderChecks: { tile: { done: true }, bath: { done: true } } },
    { id: 'c1', title: 'A', lineEdits: { tile: { amount: 10 } },
      surveyAmounts: { tile: 10 }, orderChecks: { tile: { done: true } } },
    { c1: 'incoming' });
  ok(explicit.lineEdits.bath && explicit.surveyAmounts.bath && explicit.orderChecks.bath,
    '맵 항목 합집합 유지');
  const reasons = analyzeMerge(
    [{ id: 'c1', title: 'A', lineEdits: {}, marginRate: 20, stage: 'prelim', actuals: { costMan: '300' } }],
    [{ id: 'c1', title: 'B', lineEdits: { bath: { amount: 99 } }, marginRate: 5, stage: 'closed', actuals: { costMan: '350' } }],
  ).conflicts[0].reasons.map((r) => r.kind);
  ok(reasons.includes('mapOnly') && reasons.includes('rates')
    && reasons.includes('stage') && reasons.includes('scalarMoney'), '맵·비율·단계·실측 사유 표시');
}

// 7. 삭제 전파 사각 — 의미 있는 내용만 있는 현장
{
  const rows = [
    { id: 'c1', stage: 'closed', collection: 'settled' },
    { id: 'c1', archived: true },
    { id: 'c1', actuals: { days: '3', crewDays: '6' } },
    { id: 'c1', notes: '계약금 받음' },
    { id: 'c1', clientName: '김사장' },
    { id: 'c1', taxInvoice: true },
    { id: 'c1', gateBypass: { reason: '급함' } },
    { id: 'c1', aiAnalysis: { summary: '분석' } },
  ];
  ok(rows.every((c) => caseMoneySummary(c).recordCount > 0
    && analyzeMerge([c], [], { deletedThere: [{ id: 'c1', at: '2026-12-20' }] })
      .removedByDelete.length === 0), '내용 있는 현장 삭제 전파 차단');
  const empty = sanitizeStoredCase({ id: 'c1', title: '현장', trade: 'demolition', sizeValue: 20 });
  ok(analyzeMerge([empty], [], { deletedThere: [{ id: 'c1' }] }).removedByDelete.length === 1,
    '빈 현장은 삭제 전파 유지');
}

// 8. 백업 파일·저장본 표기 변형 복구
{
  const state = { cases: [{ id: 'c1', title: '실제', trade: 'demolition', paymentsLog: [{ id: 'p1', amount: 100 }] }], settings: { region: '안동' }, deletedCases: [] };
  const text = JSON.stringify(state);
  ok(parseBackupText(`\uFEFF${text}`)?.rawCases.length === 1, 'BOM 백업 파일');
  ok(parseBackupText(JSON.stringify(text))?.rawCases.length === 1, '이중 인코딩 백업 파일');
  ok(parseBackupText(JSON.stringify(state.cases))?.rawCases.length === 1, '배열 백업 파일');
  ok(parseBackupText(JSON.stringify({ cases: { c1: state.cases[0] } }))?.rawCases[0].id === 'c1',
    '객체맵 백업 파일');
  ok(parseBackupText(JSON.stringify({ cases: [], deletedCases: [{ id: 'c9', at: '2026-12-01' }] }))?.rawCases.length === 0,
    '빈 장부+삭제기록 백업 파일');
  ok(parseBackupText('깨진 파일') === null, '깨진 백업 파일 거절');

  const store = new Map([[STORAGE_KEY, `\uFEFF${text}`]]);
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const loaded = loadState();
  ok(loaded.cases.length === 1 && paidOf(loaded.cases[0]) === 100, 'BOM 저장본 복구');
  store.set(STORAGE_KEY, JSON.stringify(state.cases));
  ok(loadState().cases.length === 1, '배열 저장본 복구');
  ok(detectExternalChange(`\uFEFF${text}`, { cases: [] })?.cases.length === 1, 'BOM 다른 화면 본 감지');
  delete globalThis.localStorage;
}

// 9. 용량 초과·순환·BigInt 저장
{
  const store = new Map();
  const limit = 20000;
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    removeItem: (k) => store.delete(k),
    setItem: (k, v) => {
      const total = [...store.entries()].filter(([kk]) => kk !== k)
        .reduce((s, [, vv]) => s + vv.length, 0) + String(v).length;
      if (total > limit) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
      store.set(k, String(v));
    },
  };
  const big = { cases: [{ id: 'c1', title: 'x', notes: '가'.repeat(30000), paymentsLog: [{ id: 'p1', amount: 100 }] }], settings: {} };
  const saved = saveStateDetailed(big);
  ok(saved.ok && saved.truncatedText >= 1, '거대 텍스트 절단 저장');
  ok(JSON.parse(store.get(STORAGE_KEY)).cases[0].paymentsLog[0].amount === 100,
    '절단 저장에도 입금 보존');
  const circ = { cases: [{ id: 'c1', title: 'x' }], settings: {} };
  circ.cases[0].self = circ.cases[0];
  ok(saveStateDetailed(circ).ok, '순환 참조 저장');
  ok(saveStateDetailed({ cases: [{ id: 'c1', amount: 10n }], settings: {} }).ok, 'BigInt 저장');
  ok(storageUsage(circ).chars > 0 && storageUsage({ cases: [{ amount: 10n }] }).chars > 0,
    '용량 계산 순환·BigInt 안전');
  delete globalThis.localStorage;

  const mapPhotos = { cases: [{ id: 'c1', stage: 'closed', photos: { ph1: { name: '전', dataUrl: 'x'.repeat(100) } } }] };
  ok(photoChars(mapPhotos) === 100, '객체맵 사진 용량 계산');
  ok(prunePhotosForStorage(mapPhotos, 50).state.cases[0].photos[0].dataUrl === '',
    '객체맵 사진 절단');
}

console.log(`round792-v474 ok (${n})`);
