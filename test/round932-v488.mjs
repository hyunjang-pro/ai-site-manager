// 전수 41차 저장·병합 축 회귀: 비밀 키 접미사 일반화(tokenDigest·keyId·
// tokenLink·shareLink·tokenFile·tokenRef·digest 단독·*토큰/*카드/*시크릿/
// *패스워드/*비밀/*인증 한글 접미사·회사키/앱키·토큰데이터/토큰해시값),
// 메모 표지(시크릿·*토큰·역순 영문·1234: 비밀번호·괄호 계좌값·URL pw·
// 열쇠 이모지·토큰해시), 기록 래퍼 일반화(result/snapshot/원본/기록·
// values/children/목록·이름 모르는 단일 래퍼), 기록 id 칸(ref/docId/
// keyId/guid/번호/코드 등), 입금 칸(amt/sum/total/입금액/paidAmount·
// paidOn/receivedDate·desc/내용), 메모 어미·괄호·수단 표기, 날짜 표기
// (12/1/2026·Dec 1 2026·epoch 문자열·26년), 삭제 표시(targetList·
// #/>/->/=/괄호 구분자·날짜 접미사·garbage/bin 컨테이너·개수 칸),
// 현장 삭제(#/= /괄호 날짜·caseKey/현장키·removed/trash 래퍼),
// 사진 preview/original/blob/content 붕괴, 빈값 덮어쓰기, 정상 보존 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, sanitizeDeletedCases } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 — 해시/식별자/링크/파일/참조 접미사와 한글 접미사 일반화
{
  const secretKeys = ['tokenDigest', 'tokenChecksum', 'keyDigest', 'authDigest',
    'codeDigest', 'cardDigest', 'walletDigest', 'seedDigest', 'certDigest',
    'signatureDigest', 'tokenLetters', 'keyLetters', 'codeLetters', 'cardLetters',
    'tokenPair', 'authPair', 'codePair', 'cardPair', 'walletPair',
    'tokenFile', 'tokenPath', 'authFile', 'authPath', 'codeFile', 'cardFile',
    'walletFile', 'seedFile', 'tokenLink', 'tokenUrl', 'authLink', 'authUrl',
    'codeLink', 'cardLink', 'walletLink', 'seedLink', 'shareLink', 'inviteLink',
    'loginLink', 'resetLink', 'keyId', 'codeId', 'pinId', 'cardId', 'walletId',
    'seedId', 'certId', 'signatureId', 'licenseId', 'serialId',
    'tokenRef', 'keyRef', 'authRef', 'codeRef', 'cardRef', 'walletRef',
    'seedRef', 'certRef', 'tokenHandle', 'keyHandle', 'authHandle', 'codeHandle',
    'digest', 'checksum', 'tokenSalt', 'keySalt',
    '카드', '비밀', '인증', '보안', '출입', '패스워드', '시크릿',
    '액세스토큰', '리프레시토큰', '세션토큰', '인증토큰', '개인토큰', '회사토큰',
    '개인카드', '회사카드', '법인카드', '교통카드', '개인핀', '회사키', '앱키',
    '시크릿키', '패스워드값', '시크릿값', '토큰해시값', '토큰내용물',
    '토큰데이터', '카드데이터', '인증데이터', '비밀데이터', '키데이터',
    '토큰파일', '카드파일', '인증파일', '토큰링크', '인증링크', '카드링크', '토큰주소'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'ZZVALUE12345' });
    ok(!JSON.stringify(bk).includes('ZZVALUE12345'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'ZZVALUE12345' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['tokenDigestName', 'keyIdName', 'cardGame', '토큰경제',
    '토큰개수', '카드게임', '카드이름', '토큰이름', 'digestName', 'checksumName',
    'tokenLettersCount', 'shareLinkName', 'loginName', '카드종류', '인증상태',
    '보안점검', '현관', '현관문', '출입구', '크기', '단축키', '방향키', 'username', 'login'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — 시크릿/*토큰·역순 영문·콜론/괄호 역순·괄호 값·URL pw·이모지
{
  const secretTexts = ['시크릿 alpha12345', '액세스토큰 alpha12345',
    '인증토큰 alpha12345', '세션토큰 alpha12345', '개인토큰 alpha12345',
    '개인카드 1234567812345678', '송금계좌 11012345678',
    '11012345678 account number', '1234 door code', '1234 gate code',
    '1234 wifi password', 'alpha12345 token', 'alpha12345 secret',
    'https://x.test/?pw=1234', 'https://x.test/?cred=alpha12345',
    '🔑 1234', '계좌번호 (11012345678)', '카드번호 [1234567812345678]',
    '1234: 비밀번호', '(1234) 비밀번호', '1234 is my password',
    '토큰해시 alpha12345', '카드데이터 1234567812345678'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]') && !r.includes('1234')
      && !r.includes('alpha') && !r.includes('11012345678'),
    `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['password policy 안내', '비밀번호 변경 안내',
    '카드게임 1234점', '토큰 경제 기사', 'share link 안내', 'login page 안내',
    '카드 값 할인', '계좌 값 확인', '🔑 안내'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 기록 래퍼·id 칸·입금 칸 변형 — 소실·이중합산 방지
{
  for (const wrap of ['result', 'output', 'inner', 'wrapped', 'snapshot',
    'state', 'backup', 'ledger', '원본', '기록', '입금', 'paymentResult',
    'paymentSnapshot', 'paymentState', 'paymentObject', 'recordResult',
    'entryResult', 'dataObject', 'valueObject', 'unknownWrap']) {
    const log = [{ [wrap]: { id: 'p1', amount: 100, date: OLD } }];
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log },
      { id: 'c1', title: 'A', paymentsLog: [] })) === 100, `기록 래퍼 병합 ${wrap}`);
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: log })) === 100,
      `기록 래퍼 정화 ${wrap}`);
  }
  for (const wrap of ['values', 'elements', 'nodes', 'children', '목록',
    '기록들', 'payments', '입금목록']) {
    const log = [{ [wrap]: [{ id: 'p1', amount: 100, date: OLD }] }];
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: log },
      { id: 'c1', title: 'A', paymentsLog: [] })) === 100, `배열 래퍼 병합 ${wrap}`);
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: log })) === 100,
      `배열 래퍼 정화 ${wrap}`);
  }
  const base = { id: 'p1', amount: 100, date: OLD, memo: '계약금' };
  for (const f of ['ref', 'docId', 'keyId', 'recordKey', 'paymentKey',
    'entryKey', 'guid', 'sid', 'pk', 'seq', 'no', '번호', '식별자', '코드',
    'refId', 'targetId']) {
    const v = { [f]: 'p1', amount: 100, date: OLD, memo: '계약금' };
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100, `id 칸 변형 이중합산 방지 ${f}`);
  }
  for (const v of [{ id: 'p1', amt: 100, date: OLD, memo: '계약금' },
    { id: 'p1', sum: 100, date: OLD, memo: '계약금' },
    { id: 'p1', total: 100, date: OLD, memo: '계약금' },
    { id: 'p1', price: 100, date: OLD, memo: '계약금' },
    { id: 'p1', cost: 100, date: OLD, memo: '계약금' },
    { id: 'p1', 입금액: 100, date: OLD, memo: '계약금' },
    { id: 'p1', 수금액: 100, date: OLD, memo: '계약금' },
    { id: 'p1', 받은금액: 100, date: OLD, memo: '계약금' },
    { id: 'p1', paidAmount: 100, date: OLD, memo: '계약금' },
    { id: 'p1', amount: 100, paidOn: OLD, memo: '계약금' },
    { id: 'p1', amount: 100, receivedDate: OLD, memo: '계약금' },
    { id: 'p1', amount: 100, 입금일: OLD, memo: '계약금' },
    { id: 'p1', amount: 100, receivedAt: OLD, memo: '계약금' },
    { id: 'p1', amount: 100, at: OLD, memo: '계약금' },
    { id: 'p1', amount: 100, date: OLD, desc: '계약금' },
    { id: 'p1', amount: 100, date: OLD, description: '계약금' },
    { id: 'p1', amount: 100, date: OLD, 내용: '계약금' },
    { id: 'p1', amount: 100, date: OLD, 비고: '계약금' },
    { id: 'p1', amount: 100, date: OLD, remark: '계약금' }]) {
    ok(paidOf(sanitizeStoredCase({ id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
      `입금 칸 변형 정화 ${JSON.stringify(v)}`);
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [base] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
    `입금 칸 변형 병합 ${JSON.stringify(v)}`);
    // 한쪽에만 있는 변형 입금도 합계에 잡힌다
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [] },
      { id: 'c1', title: 'A', paymentsLog: [v] })) === 100,
    `입금 칸 변형 단독 병합 ${JSON.stringify(v)}`);
  }
  const nb = { amount: 100, date: OLD, memo: '계약금' };
  for (const memo of ['계약금(입금)', '계약금[입금]', '계약금-입금', '계약금/입금',
    '계약금·입금', '계약금 입금완료', '계약금 받았습니다', '계약금 수령했어요',
    '계약금 들어왔어요', '계약금 이체', '계약금 송금', '계약금 현금',
    '계약금으로', '계약금을', '계약금:입금', '계약금 입금했어요',
    '계약금 받았어요', '계약금 완료했어요']) {
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: OLD, memo }] })) === 100,
    `메모 표기 이중합산 방지 ${memo}`);
  }
  for (const date of ['2026-12-01T00:00:00+09:00', '12/1/2026', 'Dec 1, 2026',
    '1796050800000', '20261201', '26년 12월 1일']) {
    ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [nb] },
      { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date, memo: '계약금' }] })) === 100,
    `날짜 표기 이중합산 방지 ${date}`);
  }
  const distinct = M({ id: 'c1', title: 'A', paymentsLog: [nb] },
    { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: NEW, memo: '잔금' }] });
  ok(paidOf(distinct) === 200, '다른 입금 보존');
}

// 4. 삭제 표시 — targetList·구분자·컨테이너·개수 칸
{
  const other = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
  for (const t of [[{ list: 'paymentsLog', ref: 'p1', at: NEW }],
    [{ collection: 'paymentsLog', docId: 'p1', at: NEW }],
    [{ targetList: 'paymentsLog', target: 'p1', at: NEW }],
    [{ 목록명: 'paymentsLog', 삭제아이디: 'p1', at: NEW }],
    ['paymentsLog:p1@2026-12-10'], ['p1@2026-12-10'], ['paymentsLog#p1'],
    ['paymentsLog>p1'], ['paymentsLog->p1'], ['paymentsLog=p1'],
    ['paymentsLog(p1)'], ['[paymentsLog] p1'], ['p1 (paymentsLog)'],
    ['p1|paymentsLog'], ['paymentsLog::p1'], ['paymentsLog : p1'],
    ['paymentsLog#p1#2026-12-10'], ['p1#paymentsLog']]) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }], deletedRecords: t };
    ok(paidOf(M(c, other)) === 0, `삭제 표시 모양 병합 ${JSON.stringify(t)}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 표시 모양 정화 ${JSON.stringify(t)}`);
  }
  for (const cont of ['deletedPayments', 'garbage', 'bin', 'recycleBin',
    '삭제함', '지운것', 'tombstoneList', 'removedItems', '휴지통목록']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      [cont]: [{ list: 'paymentsLog', id: 'p1', at: NEW }] };
    ok(paidOf(M(c, other)) === 0, `삭제 컨테이너 병합 ${cont}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 컨테이너 정화 ${cont}`);
  }
  for (const cf of ['deletedCopies', 'removeCount', '개수', '수량', 'times', '삭제개수']) {
    const c = { id: 'c1', title: 'A',
      paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p1', amount: 200 }],
      deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: NEW, [cf]: 2 }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [] })) === 0, `삭제 개수 칸 ${cf}`);
    ok(paidOf(sanitizeStoredCase(c)) === 0, `삭제 개수 칸 정화 ${cf}`);
  }
}

// 5. 현장 삭제 기록 — 구분자·id 칸·래퍼
{
  for (const del of [[`c9#${NEW}`], [`c9=${NEW}`], [`c9 (${NEW})`],
    [{ caseKey: 'c9', at: NEW }], [{ 현장키: 'c9', at: NEW }],
    [{ deletedCaseId: 'c9', at: NEW }], { removed: ['c9'] }, { trash: ['c9'] },
    { 휴지통: ['c9'] }, { c9: true }, [{ caseRef: 'c9', at: NEW }],
    [{ ref: 'c9', at: NEW }]]) {
    const out = sanitizeDeletedCases(del);
    ok(out[0]?.id === 'c9', `현장 삭제 기록 정화 ${JSON.stringify(del)} -> ${JSON.stringify(out)}`);
    ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: del }).length === 0,
      `현장 삭제 전파 ${JSON.stringify(del)}`);
  }
}

// 6. 사진 칸 붕괴 방지·빈값 덮어쓰기 방지
{
  for (const f of ['preview', 'original', 'full', 'large', 'blob', 'content',
    'location', '주소', '파일명', 'thumb', 'picture', 'img']) {
    const m = M({ id: 'c1', title: 'A', photos: [{ [f]: 'https://x/a.jpg' }] },
      { id: 'c1', title: 'A', photos: [{ [f]: 'https://x/b.jpg' }] });
    ok((m.photos || []).length === 2, `서로 다른 사진 보존 ${f}`);
  }
  const m = M({ id: 'c1', title: 'A현장', clientPhone: '010-1111-2222',
    calledPrice: 500, notes: '메모', paymentsLog: [{ id: 'p1', amount: 100, date: OLD, memo: '계약금' }] },
  { id: 'c1', title: '', clientPhone: '', calledPrice: 0, notes: '', paymentsLog: [] });
  ok(m.title === 'A현장' && m.clientPhone && m.calledPrice === 500
    && paidOf(m) === 100, '빈값 덮어쓰기 방지');
}

console.log(`round932 저장·병합 축 ${n}개 통과`);
