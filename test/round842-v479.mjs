// 전수 32차 저장·병합 축 회귀: 장소/생체 코드·제공자 키·외국인등록 등 비밀 키,
// 장소 코드 메모·*_CODE/_PIN/_AUTH 대입·계좌/여권 URL 파라미터 누출,
// 폐기물 범위·답사/증거/지원금/발주 체크 false 기본값이 채워진 값을 덮는 병합,
// 감액 줄수정 보존, 삭제 표시 현장말 별칭, 수령/체결 불리언·단계/수금/공종/
// 폐기물기준 동의어 정화, 양중/제외답만 있는 현장 삭제 전파 차단, rows 백업.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 일반화 + 정상 키 보존
{
  const secretKeys = ['corridorCode', 'toiletCode', 'kitchenCode', 'balconyCode',
    'terraceCode', 'gardenCode', 'yardCode', 'closetCode', 'pantryCode',
    'laundryCode', 'boilerCode', 'utilityCode', 'poolCode', 'gymCode',
    'saunaCode', 'warehouseCode', 'containerCode', 'fenceCode', 'drivewayCode',
    'stairCode', 'biometricCode', 'fingerprintCode', 'faceCode',
    'anthropicKey', 'claudeKey', 'cohereKey', 'mistralKey', 'deepseekKey',
    'kakaoKey', 'naverKey', 'tossKey', 'databaseKey', 'redisKey', 'appKey',
    'consumerKey', 'developerKey', 'projectKey', 'merchantKey', 'vendorKey',
    'partnerKey', 'workspaceKey', 'tenantKey',
    '지하실코드', '복도코드', '화장실코드', '다용도실코드', '보일러실코드',
    '세탁실코드', '베란다코드', '대문코드', '쪽문코드', '뒷문코드', '앞문코드',
    '출입문코드', '안방코드', '주방코드', '욕실코드', '침실코드', '서재코드',
    '옷방코드', '차고코드', '마당코드', '테라스코드', '카드코드',
    '외국인등록번호', '국민연금번호', '고용보험번호', '의료보험번호',
    '지문코드', '얼굴코드', '홍채정보', '음성정보', '정맥정보'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['corridorName', 'bathroomName', 'kitchenName', 'gardenName',
    'warehouseName', 'publicKey', 'sortKey', '대문위치', '차고위치', '화장실위치', '카드이름'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 비밀 표지·대입·URL 파라미터
{
  const secretTexts = [
    '대문 코드 1234', '차고 코드 1234', '지하실 코드 1234', '복도 코드 1234',
    '화장실 코드 1234', '안방 코드 1234', '베란다 코드 1234', '정원 코드 1234',
    '욕실 코드 1234', '세탁실 코드 1234', '보일러실 코드 1234',
    '다용도실 코드 1234', '옷방 코드 1234', '주방 코드 1234', '거실 코드 1234',
    '침실 코드 1234', '서재 코드 1234', '출입문 코드 1234', '쪽문 코드 1234',
    '뒷문 코드 1234', '마당 코드 1234',
    'DOOR_CODE=1234', 'LOGIN_CODE=123456', 'SHARE_CODE=abcdef123456',
    'OTP_CODE=123456', 'DOOR_PIN=1234', 'DB_AUTH=abcdef123456',
    'SESSION_COOKIE=abcdef123456', 'APP_SALT=abcdef123456',
    'https://example.com/cb?account_no=123456789',
    'https://example.com/cb?card_no=123456789',
    'https://example.com/cb?accountNumber=123456789',
    'https://example.com/cb?cardNumber=123456789',
    'https://example.com/cb?bizNumber=1234567890',
    'https://example.com/cb?passport=123456789',
    'https://example.com/cb?passportNo=123456789',
    'https://example.com/cb?iban=123456789',
    'https://example.com/cb?cookie=abcdef123456',
    'https://example.com/cb?authorization=abcdef123456',
    'https://example.com/cb?credentials=abcdef123456',
  ];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t.slice(0, 50)} -> ${r.slice(0, 70)}`);
  }
  ok(!redactSecretsInText('대문 코드 1234').includes('1234'), '대문 코드 숫자 제거');
  const normalTexts = ['대문 위치 확인', '차고 정리 완료', '화장실 청소 완료',
    '정원 손질', '주방 실측', '거실 도배', 'DOOR_CODE_NAME=현관',
    'status_code=200', 'pageCode=2', 'https://example.com/cb?page=2',
    'https://example.com/cb?accountName=홍길동'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 기본값이 채워진 값을 덮지 않음 (고른 쪽이 더 오래된 본)
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD,
    waste: { scopes: { floor: { on: false, area: '' }, wall: { on: false, area: '' } },
      trucks: '', heavy: false, assignMode: 'separated', actualCost: 0 },
    survey: { wasteIncluded: false, wasteExcluded: false, noElevator: false, protectLevel: false },
    evidence: { floor: false, wall: false }, subsidyCheck: { a: false },
    orderChecks: { tile: { done: false }, bath: false },
    lineEdits: { dec: { amount: -5 }, zeroDec: { amount: 0, kind: 'decrease' }, blank: { amount: 0 } } };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW,
    waste: { scopes: { floor: { on: true, area: 45 }, wall: { on: true, area: 10 } }, trucks: 3 },
    survey: { wasteIncluded: true, noElevator: true, protectLevel: true },
    evidence: { floor: true, wall: true }, subsidyCheck: { a: true },
    orderChecks: { tile: { done: true, date: '2026-12-09' }, bath: { done: true } },
    lineEdits: { dec: { amount: 10 }, zeroDec: { amount: 10 }, blank: { amount: -7 } } };
  const m = M(cur, inc);
  ok(m.waste.scopes.floor.on === true && m.waste.scopes.floor.area === 45
    && m.waste.scopes.wall.on === true, '폐기물 범위 기본값 채움');
  ok(m.survey.noElevator === true && m.survey.protectLevel === true
    && m.survey.wasteBasis === 'included' && m.survey.wasteIncluded === true,
    '답사 답 false 기본값 채움');
  ok(m.evidence.floor === true && m.subsidyCheck.a === true, '증거·지원금 체크 채움');
  ok(m.orderChecks.tile.done === true && m.orderChecks.bath.done === true, '발주 체크 채움');
  ok(m.lineEdits.dec.amount === -5 && m.lineEdits.zeroDec.amount === 0,
    '감액 줄수정 보존 (양수로 덮지 않음)');
  ok(m.lineEdits.blank.amount === -7, '빈 줄수정은 다른 폰 감액으로 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.waste.scopes.floor.on === false && explicit.evidence.floor === false
    && explicit.orderChecks.tile.done === false, '명시 선택 시 기본값 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.waste.scopes.floor.on === false && newer.survey.noElevator === false,
    '더 최신인 고른 쪽 기본값 존중');
}

// 4. 삭제 표시 현장말 별칭
{
  const payLists = ['입금대장', '입금현황', '수금', '수금기록', '잔금', '계약금',
    '중도금', 'paymentHistory', 'paymentsHistory', 'depositLog'];
  for (const list of payLists) {
    const cur = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      deletedRecords: [{ list, id: 'p1', at: NEW }] };
    const inc = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
    ok(paidOf(M(cur, inc)) === 0, `삭제 표시 적용 ${list}`);
    ok(paidOf(sanitizeStoredCase(cur)) === 0, `정화 삭제 표시 적용 ${list}`);
  }
  const extra = { id: 'c1', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }],
    deletedRecords: [{ list: '추가금', id: 'e1', at: NEW }] };
  ok(M(extra, { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }] })
    .extraLines.length === 0, '추가금 삭제 표시 적용');
  for (const list of ['인부명단', '인부대장', '출역부', '노임', '일당', 'workerLog', 'laborLog']) {
    const cur = { id: 'c1', title: 'A',
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }],
      deletedRecords: [{ list, id: 'cr1', at: NEW }] };
    const inc = { id: 'c1', title: 'A', crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }] };
    ok(M(cur, inc).crewLog.length === 0, `${list} 삭제 표시 적용`);
    ok(sanitizeStoredCase(cur).crewLog.length === 0, `정화 ${list} 삭제 표시 적용`);
  }
}

// 5. 정화 — 수령/체결 불리언·단계/수금/공종/폐기물기준 동의어
{
  for (const v of ['수령', '수령완료', '받았음', '입금됨', '송금완료', '지급됨',
    '정산완료', '계약완료', '서명완료', '동의완료', '승인됨', '완료됨', '처리됨',
    '반납완료', '반납', '확인됨', '체결', '체결완료']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, clientDelta: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['미수령', '미입금', '미송금', '미정산', '미체결', '미서명', '반납전', '수령전']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }] });
    ok(c.extraLines[0].agreed === false, `미완료 표기 거짓 복구 ${v}`);
  }
  const enums = [['stage', '진행중', 'working'], ['stage', '시공', 'working'],
    ['stage', '마무리', 'working'], ['stage', '정산중', 'balance'],
    ['stage', '종료됨', 'closed'], ['stage', '답사완료', 'survey'],
    ['collection', '수금완료', 'settled'], ['collection', '잔금완납', 'settled'],
    ['collection', '계약금수령', 'deposit_paid'], ['collection', '중도금수령', 'mid_paid'],
    ['collection', '미수금', 'balance_wait'],
    ['trade', '주방리모델링', 'kitchen'], ['trade', '원상복구', 'demolition'],
    ['trade', '상가철거', 'demolition'], ['trade', '아파트인테리어', 'combined'],
    ['trade', '전체인테리어', 'combined'], ['trade', '부분인테리어', 'combined']];
  for (const [f, v, want] of enums) {
    ok(sanitizeStoredCase({ id: 'c1', title: 'A', [f]: v })[f] === want, `${f} 동의어 ${v} -> ${want}`);
  }
  for (const [v, want] of [['포함됨', 'included'], ['미포함', 'excluded'],
    ['포함안됨', 'excluded'], ['별도임', 'excluded'], ['따로', 'excluded'],
    ['해당없음', 'excluded'], ['모르겠음', 'unknown'], ['확인필요', 'unknown']]) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A', survey: { wasteBasis: v } });
    ok(c.survey.wasteBasis === want, `폐기물기준 동의어 ${v} -> ${want}`);
  }
}

// 6. 양중·제외답·디자인·규모만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ lifting: { floor: 8 } }, { bathroom: { includeDemolition: false } },
    { kitchen: { includeDemolition: false } }, { demolition: { access: 'stairs' } },
    { design: { preset: 'wood' } }, { satisfaction: { memo: '좋음' } },
    { place: 'commercial' }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  const shell = { id: 'c9', title: 'A', trade: 'demolition', region: '안동',
    demolition: { exterior: false }, asbestos: { insulation: 'no' } };
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 0,
    '기본값 빈 껍데기 삭제 전파 유지');
}

// 7. 감싼 백업 배열 모양
{
  ok(parseBackupText(JSON.stringify({ rows: [{ id: 'c1', title: 'A', paymentsLog: [{ amount: 1 }] }] }))?.rawCases.length === 1,
    'rows 감싼 백업 복구');
  ok(parseBackupText(JSON.stringify({ 장부목록: [{ id: 'c1', title: 'A' }] }))?.rawCases.length === 1,
    '장부목록 감싼 백업 복구');
  ok(parseBackupText(JSON.stringify({ rows: [{ name: 'x' }] })) === null,
    '현장 모양 아닌 rows 거절 유지');
}

console.log(`round842 저장·병합 축 ${n}개 통과`);
