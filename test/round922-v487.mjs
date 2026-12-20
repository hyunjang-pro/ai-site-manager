// 전수 40차 저장·병합 축 회귀: 비밀 키 인코딩/목록/배열/정보/값 접미사
// (tokenHex·tokenList·keyArray·seedJson·cardInfo·certValue·mfaValue·
// fingerprintValue·tokenA1·토큰12·토큰목록·카드정보·값토큰), 메모 표지
// (password is:/: is·괄호/마크다운 표지·구분자·역순 1234 비밀번호·
// 값/value 끼임·출입번호/현관번호·gate code), 기록 래퍼(payload/content/
// detail/info/fields/recordData·{items:[...]}), 기록 id 칸 변형
// (recordId/paymentId/_id/아이디), 입금 칸 변형(amountMan/금액·paidDate·
// note/메모), 메모 어미·띄어쓰기·年月日 날짜 이중합산, 삭제 표시
// (paymentId/_id·| / 공백 @ 구분자·쉼표 목록·{p1:{at}}·{deletedIds:[...]}·
// {record:{...}} 래퍼·x2/both/둘다/Ⅱ 개수), 현장 삭제 기록(_id·/ @
// 구분자·{deleted:[...]}·record 래퍼), 사진 path/link/file 붕괴,
// 정화 맞음 표기, 정상 보존 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, sanitizeDeletedCases} from '../src/lib/backup.js';
import { applyMerge} from '../src/lib/merge.js';
import { sanitizeStoredCase} from '../src/lib/storage.js';
import { paidOf} from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1;};
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 — 인코딩·목록·배열·정보·값 접미사와 한글 변형
{
const secretKeys = ['tokenHex', 'tokenB64', 'tokenEncoded', 'tokenCipher',
'tokenEncrypted', 'tokenPlain', 'tokenPlaintext', 'keyHex', 'keyEncoded',
'authHex', 'codeHex', 'pinHex', 'cardHex', 'walletHex', 'seedHex',
'certHex', 'signatureHex',
'tokenList', 'tokensList', 'keyList', 'keysList', 'cardList', 'cardsList',
'walletList', 'walletsList', 'seedList', 'seedsList',
'tokenArray', 'keyArray', 'authArray', 'codeArray', 'cardArray',
'walletArray', 'seedArray', 'tokenSet', 'keySet', 'tokenMap',
'tokenObject', 'keyObject', 'tokenJson', 'keyJson', 'authJson',
'codeJson', 'walletJson', 'seedJson', 'cardJson', 'tokenXml',
'cardInfo', 'walletInfo', 'seedInfo', 'certInfo', 'signatureInfo',
'licenseInfo', 'cardText', 'walletText', 'seedText', 'certText',
'signatureText', 'licenseText', 'bankText', 'bizText',
'cardValue', 'certValue', 'signatureValue', 'licenseValue',
'serialValue', 'seedValue', 'recoveryValue', 'webhookValue',
'hmacValue', 'mfaValue', '2faValue', 'twoFactorValue',
'fingerprintValue', 'biometricValue',
'tokenA1', 'token1A', 'authA1', 'keyA1', 'auth_a1',
'토큰12', '핀12', '카드12', '토큰문자', '토큰글자', '핀문자', '비밀문자',
'인증문자', '카드문자', '토큰목록', '카드목록', '키목록', '비밀목록',
'토큰배열', '토큰객체', '토큰정보', '카드정보', '비밀정보', '인증정보',
'핀정보', '금고정보', '키정보', '토큰원문', '카드원본', '토큰평문',
'토큰인코딩', '토큰해시', '키해시', '토큰서명', '값토큰',
'토큰값들', '카드들', '토큰들', '핀들', '키들', '비밀들', '인증들',
'토큰셋', '토큰맵'];
for (const k of secretKeys) {
const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123'});
ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
ok(backupHasSecrets({ [k]: 'SECRETVALUE123'}) === true, `비밀 키 검사 ${k}`);
}
const normalKeys = ['tokenListName', 'passwordListName', 'keyListName',
'tokenArrayLength', 'secretObjectName', 'cardInfoName', 'tokenHexColor',
'keyHexColor', 'cardListCount', 'walletListCount', 'passwordPolicy',
'statusCodeValue', 'publicKeyData', 'publicKeyList', 'sortKeyList',
'productCodeList', 'mfaEnabled', 'fingerprintName',
'토큰목록이름', '카드정보이름', '계좌정보이름'];
for (const k of normalKeys) {
const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE'});
ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
}
}

// 2. 메모 표지 — is:/: is·괄호/마크다운·구분자·역순·값 끼임·번호 표지
{
const secretTexts = ['password is: 1234', '비밀번호는: 1234',
'password: is 1234', '\u3010비밀번호\u3011 1234', '〈비밀번호〉 1234',
'「비밀번호」 1234', '**password** 1234', '__password__ 1234',
'password - 1234', 'password — 1234', 'password -> 1234',
'password >> 1234', 'password | 1234', '비밀번호 - 1234',
'비밀번호 -> 1234',
'1234 is the password', '1234 비밀번호', '1234가 비밀번호',
'1234 (비밀번호)', '1234 - 비밀번호', '1234 비밀번호입니다',
'11012345678 계좌번호', '1234567812345678 카드번호',
'token value alpha12345', 'password value 1234', '비밀번호 값 1234',
'토큰 값 alpha12345', '계좌번호 값 11012345678', '인증번호 값 123456',
'핀 값 1234', 'pin value 1234', 'auth code value 123456',
'gate code 1234', '출입번호 1234', '현관번호 1234', '공동현관번호 1234',
'도어락번호 1234', '키패드번호 1234', '금고코드 1234',
'계좌 값 11012345678', '카드 값 1234567812345678', '비밀 값 alpha12345',
'인증 값 123456', '보안 값 1234', '현관 값 1234', '금고 값 1234',
'password 값 1234', 'token 값 alpha12345',
'account value 11012345678', 'card value 1234567812345678',
'secret value alpha12345', 'auth value alpha12345',
'code value 123456', 'key value alpha12345',
'wallet value alpha12345', 'seed value alpha12345'];
for (const t of secretTexts) {
const r = redactSecretsInText(t);
ok(r!== t && r.includes('[백업에서 지움]') &&!r.includes('1234')
&&!r.includes('alpha') &&!r.includes('11012345678'),
`메모 비밀 가림: ${t} -> ${r}`);
}
const normalTexts = ['password policy 안내', 'password value 안내',
'token value 상승', '카드 값 할인', '계좌 값 확인', '토큰 값 상승',
'비밀번호 변경 안내', '카드번호 안내', 'door code 안내',
'gate code 안내', 'status code 200'];
for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 기록 래퍼·id 칸·입금 칸 변형 — 소실·이중합산 방지
{
for (const wrap of ['payload', 'content', 'body', 'detail', 'details',
'info', 'meta', 'object', 'doc', 'document', 'fields', 'props',
'attributes', 'recordData', 'paymentData']) {
const log = [{ [wrap]: { id: 'p1', amount: 100, date: OLD}}];
ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log},
{ id: 'c1', title: 'A', paymentsLog: []})) === 100, `기록 래퍼 병합 ${wrap}`);
ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: log})) === 100,
`기록 래퍼 정화 ${wrap}`);
}
for (const log of [[{ items: [{ id: 'p1', amount: 100}]}],
[{ rows: [{ id: 'p1', amount: 100}]}]]) {
ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log},
{ id: 'c1', title: 'A', paymentsLog: []})) === 100,
`배열 래퍼 병합 ${JSON.stringify(log)}`);
}
const base = { id: 'p1', amount: 100, date: OLD, memo: '계약금'};
for (const v of [{ recordId: 'p1', amount: 100, date: OLD, memo: '계약금'},
{ paymentId: 'p1', amount: 100, date: OLD, memo: '계약금'},
{ key: 'p1', amount: 100, date: OLD, memo: '계약금'},
{ uid: 'p1', amount: 100, date: OLD, memo: '계약금'},
{ uuid: 'p1', amount: 100, date: OLD, memo: '계약금'},
{ _id: 'p1', amount: 100, date: OLD, memo: '계약금'},
{ 아이디: 'p1', amount: 100, date: OLD, memo: '계약금'}]) {
const m = M({ id: 'c1', title: 'A', paymentsLog: [base]},
{ id: 'c1', title: 'A', paymentsLog: [v]});
ok(paidOf(m) === 100, `id 칸 변형 이중합산 방지 ${JSON.stringify(v)}`);
}
for (const v of [{ id: 'p1', amountMan: 100, date: OLD, memo: '계약금'},
{ id: 'p1', value: 100, date: OLD, memo: '계약금'},
{ id: 'p1', money: 100, date: OLD, memo: '계약금'},
{ id: 'p1', 금액: 100, date: OLD, memo: '계약금'},
{ id: 'p1', amount: 100, paidDate: OLD, memo: '계약금'},
{ id: 'p1', amount: 100, 날짜: OLD, memo: '계약금'},
{ id: 'p1', amount: 100, date: OLD, note: '계약금'},
{ id: 'p1', amount: 100, date: OLD, 메모: '계약금'}]) {
ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v]})) === 100,
`입금 칸 변형 정화 ${JSON.stringify(v)}`);
const m = M({ id: 'c1', title: 'A', paymentsLog: [base]},
{ id: 'c1', title: 'A', paymentsLog: [v]});
ok(paidOf(m) === 100, `입금 칸 변형 병합 ${JSON.stringify(v)}`);
}
// 메모 어미·띄어쓰기·구두점, 年月日 날짜 표기 이중합산 방지
const nb = { amount: 100, date: OLD, memo: '계약금'};
for (const memo of ['계약금 입니다', '계약금이에요', '계약 금', '계약금-',
'계약금_', '계약금/', '계약금:', '계약금;', '계약금입니다', '계약금예요',
'계약금요']) {
const m = M({ id: 'c1', title: 'A', paymentsLog: [nb]},
{ id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: OLD, memo}]});
ok(paidOf(m) === 100, `메모 표기 이중합산 방지 ${memo}`);
}
const mDate = M({ id: 'c1', title: 'A', paymentsLog: [nb]},
{ id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: '２０２６年１２月１日', memo: '계약금'}]});
ok(paidOf(mDate) === 100, '年月日 날짜 이중합산 방지');
// 다른 메모·다른 날짜 입금은 그대로 둘 다 남는다
const distinct = M({ id: 'c1', title: 'A', paymentsLog: [nb]},
{ id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: NEW, memo: '잔금'}]});
ok(paidOf(distinct) === 200, '다른 입금 보존');
}

// 4. 삭제 표시 — id 칸·구분자·맵·래퍼·개수 표기
{
const other = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100}]};
for (const t of [[{ list: 'paymentsLog', paymentId: 'p1', at: NEW}],
[{ list: 'paymentsLog', _id: 'p1', at: NEW}],
['paymentsLog|p1'], ['paymentsLog/p1'], ['paymentsLog p1'],
['p1@paymentsLog'], { p1: { at: NEW}}, { deletedIds: ['p1']},
{ ids: ['p1']}, [{ record: { list: 'paymentsLog', id: 'p1', at: NEW}}],
'p1, p2', 'paymentsLog:p1,p2']) {
const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100}], deletedRecords: t};
ok(paidOf(M(c, other)) === 0, `삭제 표시 모양 병합 ${JSON.stringify(t)}`);
ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 표시 모양 정화 ${JSON.stringify(t)}`);
}
for (const cnt of ['x2', '*2', '+2', 'both', '둘다', '쌍', 'pair', 'Ⅱ']) {
const c = { id: 'c1', title: 'A',
paymentsLog: [{ id: 'p1', amount: 100}, { id: 'p1', amount: 200}],
deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: NEW, count: cnt}]};
ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: []})) === 0,
`삭제 개수 표기 ${cnt}`);
ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 개수 표기 정화 ${cnt}`);
}
}

// 5. 현장 삭제 기록 — _id·구분자·래퍼
{
for (const del of [[{ _id: 'c9', at: NEW}], [`c9/${NEW}`], [`c9@${NEW}`],
{ deleted: ['c9']}, [{ record: { id: 'c9', at: NEW}}]]) {
const out = sanitizeDeletedCases(del);
ok(out[0]?.id === 'c9', `현장 삭제 기록 정화 ${JSON.stringify(del)} -> ${JSON.stringify(out)}`);
ok(applyMerge([{ id: 'c9', title: 'A'}], [], {}, { deletedThere: del}).length === 0,
`현장 삭제 전파 ${JSON.stringify(del)}`);
}
}

// 6. 사진 path/link/file 붕괴 방지·정화 맞음 표기
{
for (const [a, b] of [[{ path: 'https://x/a.jpg'}, { path: 'https://x/b.jpg'}],
[{ link: 'https://x/a.jpg'}, { link: 'https://x/b.jpg'}],
[{ file: 'a.jpg'}, { file: 'b.jpg'}]]) {
const m = M({ id: 'c1', title: 'A', photos: [a]},
{ id: 'c1', title: 'A', photos: [b]});
ok((m.photos || []).length === 2, `서로 다른 사진 보존 ${JSON.stringify([a, b])}`);
}
const c = sanitizeStoredCase({ id: 'c1', title: 'A',
extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: '맞음'}],
crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '맞아요'}]});
ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, '맞음 완료 표기 참 복구');
}

console.log(`round922 저장·병합 축 ${n}개 통과`);
