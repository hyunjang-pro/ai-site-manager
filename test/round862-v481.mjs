// 전수 34차 저장·병합 축 회귀: *Code/*Pass/한글 *코드 기본 비밀 일반화와
// 회원·보험·생체·열쇠 번호, 메모 표지 일반화, 규모 0 기본값 채움,
// 감사·계획만 있는 현장 기록 판정, 삭제 표시 목록명(현금·견적·작업·
// rows 접미사), 부정 접두 완료 표기·입주/연체 단계·공사 겹친 공종 정화.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. *Code/*Pass/개인·생체 키 일반화 + 분류·업무 키 보존
{
  const secretKeys = ['cameraCode', 'cctvCode', 'thermostatCode', 'doorbellCode',
    'vacuumCode', 'robotCode', 'chargerCode', 'guardCode', 'libraryCode',
    'museumCode', 'theaterCode', 'cinemaCode', 'guestCode', 'visitorCode',
    'deliveryCode', 'courierCode', 'cleanerCode', 'housekeeperCode',
    'tenantCode', 'landlordCode', 'ownerCode', 'managerCode', 'staffCode',
    'employeeCode', 'workerCode', 'customerCode', 'clientCode', 'memberCode',
    'userCode', 'serverPass', 'sitePass', 'appPass', 'systemPass',
    'networkPass', 'routerPass', 'devicePass', 'cameraPass', 'portalPass',
    'personalData', 'personalId', 'faceId', 'fingerprintId', 'biometricId',
    'irisData', '회원번호', '보험번호', '연금번호', '신분증번호', '학생증번호',
    '사원증번호', '출입증번호', '지문번호', '얼굴번호', '생체번호', '스마트키',
    '차키번호', '열쇠번호', '자물쇠번호', '잠금번호', '잠금코드', '해제코드',
    '해제번호', '개방코드', '입장코드', '입장번호', '승인코드', '승인번호',
    '승인키', '해제키', '잠금키', '쿠폰번호', '상품권번호', '포인트번호',
    '마일리지번호', '도서관코드', '카메라코드', '게스트코드', '청소코드'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['statusCode', 'pageCode', 'zipCode', 'postalCode', 'areaCode',
    'countryCode', 'productCode', 'itemCode', 'colorCode', 'sizeCode', 'typeCode',
    'groupCode', 'categoryCode', 'regionCode', 'languageCode', 'currencyCode',
    'sortCode', 'filterCode', 'searchCode', 'errorCode', 'branchCode', 'bicCode',
    'airportCode', 'stationCode', 'barCode', 'gateCode2', 'byPass', 'hallPass',
    'busPass', 'seasonPass', 'dayPass', 'userId', 'clientId',
    '계약번호', '주문번호', '송장번호', '운송장번호', '배송번호', '예약번호',
    '티켓번호', '고객번호', '거래번호', '등록번호', '신청번호', '접수번호',
    '상태코드', '분류코드', '상품코드', '지역코드', '우편코드', '은행코드', '바코드'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 표지 일반화 + 분류·업무 표기 보존
{
  const secretTexts = ['sim pin 1234', 'tv pin 1234', 'camera code 1234',
    'thermostat code 1234', 'doorbell code 1234', 'guard code 1234',
    'library code 1234', 'guest code 1234', 'visitor code 1234',
    'delivery code 1234', 'cleaner code 1234', 'tenant code 1234',
    'staff code 1234', 'member code 1234', 'the code is 1234',
    '회원번호 12345678', '보험번호 12345678', '연금번호 12345678',
    '신분증번호 12345678', '학생증번호 12345678', '사원증번호 12345678',
    '출입증번호 12345678', '지문번호 1234', '열쇠번호 1234', '자물쇠번호 1234',
    '잠금코드 1234', '해제코드 1234', '입장코드 1234', '승인코드 123456',
    '쿠폰번호 12345678', '상품권번호 12345678', '도서관 코드 1234',
    '카메라코드 1234', '스마트키 1234', '차키 번호 1234'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['status code 200', 'zip code 12345', 'error code 500',
    'area code 02', 'product code ABC123', 'source code review',
    '상태 코드 200', '상품 코드 1234', '지역 코드 1234', '바코드 12345678',
    '계약번호 12345678', '주문번호 12345678', '송장번호 12345678',
    '보험 번호 확인', '다락 정리', '상가 실측'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 규모 0 기본값이 다른 폰 규모를 덮지 않음
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD, sizeValue: 0, sizeUnit: '평' };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW, sizeValue: 30, sizeUnit: '평',
    sizeEstimated: true };
  const m = M(cur, inc);
  ok(m.sizeValue === 30 && m.sizeEstimated === true, '규모 0 기본값 채움');
  const strZero = M({ ...cur, sizeValue: '0' }, inc);
  ok(strZero.sizeValue === 30, '규모 "0" 기본값 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(!(Number(explicit.sizeValue) > 0), '명시 선택 시 규모 비움 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(!(Number(newer.sizeValue) > 0), '더 최신인 고른 쪽 규모 비움 존중');
}

// 4. 감사·계획·확인 표시만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ expertAudit: { score: 5 } },
    { surveyPlan: { a: 1 } }, { classifyUndo: { a: 1 } },
    { coherenceAck: true }, { needsCheck: true }, { smsStrength: false }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  const shell = { id: 'c9', title: 'A', trade: 'demolition', region: '안동',
    sizeValue: 0, expertAudit: {}, coherenceAck: false };
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 0,
    '기본값 빈 껍데기 삭제 전파 유지');
}

// 5. 삭제 표시 목록명 — 현금·견적·작업·rows 접미사
{
  ok(canonRecordList('현금내역') === 'paymentsLog', '현금내역은 입금');
  ok(canonRecordList('이체내역') === 'paymentsLog', '이체내역은 입금');
  ok(canonRecordList('송금장부') === 'paymentsLog', '송금장부는 입금');
  ok(canonRecordList('정산기록') === 'paymentsLog', '정산기록은 입금');
  ok(canonRecordList('견적장부') === 'quoteVersions', '견적장부는 보낸 견적');
  ok(canonRecordList('견적내역') === 'quoteVersions', '견적내역은 보낸 견적');
  ok(canonRecordList('quoteHistory') === 'quoteVersions', 'quoteHistory는 보낸 견적');
  ok(canonRecordList('작업내역') === 'extraWorks', '작업내역은 추가작업 목록');
  ok(canonRecordList('공사기록') === 'extraWorks', '공사기록은 추가작업 목록');
  ok(canonRecordList('paymentRows') === 'paymentsLog', 'paymentRows는 입금');
  ok(canonRecordList('extraRows') === 'extraLines', 'extraRows는 추가작업');
  ok(canonRecordList('crewRows') === 'crewLog', 'crewRows는 인부 기록');
  ok(canonRecordList('demolitionItems') === 'demolition.items', 'demolitionItems는 철거 항목');
  const pay = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: '현금내역', id: 'p1', at: NEW }] };
  ok(paidOf(M(pay, { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] })) === 0,
    '현금내역 삭제 표시 적용');
  ok(sanitizeStoredCase(pay).paymentsLog.length === 0, '정화 현금내역 삭제 표시 적용');
}

// 6. 정화 — 부정 접두 완료 표기·끝/마침/했음, 입주·연체, 공사 겹친 공종
{
  for (const v of ['끝', '마침', '수령했음', '입금했음', '확인했음', '처리됐음',
    '합의됐음', '서명했음']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['안받음', '못받음', '아직안받음', '아직못받음', '안했음',
    '못했음', '안됨', '못됨', '미받음']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === false && c.crewLog[0].paid === false, `부정 표기 거짓 복구 ${v}`);
  }
  const enums = [['stage', '입주', 'closed'], ['stage', '입주함', 'closed'],
    ['stage', '입주했음', 'closed'], ['collection', '연체', 'balance_wait'],
    ['collection', '연체중', 'balance_wait'], ['collection', '잔금연체', 'balance_wait'],
    ['trade', '상가인테리어공사', 'combined'], ['trade', '주택리모델링공사', 'combined'],
    ['trade', '카페철거공사', 'demolition'], ['trade', '식당철거작업', 'demolition']];
  for (const [f, v, want] of enums) {
    ok(sanitizeStoredCase({ id: 'c1', title: 'A', [f]: v })[f] === want, `${f} 패턴 ${v} -> ${want}`);
  }
}

console.log(`round862 저장·병합 축 ${n}개 통과`);
