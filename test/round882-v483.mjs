// 전수 36차 저장·병합 축 회귀: 멤버십·적립·보험증/등록증 번호와
// member·voter·security·bank 번호, session/cookie 대입·auth header·
// seed phrase·카드류 번호 표지·금고류 단독 숫자, 규모 추정 표시
// 채움·기록 판정, 돈 접두 입금·지급/입고/첨부 접미사 목록명,
// 끝냈어요·영문 과거형 완료 표기와 waiting류 미완료 표기.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 멤버십·적립·증 낀 번호, member·voter·security·bank 번호 키 일반화
{
  const secretKeys = ['memberNumber', 'memberId', 'voterId', 'voterNumber',
    'securityNumber', 'bankNumber', '멤버십번호', '적립번호', '멤버십코드',
    '적립코드', '건강보험증번호', '의료보험증번호', '주민등록증번호',
    '운전면허증번호'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['cardHolder', 'cardName', 'bankName', 'orderNumber',
    'customerNumber', '고객번호', '계약번호', '주문번호', '송장번호'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — 멤버십·보험증·카드류·session/cookie·금고류 단독 숫자
{
  const secretTexts = ['멤버십번호 12345678', '적립번호 12345678',
    '건강보험증번호 12345678', '의료보험증번호 12345678',
    '주민등록증번호 12345678', 'member number 12345678', 'member id 12345678',
    'voter id 12345678', 'debit card number 12345678', 'gift card 12345678',
    'insurance card number 12345678', 'health card number 12345678',
    'session id abc123456', 'sessionId: abc123456', 'session=abc123456',
    'auth header abc123456', 'seed phrase abc123456',
    'recovery phrase abc123456', '금고 1234', '사물함 1234', '택배함 1234',
    '우편함 1234', '인터폰 1234'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['status code 200', 'zip code 12345', 'error code 500',
    'order number 12345678', 'ticket number 12345678', '계약번호 12345678',
    '고객번호 12345678', '금고 1234만원', '사물함 1234호', '택배함 3층',
    '상가 실측', '다락 정리', 'sessionCount=5', 'cookie: chocolate chip'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 규모 추정·미확인·미정 표시 채움 (명시 선택·최신 본 비움은 존중)
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD, sizeValue: 10,
    sizeEstimated: false, sizeUnconfirmed: false, sizeUnknown: false };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW, sizeValue: 10,
    sizeEstimated: true, sizeUnconfirmed: true, sizeUnknown: true };
  const m = M(cur, inc);
  ok(m.sizeEstimated === true && m.sizeUnconfirmed === true
    && m.sizeUnknown === true, '규모 추정 표시 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.sizeEstimated === false && explicit.sizeUnknown === false,
    '명시 선택 시 규모 표시 비움 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.sizeEstimated === false && newer.sizeUnknown === false,
    '더 최신인 고른 쪽 규모 표시 비움 존중');
}

// 4. 규모 표시·추론 장소만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ sizeEstimated: true }, { sizeUnconfirmed: true },
    { sizeUnknown: true }, { placeInferred: 'commercial' },
    { placeInferred: 'residential' }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  const shell = { id: 'c9', title: 'A', trade: 'demolition', region: '안동',
    sizeValue: 0, sizeEstimated: false, sizeUnconfirmed: false,
    sizeUnknown: false, placeInferred: '' };
  ok(caseMoneySummary(shell).recordCount === 0, '기본값 껍데기 기록 없음');
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 0,
    '기본값 빈 껍데기 삭제 전파 유지');
}

// 5. 삭제 표시 목록명 — 돈 접두 입금, 지급/입고/첨부 접미사
{
  const lists = [['현금입금', 'paymentsLog'], ['이체입금', 'paymentsLog'],
    ['송금입금', 'paymentsLog'], ['정산입금', 'paymentsLog'],
    ['수금입금', 'paymentsLog'], ['잔금입금', 'paymentsLog'],
    ['계약금입금', 'paymentsLog'], ['중도금입금', 'paymentsLog'],
    ['급여지급', 'crewLog'], ['임금지급', 'crewLog'], ['노임지급', 'crewLog'],
    ['일당지급', 'crewLog'], ['인건비지급', 'crewLog'],
    ['자재납품', 'deliveryLog'], ['자재입고', 'stockLog'],
    ['재고입고', 'stockLog'], ['사진첨부', 'photos'], ['서류첨부', 'docLog']];
  for (const [name, want] of lists) ok(canonRecordList(name) === want, `${name} -> ${want}`);
  const pay = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: '현금입금', id: 'p1', at: NEW }] };
  ok(paidOf(M(pay, { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] })) === 0,
    '현금입금 삭제 표시 적용');
  ok(sanitizeStoredCase(pay).paymentsLog.length === 0, '정화 현금입금 삭제 표시 적용');
}

// 6. 정화 — 끝냈어요·영문 과거형 완료, waiting류 미완료 표기
{
  for (const v of ['끝냈어요', '마쳤어요', '끝났어요', '응응', '네네', 't', 'o',
    'settled', 'received', 'sent', 'approved', 'confirmed', 'signed',
    'delivered', 'returned', 'converted', 'resumed', 'used', 'done.', 'ok!']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['waiting', 'hold', 'later', 'todo', 'in progress',
    'processing', 'checking', 'reviewing', 'incomplete', 'not done',
    'unsettled', 'unreceived', 'unsent', 'unapproved', 'unconfirmed',
    'unsigned', 'undelivered', 'unreturned', 'unused']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === false && c.crewLog[0].paid === false, `미완료 표기 거짓 복구 ${v}`);
  }
}

console.log(`round882 저장·병합 축 ${n}개 통과`);
