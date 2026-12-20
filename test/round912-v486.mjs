// 전수 39차 저장·병합 축 회귀: 비밀 키 값형 접미사(bytes/blob/raw/
// payload/content/body/digits/chars/material/hint)·복수형·번호/글자 접미사
// (tokenA·auth_2·토큰2·핀A)·패스키/키페어·한글 내용/본문/숫자/자료 칸,
// 메모 표지(account/card number is·seed/recovery/mnemonic words·wallet
// seed·시드/복구 단어·니모닉·[비밀번호]·2fa:/mfa:), 사진 소실(문자열
// 사진·url/src/uri 사진 붕괴, 문자열↔객체 같은 사진 중복), 기록 래퍼
// ({record/data/payment/item:{입금}}), 날짜·메모 표기 이중합산(한국어
// 날짜·2자리 연도·epoch·전각·메모 구두점/괄호/입금 접미사), 삭제 표시
// 모양(문자열 컨테이너·{p1:true}·목록 없는 표시·겹친 배열·{deleted:[...]}
// 래퍼·두개/전부/two/all 개수·pay/payLog/incomes 목록명), 정화(2자리
// 연도 입금일·예스 완료 표기·병합과 같은 삭제 표시 추출), 현장 삭제
// 기록(겹친 배열·공백 구분·2자리 연도), 빈값 덮어쓰기 보존 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, sanitizeDeletedCases } from '../src/lib/backup.js';
import { applyMerge, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 — 값형 접미사·복수형·번호/글자 접미사·패스키·한글 값 칸
{
  const secretKeys = ['tokenBytes', 'tokenBlob', 'tokenRaw', 'tokenPayload',
    'tokenContent', 'tokenBody', 'tokenDigits', 'tokenChars', 'authBytes',
    'keyBytes', 'keyBlob', 'keyRaw', 'keyMaterial', 'secretMaterial',
    'codeDigits', 'bankDigits', 'cardDigits', 'walletBytes', 'seedBytes',
    'signatureBytes', 'certBytes', 'cookieBytes', 'cookieString',
    'passkey', 'passkeys', 'keypair', 'keyPair', 'webauthn', 'yubikey',
    'tokens', 'passwords', 'secrets', 'pins', 'keys', 'cookies', 'sessions',
    'accounts', 'cards', 'wallets', 'seeds',
    'token_2', 'password_2', 'pin_2', 'secret_2', 'auth_2', 'code_2',
    'key_2', 'account_2', 'card_2', 'wallet_2',
    'tokenA', 'tokenB', 'keyA', 'passwordA', 'pinA', 'secretA', 'authA',
    'codeA', 'accountA', 'cardA',
    'codeHint', 'authHint', 'keyHint', 'tokenHint',
    'tokenText2', 'authValue2',
    '토큰내용', '토큰본문', '토큰숫자', '인증숫자', '비밀내용', '카드숫자',
    '계좌숫자', '비밀번호숫자', '핀숫자', '금고숫자', '현관숫자', '출입숫자',
    '보안숫자', '인증본문', '비밀본문', '토큰자료', '키자료', '암호내용',
    '암호본문', '암호숫자', '주민숫자', '사업자숫자', '여권숫자', '면허숫자',
    '토큰2', '비밀번호2', '핀2', '계좌2', '카드2', '비밀키2', '토큰A',
    '비밀번호A', '계좌A'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['tokenBytesCount', 'keyMaterialName', 'passkeyName',
    'passkeyEnabled', 'keyPairName', 'tokenDigitsCount', 'cardDigitsLast4',
    'accountDigitsLast4', 'sessionCount', 'cookieConsent', 'authProviderName',
    'walletColor', 'seedVariety', 'signatureFont', 'certName', 'licenseType',
    'serialModel', 'activationDate', 'tokenCount', 'passwordLength'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — number is·seed words·괄호 표지·2fa 단독, 정상 서술 보존
{
  const secretTexts = ['account number is 11012345678',
    'card number is 1234567812345678',
    'seed words alpha bravo charlie', 'recovery words alpha bravo charlie',
    'mnemonic words alpha bravo charlie', 'wallet seed alpha bravo charlie',
    '시드 단어 alpha bravo charlie', '복구 단어 alpha bravo charlie',
    '니모닉 alpha bravo charlie',
    '[비밀번호] 1234', '(비밀번호) 1234',
    '2fa: 123456', 'mfa: 123456', 'totp: 123456'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('1234')
      && !r.includes('alpha') && !r.includes('bravo'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['password policy 안내', 'password reset 안내',
    'seed money 투자', 'recovery plan 계획', 'token economy is growing',
    'code review 완료', 'pin location 지도', 'wallet color brown',
    'card number 안내', 'account number 안내', '인증번호 안내드립니다',
    '비밀번호 변경 안내', 'session count 2'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 사진 소실·중복 — 문자열/url/src/uri 사진은 주소가 키다
{
  const two = M({ id: 'c1', title: 'A', photos: ['https://x/a.jpg'] },
    { id: 'c1', title: 'A', photos: ['https://x/b.jpg'] });
  ok(two.photos.length === 2, '서로 다른 문자열 사진 보존');
  const twoUri = M({ id: 'c1', title: 'A', photos: [{ uri: 'https://x/a.jpg' }] },
    { id: 'c1', title: 'A', photos: [{ uri: 'https://x/b.jpg' }] });
  ok(twoUri.photos.length === 2, '서로 다른 uri 사진 보존');
  const same = M({ id: 'c1', title: 'A', photos: [{ uri: 'https://x/a.jpg' }] },
    { id: 'c1', title: 'A', photos: ['https://x/a.jpg'] });
  ok(same.photos.length === 1, '문자열↔객체 같은 사진 중복 방지');
  const sameUrl = M({ id: 'c1', title: 'A', photos: [{ url: 'https://x/a.jpg' }] },
    { id: 'c1', title: 'A', photos: [{ src: 'https://x/a.jpg' }] });
  ok(sameUrl.photos.length === 1, 'url↔src 같은 사진 중복 방지');
}

// 4. 기록 래퍼·날짜/메모 표기 이중합산 방지
{
  for (const log of [[{ record: { id: 'p1', amount: 100, date: OLD } }],
    [{ data: { id: 'p1', amount: 100, date: OLD } }],
    [{ payment: { id: 'p1', amount: 100, date: OLD } }],
    [{ item: { id: 'p1', amount: 100, date: OLD } }],
    [{ entry: { id: 'p1', amount: 100, date: OLD } }]]) {
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log },
      { id: 'c1', title: 'A', paymentsLog: [] })) === 100,
    `기록 래퍼 병합 ${JSON.stringify(log)}`);
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: log })) === 100,
      `기록 래퍼 정화 ${JSON.stringify(log)}`);
  }
  const base = { amount: 100, date: OLD, memo: '계약금' };
  for (const v of [{ ...base, date: '2026년 12월 1일' },
    { ...base, date: '26-12-01' },
    { ...base, date: '２０２６-１２-０１' },
    { ...base, date: Date.parse('2026-12-01T00:00:00+09:00') },
    { ...base, date: Math.floor(Date.parse('2026-12-01T00:00:00+09:00') / 1000) },
    { ...base, memo: '계약금.' }, { ...base, memo: '(계약금)' },
    { ...base, memo: '계약금 입금' }, { ...base, memo: '계약금입금' }]) {
    const m = M({ id: 'c1', title: 'A', paymentsLog: [base] },
      { id: 'c1', title: 'A', paymentsLog: [v] });
    ok(paidOf(m) === 100, `날짜·메모 표기 이중합산 방지 ${JSON.stringify(v)}`);
  }
  // 다른 날짜·다른 메모 입금은 그대로 둘 다 남는다
  const distinct = M({ id: 'c1', title: 'A', paymentsLog: [base] },
    { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: NEW, memo: '잔금' }] });
  ok(paidOf(distinct) === 200, '다른 입금 보존');
}

// 5. 삭제 표시 모양·개수·목록명 — 병합·정화 같은 판정
{
  const other = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
  for (const t of ['p1', 'paymentsLog:p1', { p1: true },
    [{ id: 'p1', at: NEW }],
    { deleted: [{ list: 'paymentsLog', id: 'p1', at: NEW }] },
    [[{ list: 'paymentsLog', id: 'p1', at: NEW }]],
    [{ list: 'payLog', id: 'p1', at: NEW }],
    [{ list: 'incomes', id: 'p1', at: NEW }]]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }], deletedRecords: t };
    ok(paidOf(M(c, other)) === 0, `삭제 표시 모양 병합 ${JSON.stringify(t)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 표시 모양 정화 ${JSON.stringify(t)}`);
  }
  for (const ln of ['payLog', 'pay', 'incomes']) {
    ok(canonRecordList(ln) === 'paymentsLog', `목록명 ${ln}`);
  }
  for (const cnt of ['두개', '두 건', '셋', '전부', '모두', 'two', 'all']) {
    const c = { id: 'c1', title: 'A',
      paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 200 }],
      deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: NEW, count: cnt }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [] })) === 0,
      `삭제 개수 표기 ${cnt}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 개수 표기 정화 ${cnt}`);
  }
  // 삭제 뜻만 든 다른 정보는 정화에서 버리지 않는다 (902 회귀 유지)
  const di = sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [{ id: 'p1', amount: 100 }], deletedInfo: { by: '김', reason: '중복' } });
  ok(di.deletedInfo?.by === '김' && paidOf(di) === 100, 'deletedInfo 보존');
}

// 6. 정화 — 2자리 연도 입금일·예스 완료 표기
{
  const dotted = sanitizeStoredCase({ id: 'c1', title: 'A',
    paymentsLog: [{ id: 'p1', amount: 100, date: '26-12-01' }] });
  ok(dotted.paymentsLog[0]?.date === '2026-12-01', '2자리 연도 입금일 보존');
  const c = sanitizeStoredCase({ id: 'c1', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: '예스' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '예스' }] });
  ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, '예스 완료 표기 참 복구');
}

// 7. 현장 삭제 기록 — 겹친 배열·공백 구분·2자리 연도
{
  for (const del of [[[{ id: 'c9', at: NEW }]], [`c9 ${NEW}`],
    [{ id: 'c9', at: '26-12-10' }]]) {
    const out = sanitizeDeletedCases(del);
    ok(out[0]?.id === 'c9' && out[0]?.at === NEW,
      `현장 삭제 기록 정화 ${JSON.stringify(del)} -> ${JSON.stringify(out)}`);
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${JSON.stringify(del)}`);
  }
}

// 8. 빈값 덮어쓰기 보존 — 최신 본의 빈 칸·빈 목록·해제 표시가 돈을 지우지 않는다
{
  const cur = { id: 'c1', title: '현장A', clientName: '김철수', location: '안동',
    memo: '중요메모', updatedAt: OLD,
    paymentsLog: [{ id: 'p1', amount: 100, date: OLD }],
    extraLines: [{ id: 'e1', name: '추가', amount: 10, agreed: true }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }],
    photos: ['https://x/a.jpg'], gates: { deposit: true } };
  const inc = { id: 'c1', title: '', clientName: '', location: '', memo: '',
    updatedAt: NEW, paymentsLog: [], extraLines: [], crewLog: [], photos: [],
    gates: { deposit: false } };
  const m = M(cur, inc);
  ok(m.title === '현장A' && m.clientName === '김철수' && m.location === '안동'
    && m.memo === '중요메모' && paidOf(m) === 100 && m.extraLines.length === 1
    && m.photos.length === 1 && m.gates.deposit === true,
  '빈값 덮어쓰기 보존');
}

console.log(`round912 저장·병합 축 ${n}개 통과`);
