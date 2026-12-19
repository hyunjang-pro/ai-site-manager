// 전수 33차 저장·병합 축 회귀: 장소·가전 코드와 새 제공자 키 일반화,
// 영문 표지 메모·분류 코드 오탐 해소, 안전·마무리 체크 false 기본값,
// 제외 답·답함 표시·감액 답사금액/줄수정 보존, 삭제 표시 목록명 일반화,
// 완료 표기·단계/수금/공종/폐기물기준 패턴 정화, 배차만 있는 현장,
// 감싼 백업 모양 일반화.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 일반화 + 정상 키 보존
{
  const secretKeys = ['atticCode', 'cellarCode', 'shedCode', 'porchCode', 'deckCode',
    'studioCode', 'shopCode', 'storeCode', 'clinicCode', 'schoolCode', 'churchCode',
    'hallCode', 'loungeCode', 'vaultPin', 'safePin', 'alarmPin',
    'groqKey', 'xaiKey', 'perplexityKey', 'replicateKey', 'openrouterKey',
    'togetherKey', 'voyageKey', 'pineconeKey', 'vercelKey', 'netlifyKey',
    'clerkKey', 'sentryKey', 'posthogKey', 'mixpanelKey', 'segmentKey',
    'amplitudeKey', 'mapsKey', 'placesKey', 'youtubeKey', 'spotifyKey',
    'notionKey', 'airtableKey', 'shopifyKey', 'paypalKey', 'squareKey',
    'billingKey', 'paymentKey', 'accessCode2', 'authCode2', 'verificationCode2',
    'secret2', 'cryptoSeed', 'walletSeed', 'membershipNumber', 'insuranceNumber',
    'pensionNumber', 'taxpayerId', 'alienRegistrationNumber', 'socialSecurityNumber',
    '다락코드', '헛간코드', '발코니코드', '옥탑코드', '기계실코드', '전기실코드',
    '펌프실코드', '관리실코드', '경비코드', '상가코드', '점포코드', '학원코드',
    '병원코드', '학교코드', '교회코드', '보일러코드', '에어컨코드', '냉장고코드',
    '세탁기코드', '건조기코드', '비데코드', '정수기코드', '식당코드', '카페코드'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['atticName', 'shopName', 'storeName', 'regionKey', 'sortKey',
    'publicKey', 'cacheKey', 'primaryKey', 'foreignKey', 'contentKey', 'tradeKey',
    'rateKey', 'monthKey', 'photoKey', 'versionKey', 'categoryKey', 'gateCode2',
    'statusCode', 'pageCode', 'zipCode', 'areaCode', 'countryCode', 'productCode',
    'itemCode', 'colorCode', 'sizeCode', 'typeCode', 'groupCode',
    '다락위치', '상가위치', '카드이름', '계좌이름', '은행이름', '사업자이름'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 장소·가전·영문 표지 + 분류 코드 오탐 해소
{
  const secretTexts = ['다락 코드 1234', '헛간 코드 1234', '발코니 코드 1234',
    '옥탑 코드 1234', '기계실 코드 1234', '전기실 코드 1234', '관리실 코드 1234',
    '상가 코드 1234', '점포 코드 1234', '학원 코드 1234', '병원 코드 1234',
    '학교 코드 1234', '교회 코드 1234', '보일러 코드 1234', '에어컨 코드 1234',
    '냉장고 코드 1234', '세탁기 코드 1234', '비데 코드 1234', '정수기 코드 1234',
    'attic code 1234', 'cellar code 1234', 'shed code 1234', 'porch code 1234',
    'studio code 1234', 'shop code 1234', 'store code 1234', 'vault pin 1234',
    'safe pin 1234', 'alarm pin 1234', 'gate pin 1234', 'lock pin 1234',
    'door pin 1234', 'wifi password abc12345', 'router password abc12345',
    'admin password abc12345', 'db password abc12345'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['다락 정리', '상가 실측', '보일러 교체', '에어컨 청소',
    'status_code=200', 'page_code=2', 'zip_code=12345', 'area_code=02',
    'product_code=ABC123', 'color_code=red', 'size_code=XL', 'type_code=A',
    'status code 200', 'zip code 12345', '비밀번호 변경 완료', '계좌 확인 완료'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 안전·마무리 체크 false/빈 기본값이 채워진 체크를 덮지 않음
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD,
    safetyChecks: { ppe: { done: false } }, finishChecks: { cleaning: { done: false } } };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW,
    safetyChecks: { ppe: { done: true, date: '2026-12-09' } },
    finishChecks: { cleaning: { done: true, date: '2026-12-09' } } };
  const m = M(cur, inc);
  ok(m.safetyChecks.ppe.done === true && m.finishChecks.cleaning.done === true,
    '오래된 본 false 체크가 다른 폰 체크를 지우지 않음');
  const empty = M({ id: 'c1', title: 'A', updatedAt: OLD, safetyChecks: {}, finishChecks: {} }, inc);
  ok(empty.safetyChecks.ppe.done === true && empty.finishChecks.cleaning.done === true,
    '오래된 본 빈 체크맵이 다른 폰 체크를 지우지 않음');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.safetyChecks.ppe?.done !== true && explicit.finishChecks.cleaning?.done !== true,
    '명시 선택 시 체크 해제 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.safetyChecks.ppe?.done !== true && newer.finishChecks.cleaning?.done !== true,
    '더 최신인 고른 쪽 체크 해제 존중');
}

// 4. 제외 답·답함 표시 보존 (고른 쪽이 더 오래된 본)
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD,
    bathroom: { includeDemolition: true, includeWaterproof: true, includeWaste: true,
      methodAnswered: false, includeAnswered: false, lengthAnswered: false },
    kitchen: { includeDemolition: true, lengthAnswered: false },
    wallpaper: { baseTierAnswered: false } };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW,
    bathroom: { includeDemolition: false, includeWaterproof: false, includeWaste: false,
      methodAnswered: true, includeAnswered: true, lengthAnswered: true },
    kitchen: { includeDemolition: false, lengthAnswered: true },
    wallpaper: { baseTierAnswered: true } };
  const m = M(cur, inc);
  ok(m.bathroom.includeDemolition === false && m.bathroom.includeWaterproof === false
    && m.bathroom.includeWaste === false && m.kitchen.includeDemolition === false,
    '제외 답(false)이 포함 기본값에 덮이지 않음');
  ok(m.bathroom.methodAnswered === true && m.bathroom.includeAnswered === true
    && m.kitchen.lengthAnswered === true && m.wallpaper.baseTierAnswered === true,
    '답함 표시가 false 기본값에 덮이지 않음');
}

// 5. 감액 답사금액·줄수정 보존
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD,
    surveyAmounts: { a: 0, b: -5 },
    lineEdits: { x: { amount: 0, kind: 'minus' }, y: { amount: 0, kind: 'discount' },
      z: { amount: 0, kind: '감액' }, w: { amount: 0, clientDelta: -3 } } };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW,
    surveyAmounts: { a: -10, b: 10 },
    lineEdits: { x: { amount: 10 }, y: { amount: 10 }, z: { amount: 10 }, w: { amount: 10 } } };
  const m = M(cur, inc);
  ok(m.surveyAmounts.a === -10 && m.surveyAmounts.b === -5, '답사금액 감액 채움·보존');
  ok(m.lineEdits.x.amount === 0 && m.lineEdits.y.amount === 0
    && m.lineEdits.z.amount === 0 && m.lineEdits.w.clientDelta === -3,
    'minus/discount/감액/clientDelta 감액 줄수정 보존');
}

// 6. 삭제 표시 목록명 일반화
{
  ok(canonRecordList('crewRecords') === 'crewLog', 'crewRecords는 인부 기록');
  ok(canonRecordList('crew') === 'crew', 'crew 정확 이름은 인원계획 유지');
  ok(canonRecordList('wasteRecords') === 'wasteLog', 'wasteRecords는 폐기물 기록');
  ok(canonRecordList('defectRecords') === 'defectLog', 'defectRecords는 하자 기록');
  ok(canonRecordList('extraRecords') === 'extraLines', 'extraRecords는 추가작업');
  ok(canonRecordList('추가작업비') === 'extraLines', '추가작업비는 추가작업');
  ok(canonRecordList('장비내역') === 'equipmentLog', '장비내역은 장비 기록');
  ok(canonRecordList('사진내역') === 'photos', '사진내역은 사진');
  const cur = { id: 'c1', title: 'A', crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }],
    deletedRecords: [{ list: 'crewRecords', id: 'cr1', at: NEW }] };
  const inc = { id: 'c1', title: 'A', crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }] };
  ok(M(cur, inc).crewLog.length === 0, 'crewRecords 삭제 표시 적용');
  ok(sanitizeStoredCase(cur).crewLog.length === 0, '정화 crewRecords 삭제 표시 적용');
  const pay = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: '수금장부', id: 'p1', at: NEW }] };
  ok(paidOf(M(pay, { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] })) === 0,
    '수금장부 삭제 표시 적용');
}

// 7. 정화 — 완료 표기 패턴·단계/수금/공종/폐기물기준 패턴
{
  for (const v of ['합의완료', '승인완료', '입금확인', '수령확인', '지급확인',
    '정산확인', '계약체결', '서명함', '날인완료', '반납함', '반환완료', '수취완료',
    '영수완료', '납부완료', '납입완료', '송금함', '이체완료', '이체함', '입금함',
    '지급함', '정산함', '완료함', '끝남', '마무리됨', '종결됨', '확정됨', '확정',
    '결정됨', '선택됨', '체크됨', '등록완료', '신청완료', '접수완료', '발송완료',
    '전송완료', '제출완료', '승인받음', '허가받음', '인가완료']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, clientDelta: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['미동의', '미납부', '미이체', '미반환', '미등록', '미신청',
    '동의전', '합의전', '납부전', '이체전', '서명전', '반환전', '등록전', '신청전',
    '대기중', '보류중', '검토중', '예정', '미정', '동의안함', '완료전']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }] });
    ok(c.extraLines[0].agreed === false, `미완료 표기 거짓 복구 ${v}`);
  }
  const enums = [['stage', '공사시작', 'working'], ['stage', '철거중', 'working'],
    ['stage', '마감중', 'working'], ['stage', '종결', 'closed'],
    ['stage', '마감완료', 'closed'], ['stage', '준공완료', 'closed'],
    ['stage', '입주완료', 'closed'], ['stage', '정산대기', 'balance'],
    ['stage', '견적완료', 'survey'], ['stage', '상담완료', 'prelim'],
    ['collection', '계약금완납', 'deposit_paid'], ['collection', '중도금입금완료', 'mid_paid'],
    ['collection', '중도금완납', 'mid_paid'], ['collection', '잔금입금완료', 'settled'],
    ['collection', '전액수령', 'settled'], ['collection', '전액입금', 'settled'],
    ['collection', '잔금미수', 'balance_wait'], ['collection', '계약금대기', 'deposit_wait'],
    ['trade', '상가인테리어', 'combined'], ['trade', '주택인테리어', 'combined'],
    ['trade', '카페철거', 'demolition'], ['trade', '식당철거', 'demolition'],
    ['trade', '사무실철거', 'demolition'], ['trade', '공장철거', 'demolition'],
    ['trade', '창고철거', 'demolition']];
  for (const [f, v, want] of enums) {
    ok(sanitizeStoredCase({ id: 'c1', title: 'A', [f]: v })[f] === want, `${f} 패턴 ${v} -> ${want}`);
  }
  for (const [v, want] of [['포함입니다', 'included'], ['포함이에요', 'included'],
    ['포함돼요', 'included'], ['포함됩니다', 'included'], ['제외입니다', 'excluded'],
    ['제외돼요', 'excluded'], ['별도입니다', 'excluded'], ['별도예요', 'excluded'],
    ['따로입니다', 'excluded'], ['모르겠어요', 'unknown'], ['확인해봐야함', 'unknown'],
    ['미정', 'unknown'], ['아직모름', 'unknown']]) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A', survey: { wasteBasis: v } });
    ok(c.survey.wasteBasis === want, `폐기물기준 패턴 ${v} -> ${want}`);
  }
}

// 8. 배차·실측·부른 금액만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ dispatch: { time: '07:30' } }, { dispatch: { vehicle: '2.5톤' } },
    { dispatch: { safetyEdu: false } }, { actuals: { contractMan: 500 } },
    { calledPrice: 500 }, { customClientPrice: 500 }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  const shell = { id: 'c9', title: 'A', trade: 'demolition', region: '안동',
    dispatch: { time: '08:00', vehicle: '1톤 포터', safetyEdu: true } };
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 0,
    '기본값 빈 껍데기 삭제 전파 유지');
}

// 9. 감싼 백업 모양 일반화
{
  for (const key of ['entries', '목록', '데이터', '백업', '자료', 'contents',
    'content', 'payload', 'result', '현장데이터', '장부데이터']) {
    ok(parseBackupText(JSON.stringify({ [key]: [{ id: 'c1', title: 'A', paymentsLog: [{ amount: 1 }] }] }))?.rawCases.length === 1,
      `${key} 감싼 백업 복구`);
  }
  ok(parseBackupText(JSON.stringify({ data: { items: [{ id: 'c1', title: 'A' }] } }))?.rawCases.length === 1,
    'data.items 중첩 백업 복구');
  ok(parseBackupText(JSON.stringify({ backup: { rows: [{ id: 'c1', title: 'A' }] } }))?.rawCases.length === 1,
    'backup.rows 중첩 백업 복구');
  ok(parseBackupText(JSON.stringify({ entries: [{ name: 'x' }] })) === null,
    '현장 모양 아닌 entries 거절 유지');
  ok(parseBackupText('{"settings":{}}') === null, '현장 없는 파일 거절 유지');
}

console.log(`round852 저장·병합 축 ${n}개 통과`);
