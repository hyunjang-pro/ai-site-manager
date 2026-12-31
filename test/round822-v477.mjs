// 전수 30차 저장·병합 축 회귀: 암호/핀번호/X키/택배함·pw/wifi 코드 비밀 키,
// 암호·복구 코드 표지·환경변수 _PASS·서명 URL·연결 문자열·새 키 접두사 메모
// 누출, 제외항목·0값·기본 비율이 채워진 값을 덮는 병합, 삭제 표시 목록명
// 내역 접미사·칸 이름 변형, 한국어 완료 불리언·공종/단계 통칭 정화,
// 작업일수·규모만 있는 현장 삭제 전파 차단.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 일반화 + 정상 키 보존
{
  const secretKeys = ['wifiPw', 'wifiCode', 'gatePw', 'doorPw', 'adminPw', 'loginPw',
    'userPw', 'pw', 'officeCode', 'storageCode', 'lockerCode', 'mailboxCode',
    'elevatorCode', 'parcelCode', 'decryption', 'dbPass', 'userPass', 'loginPass',
    'oneTimeCode', 'emailCode', 'confirmCode', 'loginToken2', 'apiKey2', 'pin2',
    '와이파이암호', '출입암호', '도어락암호', '금고암호', '카드암호', '인증암호',
    '보안암호', '잠금암호', '암호번호', '암호', '핀번호', '핀코드', '보안키',
    '접근키', '액세스키', '마스터키', '복구키', '백업키', '암호키', '암호화키',
    '서명키', '세션키', '택배함번호', '택배함코드'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['wifiName', 'officeName', 'storageName', 'lockerName',
    '암호화여부', '보안점검일', '접근성', '마스터플랜', '복구계획', '서명자',
    '세션수', '택배함위치', 'pinCount', 'tokenCount'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 비밀 표지·형태 (키 모양 문자열은 런타임 조립)
{
  const secretTexts = [
    '와이파이 암호 abc1234 입니다', '현관 암호 1234 입니다', '도어락 암호 5678',
    '금고 암호 1234', '잠금 암호 1234', '핀번호 1234 입니다',
    '보안키 abcdef123456', '마스터키 abcdef123456', '백업키 abcdef123456',
    '복구 코드 1234-5678-9012', '백업 코드 abc123def456',
    '일회용 코드 123456', '인증 앱 코드 123456', '택배함 번호 1234',
    'ENCRYPTION_KEY=abcdef123456secret', 'SIGNING_KEY=abcdef123456secret',
    'MASTER_KEY=abcdef123456secret', 'AUTH_KEY=abcdef123456secret',
    'DB_PASS=abcdef123456', 'MYSQL_PWD=abcdef123456', 'REDIS_PASS=abcdef123456',
    '"encryptionKey": "abcdef123456secret"', '"암호": "1234"',
    '"핀번호": "1234"', '"보안키": "abcdef123456"',
    'DefaultEndpointsProtocol=https;AccountName=foo;AccountKey=abcdef123456secret==;EndpointSuffix=core.windows.net',
    'redis://:abcdef123456@host.example:6379/0',
    'https://bucket.s3.amazonaws.com/k?X-Amz-Signature=abcdef123456secret&X-Amz-Expires=60',
    'https://storage.googleapis.com/b/k?X-Goog-Signature=abcdef123456secret',
    'https://example.com/cb?authCode=abcdef123456',
    'https://example.com/cb?verificationCode=123456',
    'https://example.com/cb?resetToken=abcdef123456',
    'https://example.com/cb?shareKey=abcdef123456',
    'gho_' + 'a'.repeat(36), 'ghu_' + 'b'.repeat(36), 'ghs_' + 'c'.repeat(36),
    'xapp-1-' + 'A'.repeat(20), 'GOCSPX-' + 'a'.repeat(28),
    'ASIA' + 'A'.repeat(16), 'pypi-' + 'A'.repeat(30),
    'dapi' + 'a'.repeat(32),
    '-----BEGIN PGP ' + 'PRIVATE' + ' KEY BLOCK-----\nabc123secret\n-----END PGP ' + 'PRIVATE' + ' KEY BLOCK-----',
    '1101117654321 법인번호', '신한은행으로 110-123-4567 보내주세요',
  ];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t.slice(0, 50)} -> ${r.slice(0, 70)}`);
  }
  ok(!redactSecretsInText('와이파이 암호 abc1234 입니다').includes('abc1234'), '와이파이 암호 값 제거');
  ok(redactSecretsInText('https://bucket.s3.amazonaws.com/k?X-Amz-Signature=abcdef123456secret&X-Amz-Expires=60')
    .includes('X-Amz-Expires=60'), '서명 URL 만료 파라미터 보존');
  const normalTexts = ['와이파이 이름 거실', '암호화 완료', '복구 계획 수립',
    '서명자 김철수', '택배함 위치 1층', '회의 코드명 알파', '입금 100만원',
    '주문번호 1234567890', 'compass=북쪽', 'tokenCount=5',
    '국민은행 2026-12-20 방문', '암호는 안 적음'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
  const bk = buildBackup({ cases: [{ id: 'c1', title: 'A', notes: '와이파이 암호 abc1234' }], settings: {} });
  ok(backupHasSecrets(bk) === false, '가린 백업은 비밀 검사 통과');
}

// 3. 빈 범위·0값·기본 비율이 채워진 값을 덮지 않음 (고른 쪽이 더 오래된 본)
{
  const cur = { id: 'c1', title: 'A', trade: 'demolition', updatedAt: OLD,
    excludedItems: [], marginRate: 20, agencyFeeRate: 10, bufferRate: undefined,
    actuals: { contractMan: 0, settledMan: '', costMan: 0 },
    workDays: 0, distanceKm: 0, place: '',
    customPlan: { people: '', days: '', wage: 0, material: 0 },
    lineEdits: { a: { amount: 0 } }, surveyAmounts: { a: 0 } };
  const inc = { id: 'c1', title: 'A', trade: 'demolition', updatedAt: NEW,
    excludedItems: ['몰딩'], marginRate: 35, agencyFeeRate: 5, bufferRate: 8,
    actuals: { contractMan: '500', settledMan: '480', costMan: '300' },
    workDays: 5, distanceKm: 30, place: 'commercial',
    customPlan: { people: '4', days: '3', wage: '22', material: '100' },
    lineEdits: { a: { amount: 50 } }, surveyAmounts: { a: 30 } };
  const m = M(cur, inc);
  ok(m.excludedItems.includes('몰딩'), '제외 항목 채움');
  ok(m.marginRate === 35 && m.agencyFeeRate === 5 && m.bufferRate === 8, '기본 비율 채움');
  ok(m.actuals.contractMan === '500' && m.actuals.costMan === '300', '실측 0 채움');
  ok(Number(m.workDays) === 5 && Number(m.distanceKm) === 30, '작업일수·거리 0 채움');
  ok(m.place === 'commercial', '장소 채움');
  ok(String(m.customPlan.wage) === '22' && String(m.customPlan.material) === '100', '직접계획 0 채움');
  ok(m.lineEdits.a.amount === 50 && m.surveyAmounts.a === 30, '줄수정·답사금액 0 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.excludedItems.length === 0 && explicit.marginRate === 20, '명시 선택 시 비움·기본값 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.excludedItems.length === 0 && Number(newer.workDays) === 0
    && newer.marginRate === 20, '더 최신인 고른 쪽 비움 존중');
  // 소개비 0%(소개 없음)도 채워진 값이다
  const zeroFee = M(cur, { ...inc, agencyFeeRate: 0 });
  ok(zeroFee.agencyFeeRate === 0, '소개비 0 채움');
}

// 4. 삭제 표시 목록명 내역 접미사·칸 이름 변형
{
  const variants = [
    { list: '입금내역', id: 'p1' }, { list: '입금 내역', id: 'p1' },
    { list: 'paymentsLog', recordId: 'p1' }, { list: 'paymentsLog', key: 'p1' },
    { list: 'paymentsLog', ref: 'p1' }, { type: 'paymentsLog', id: 'p1' },
  ];
  for (const t of variants) {
    const cur = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      deletedRecords: [{ ...t, at: '2026-12-10' }] };
    const inc = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
    ok(paidOf(M(cur, inc)) === 0, `삭제 표시 적용 ${JSON.stringify(t)}`);
    ok(paidOf(sanitizeStoredCase(cur)) === 0, `정화 삭제 표시 적용 ${JSON.stringify(t)}`);
  }
  const extra = { id: 'c1', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }],
    deletedRecords: [{ list: '추가작업내역', id: 'e1', at: '2026-12-10' }] };
  ok(M(extra, { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }] })
    .extraLines.length === 0, '추가작업내역 삭제 표시 적용');
}

// 5. 정화 — 한국어 완료 불리언·공종/단계 통칭·폐기물 기준
{
  const c = sanitizeStoredCase({ id: 'c1', title: 'A', trade: '철거공사',
    stage: '공사중', collection: '정산완료',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, clientDelta: 10, agreed: '합의' }],
    changeLogs: [{ id: 'ch1', amount: 10, type: 'decrease', agreed: '합의함' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '지급완료' }],
    gates: { deposit: '완료' }, taxInvoice: '발행', includeVat: '포함',
    survey: { wasteBasis: '포함' } });
  ok(c.trade === 'demolition' && c.stage === 'working' && c.collection === 'settled',
    '한국어 공종·단계·수금 복구');
  ok(c.extraLines[0].agreed === true && c.changeLogs[0].agreed === true
    && c.crewLog[0].paid === true, '합의·지급완료 표시 복구');
  ok(c.gates.deposit === true && c.taxInvoice === true && c.includeVat === true,
    '완료·발행·포함 표시 복구');
  ok(c.survey.wasteBasis === 'included' && c.survey.wasteIncluded === true, '폐기물 포함 기준 복구');
  const c2 = sanitizeStoredCase({ id: 'c2', title: 'A', trade: '인테리어',
    stage: '작업중', collection: '잔금입금',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: '○' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '받음' }],
    survey: { wasteBasis: '별도' } });
  ok(c2.trade === 'combined' && c2.stage === 'working' && c2.collection === 'settled',
    '인테리어·작업중·잔금입금 복구');
  ok(c2.extraLines[0].agreed === true && c2.crewLog[0].paid === true, '○·받음 표시 복구');
  ok(c2.survey.wasteBasis === 'excluded' && c2.survey.wasteExcluded === true, '폐기물 별도 기준 복구');
  const no = sanitizeStoredCase({ id: 'c3', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: '미합의' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '미지급' }],
    taxInvoice: '미발행', includeVat: '불포함' });
  ok(no.extraLines[0].agreed === false && no.crewLog[0].paid === false
    && no.taxInvoice === false && no.includeVat === false, '미합의·미지급·미발행 거짓 복구');
}

// 6. 작업일수·거리·마진만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ workDays: 5 }, { distanceKm: 30 },
    { trade: 'demolition', marginRate: 35 }, { materialSet: '실속형' }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: '2026-12-10' }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  // 기본 마진만 있는 빈 껍데기는 기존대로 삭제 전파 대상이다
  const shell = { id: 'c9', title: 'A', trade: 'demolition', marginRate: 20 };
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: '2026-12-10' }] }).length === 0,
    '기본 마진 빈 껍데기 삭제 전파 유지');
}

console.log(`round822 저장·병합 축 ${n}개 통과`);
