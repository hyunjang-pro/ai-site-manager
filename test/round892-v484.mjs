// 전수 37차 저장·병합 축 회귀: 비밀 표지 접미사(value/text/data/info/hash)·
// 약어(cred/authn)·생년월일·차량번호·단독 표지 키와 메모 값, 삭제 표시
// 목록명(수령·결제·합의·*사진·*입금·영문 기본형)과 컨테이너·칸 이름
// 변형, 오래된 본의 게이트 부분 해제 채움, 선택값 동의어, 완료 표기
// (yep/verified/정산/서명·취소됨/해야함 부정).
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, sanitizeDeletedCases } from '../src/lib/backup.js';
import { applyMerge, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 — 접미사·약어·생년월일·차량·단독 표지 일반화
{
  const secretKeys = ['codeValue', 'authText', 'tokenText', 'tokenData', 'tokenInfo',
    'authData', 'authInfo', 'keyData', 'keyInfo', 'keyHash', 'cred', 'creds',
    'userCred', 'loginCred', 'credValue', 'authn', 'authz', 'passHash',
    'tokenHash', 'authHash', 'dob', 'dateOfBirth', 'birthDate', 'birthdate',
    '생년월일', '차량번호', '번호판', '외국인번호', '인증서', '간편인증', '핀',
    '열쇠', '자물쇠', '신분증', '보험증', '등록증', '면허', '금고', '사물함',
    '택배함', '우편함', '인터폰', '차키', 'vault', 'safe',
    'keypad', 'keybox', 'lockbox', 'safebox', 'driverNumber', 'vehicleNumber',
    'plateNumber', 'vin', 'vinNumber', 'imei', 'imeiNumber', 'hintAnswer'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['orderNumber', 'customerNumber', 'gateCode2', 'statusCode',
    'statusCodeValue', 'productCode', 'publicKey', 'publicKeyData', 'sortKey',
    'regionKey', 'tokenCount', 'passwordChangedAt', 'sessionCount',
    'cookieConsent', 'cardName', 'bankName', 'accountantName', 'secretaryName',
    'keyboard', 'monkey', 'compass', 'hallPass', 'vaultName', 'keyName',
    'codeName', 'tokenName', '열쇠이름', '금고위치', '카드이름', '현관문종류',
    '차량종류', '현관', '현관문', '생일', 'birthday', 'modelNumber', 'deviceName', 'address'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — 단독 표지 숫자·영문 약어·차량번호·생년월일
{
  const secretTexts = ['핀 1234', '자물쇠 1234', '신분증 12345678',
    '보험증 12345678', '등록증 12345678', '면허 12345678', '카드 1234',
    '인증 123456', '보안 123456', '현관 1234', 'vault 1234', 'safe 1234',
    'lock 1234', 'keypad 1234', 'alarm 1234', 'wifi abc12345', 'door 1234',
    'gate 1234', 'entrance 1234', 'keybox 1234', 'lockbox 1234',
    'cred abc123456', 'credentials abc123456', 'auth abc123456',
    'jwt abc123456', 'ssn 123-45-6789', 'passport M12345678',
    'license number 12345678', 'driver license 12345678',
    '차량번호 12가3456', '번호판 12가3456', '생년월일 1990-01-01',
    'date of birth 1990-01-01', 'dob 1990-01-01', '인증서 abc123456',
    '간편인증 123456', '휴대폰인증 123456', '본인인증 123456',
    '이메일인증 123456', '문자인증 123456', 'imei 123456789012345'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['status code 200', 'zip code 12345', '현관 1234호',
    '금고 1234만원', '카드 1234원', '인증 123456원', '보안 점검 완료',
    '현관문 교체', '열쇠 교체 완료', '자물쇠 교체', '신분증 확인 완료',
    '보험증 확인', '면허 확인', '생일 12월 1일', 'gate open', 'door closed',
    'safe area', 'lock installed', 'wifi 설치 완료', 'alarm 점검',
    'keypad 교체', 'vault 공사', '카드 결제 완료', '인증 완료', '보안 점검',
    '핀 조명 설치', '생년월일 확인 완료', 'auth completed'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 삭제 표시 목록명 — 수령·결제·합의·*사진·*입금·영문 기본형
{
  const lists = [['입금완료', 'paymentsLog'], ['입금확인', 'paymentsLog'],
    ['수령', 'paymentsLog'], ['수령기록', 'paymentsLog'], ['받은돈', 'paymentsLog'],
    ['결제', 'paymentsLog'], ['결제기록', 'paymentsLog'], ['송금완료', 'paymentsLog'],
    ['이체완료', 'paymentsLog'], ['정산완료', 'paymentsLog'],
    ['현금수령', 'paymentsLog'], ['카드결제', 'paymentsLog'],
    ['계좌이체', 'paymentsLog'], ['무통장입금', 'paymentsLog'],
    ['추가비용', 'extraLines'], ['추가금액', 'extraLines'], ['추가요금', 'extraLines'],
    ['합의', 'extraLines'], ['합의기록', 'extraLines'], ['합의금', 'extraLines'],
    ['변경사항', 'changeLogs'], ['수정기록', 'changeLogs'],
    ['작업사진', 'photos'], ['통화기록', 'contactLog'], ['문자기록', 'contactLog'],
    ['하자처리', 'defectLog'], ['근로자', 'crewLog'], ['작업자', 'crewLog'],
    ['장비사용', 'equipmentLog'], ['옵션', 'optionLog'], ['작업일지', 'diaryLog'],
    ['체크리스트', 'customChecklist'], ['paidRecords', 'paymentsLog'],
    ['receipts', 'paymentsLog'], ['receipt', 'paymentsLog'], ['income', 'paymentsLog'],
    ['extraCharges', 'extraLines'], ['agreedLines', 'extraLines'],
    ['changes', 'changeLogs'], ['quotes', 'quoteVersions'], ['contacts', 'contactLog'],
    ['defects', 'defectLog'], ['workers', 'crewLog'], ['equipment', 'equipmentLog'],
    ['returns', 'materialReturns'], ['vehicles', 'vehicleLog'], ['options', 'optionLog'],
    ['visits', 'visitLog'], ['stock', 'stockLog'], ['diary', 'diaryLog'],
    ['docs', 'docLog'], ['documents', 'docLog'], ['keys', 'keyLog'],
    ['complaints', 'complaintLog'], ['partners', 'partnerLog'],
    ['deliveries', 'deliveryLog'], ['referrals', 'referralLog'],
    ['checklist', 'customChecklist'], ['journal', 'editJournal'], ['delays', 'delayLog']];
  for (const [name, want] of lists) ok(canonRecordList(name) === want, `${name} -> ${want}`);
}

// 4. 삭제 표시 컨테이너·칸 이름 변형 (병합·정화 모두)
{
  const other = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
  const tombs = [
    { category: 'paymentsLog', id: 'p1', at: NEW },
    { group: 'paymentsLog', id: 'p1', at: NEW },
    { table: 'paymentsLog', id: 'p1', at: NEW },
    { collection: 'paymentsLog', id: 'p1', at: NEW },
    { target: 'paymentsLog', id: 'p1', at: NEW },
    { recordType: 'paymentsLog', id: 'p1', at: NEW },
    { listName: 'paymentsLog', id: 'p1', at: NEW },
    { recordList: 'paymentsLog', id: 'p1', at: NEW },
    { 목록: 'paymentsLog', id: 'p1', at: NEW },
    { 종류: 'paymentsLog', id: 'p1', at: NEW },
    { list: 'paymentsLog', record_id: 'p1', at: NEW },
    { list: 'paymentsLog', itemId: 'p1', at: NEW },
    { list: 'paymentsLog', rowId: 'p1', at: NEW },
    { list: 'paymentsLog', targetId: 'p1', at: NEW },
    { list: 'paymentsLog', uid: 'p1', at: NEW },
    { list: 'paymentsLog', uuid: 'p1', at: NEW },
    { list: 'paymentsLog', 아이디: 'p1', at: NEW },
  ];
  for (const tomb of tombs) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }], deletedRecords: [tomb] };
    ok(paidOf(M(c, other)) === 0, `삭제 표시 칸 변형 병합 ${JSON.stringify(tomb)}`);
    ok(sanitizeStoredCase(c).paymentsLog.length === 0, `삭제 표시 칸 변형 정화 ${JSON.stringify(tomb)}`);
  }
  for (const k of ['tombstones', 'deletedItems', 'removedRecords', 'deletedList', '삭제기록', '지운기록']) {
    const c = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      [k]: [{ list: 'paymentsLog', id: 'p1', at: NEW }] };
    ok(paidOf(M(c, other)) === 0, `삭제 표시 컨테이너 병합 ${k}`);
    const s = sanitizeStoredCase(c);
    ok(s.paymentsLog.length === 0 && !(k in s), `삭제 표시 컨테이너 정화 ${k}`);
  }
  // 삭제일 칸 변형: 삭제 뒤 재기록(날짜 늦은 입금)은 살아야 한다
  for (const atKey of ['time', 'timestamp', 'date', 'deleted_date', 'ts', '삭제일']) {
    const c = { id: 'c1', title: 'A',
      paymentsLog: [{ id: 'p1', amount: 100, date: NEW }],
      deletedRecords: [{ list: 'paymentsLog', id: 'p1', [atKey]: OLD }] };
    ok(paidOf(M(c, { id: 'c1', title: 'A', paymentsLog: [] })) === 100,
      `삭제일 칸 변형 재기록 보존 ${atKey}`);
  }
  // 현장 삭제 기록 caseId·삭제일 변형
  ok(sanitizeDeletedCases([{ caseId: 'c1', removedAt: NEW }])[0]?.at === NEW, 'caseId 삭제 기록');
  ok(applyMerge([{ id: 'c9', title: 'A' }], [], {}, { deletedThere: [{ caseId: 'c9', date: NEW }] }).length === 0,
    'caseId 삭제 전파');
}

// 5. 게이트 부분 해제 맵 — 오래된 본이면 최신 본 체크 채움, 명시/최신 해제는 존중
{
  const older = { id: 'c1', title: 'A', updatedAt: OLD, gates: { deposit: false } };
  const newer = { id: 'c1', title: 'A', updatedAt: NEW, gates: { deposit: true } };
  ok(M(older, newer).gates.deposit === true, '오래된 본 게이트 부분 해제 채움');
  ok(M(older, newer, { c1: 'current' }).gates.deposit === false, '명시 선택 게이트 해제 존중');
  const newerOff = { ...older, updatedAt: NEW };
  const olderOn = { ...newer, updatedAt: OLD };
  ok(M(newerOff, olderOn).gates.deposit === false, '최신 본 게이트 해제 존중');
  const noTimeOff = { id: 'c1', title: 'A', gates: { deposit: false } };
  const noTimeOn = { id: 'c1', title: 'A', gates: { deposit: true } };
  ok(M(noTimeOff, noTimeOn).gates.deposit === false, '시각 없는 게이트 해제 존중');
}

// 6. 선택값 동의어
{
  for (const ch of ['other', 'theirs', 'remote', 'new', 'inc', '들어온쪽', '다른쪽', '다른폰', '새것']) {
    const m = M({ id: 'c1', title: '현재', updatedAt: OLD },
      { id: 'c1', title: '들어온', updatedAt: NEW }, { c1: ch });
    ok(m.title === '들어온', `선택 동의어 incoming ${ch}`);
  }
  for (const ch of ['this', 'mine', 'local', '현재', '이폰', '이쪽']) {
    const m = M({ id: 'c1', title: '현재', updatedAt: OLD },
      { id: 'c1', title: '들어온', updatedAt: NEW }, { c1: ch });
    ok(m.title === '현재', `선택 동의어 current ${ch}`);
  }
}

// 7. 정화 완료 표기 — yep/verified/정산/서명·숫자 표기, 취소됨/해야함 부정
{
  for (const v of ['yep', 'yeah', 'okay', 'verified', '●', 'v', 'V', '참', '긍정',
    '승낙', '허락', '가능', '정산', '서명', '처리', '1.0', '01', '+1']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['취소됨', '취소함', '반려됨', '거절함', '해야함', '해야됨',
    '미정산', '미서명', '0.0', '00']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === false && c.crewLog[0].paid === false, `미완료 표기 거짓 복구 ${v}`);
  }
}

console.log(`round892 저장·병합 축 ${n}개 통과`);
