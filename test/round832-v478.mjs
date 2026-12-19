// 전수 31차 저장·병합 축 회귀: 장소 코드·로그인/공유 코드·생체정보 비밀 키,
// 장소 코드 메모·*_KEY 대입·URL pass/csrf 파라미터·새 키 접두사 누출,
// 기본 지역/단위/예비비/단가표·중첩 기본값이 채워진 값을 덮는 병합,
// 삭제 표시 접미사 겹침·인부 별칭, 승인/완공/폐기물포함 정화,
// 지역·예비비·철거표시만 있는 현장 삭제 전파 차단, 감싼 백업 배열.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
import { DEFAULT_RATES } from '../src/lib/rates.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 비밀 키 일반화 + 정상 키 보존
{
  const secretKeys = ['garageCode', 'basementCode', 'lobbyCode', 'intercomCode',
    'apartmentCode', 'complexCode', 'unitCode', 'floorCode', 'parkingCode',
    'rooftopCode', 'stairwellCode', 'keyBoxCode', 'safeBoxCode', 'lockBoxCode',
    'doorLockCode', 'loginCode', 'signInCode', 'phoneCode', 'mobileCode',
    'resetCode', 'shareCode', 'inviteCode', 'cardCode', 'atmCode', 'csrf',
    'nonce', 'saltValue', 'hashValue', 'stripeKey', 'serviceKey',
    '금고코드', '사물함코드', '우편함코드', '우편함번호', '창고코드', '사무실코드',
    '주차장코드', '엘리베이터코드', '경비실코드', '현관문번호',
    '지문정보', '얼굴정보', '생체정보'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['garageName', 'lobbyName', 'unitName', 'floorName',
    'parkingName', 'bankName', 'serviceName', '금고위치', '사물함위치',
    '창고위치', '사무실이름', '주차장위치', '카드이름'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 비밀 표지·형태 (키 모양 문자열은 런타임 조립)
{
  const secretTexts = [
    '주차장 코드 1234 입니다', '엘리베이터 코드 1234', '사물함 코드 1234',
    '우편함 번호 1234', '창고 코드 1234', '사무실 코드 1234',
    '경비실 코드 1234', '공동현관 코드 1234', '금고 코드 1234',
    '현관문 번호 1234', '로그인 코드 123456', '휴대폰 코드 123456',
    '재설정 코드 123456', '공유 코드 abc123def456',
    'STRIPE_KEY=abcdef123456secret', 'SENDGRID_KEY=abcdef123456secret',
    'SERVICE_KEY=abcdef123456secret', 'LICENSE_KEY=abcdef123456secret',
    '"clientKey": "abcdef123456secret"', '"serviceKey": "abcdef123456secret"',
    'https://example.com/cb?pass=abcdef123456',
    'https://example.com/cb?csrf=abcdef123456',
    'https://example.com/cb?sign=abcdef123456',
    'https://example.com/cb?bizNo=1234567890',
    'https://example.com/cb?ssn=123456789',
    're_' + 'a'.repeat(24), 'nfp_' + 'b'.repeat(30),
    'rnd_' + 'c'.repeat(24), 'tvly-' + 'd'.repeat(24),
    'AGE-SECRET-KEY-1' + 'Q'.repeat(58),
    '0x' + 'a1'.repeat(32) + ' 개인키',
  ];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t.slice(0, 50)} -> ${r.slice(0, 70)}`);
  }
  ok(!redactSecretsInText('주차장 코드 1234 입니다').includes('1234'), '주차장 코드 숫자 제거');
  ok(!redactSecretsInText('STRIPE_KEY=abcdef123456secret').includes('abcdef'), '*_KEY 값 제거');
  const normalTexts = ['주차장 위치 지하1층', '엘리베이터 예약 완료',
    '사물함 위치 2층', '창고 정리 완료', '사무실 이전', '경비실 방문',
    '금고 위치 안방', '로그인 완료', '공유 일정 확인',
    'monkey=banana', 'keyboard=기계식', 'serviceKeyName=메인',
    'https://example.com/cb?page=2', '입금 100만원', '계좌 확인 완료'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
  const bk = buildBackup({ cases: [{ id: 'c1', title: 'A', notes: '주차장 코드 1234' }], settings: {} });
  ok(backupHasSecrets(bk) === false, '가린 백업은 비밀 검사 통과');
}

// 3. 기본값이 채워진 값을 덮지 않음 (고른 쪽이 더 오래된 본)
{
  const customRates = JSON.parse(JSON.stringify(DEFAULT_RATES));
  customRates.labor.demolition += 7;
  const cur = { id: 'c1', title: 'A', trade: 'demolition', updatedAt: OLD,
    region: '안동', sizeValue: '24', sizeUnit: '평', bufferRate: DEFAULT_RATES.buffer,
    unitPriceSnapshot: JSON.parse(JSON.stringify(DEFAULT_RATES)),
    waste: { trucks: 0, heavy: false, assignMode: 'separated', actualCost: 0 },
    demolition: { mode: '', items: [], exterior: false, scopeConfirmed: false, bathIncluded: false, expectedDays: 0 },
    bathroom: { partialWaterproof: false }, wallpaper: { moldRemoval: false },
    asbestos: { insulation: 'no', areaSqm: 0 },
    dispatch: { time: '08:00', vehicle: '1톤 포터', safetyEdu: true, dayPay: '' } };
  const inc = { id: 'c1', title: 'A', trade: 'demolition', updatedAt: NEW,
    region: '포항', sizeValue: '24', sizeUnit: '㎡', bufferRate: 10,
    unitPriceSnapshot: customRates,
    waste: { trucks: 3, heavy: true, assignMode: 'combined', actualCost: 50 },
    demolition: { mode: 'strip', items: [], exterior: true, scopeConfirmed: true, bathIncluded: true, expectedDays: 4 },
    bathroom: { partialWaterproof: true }, wallpaper: { moldRemoval: true },
    asbestos: { insulation: 'yes', areaSqm: 40 },
    dispatch: { time: '07:30', vehicle: '2.5톤', safetyEdu: false, dayPay: '22' } };
  const m = M(cur, inc);
  ok(m.region === '포항' && m.sizeUnit === '㎡' && m.bufferRate === 10,
    '기본 지역·단위·예비비 채움');
  ok(m.unitPriceSnapshot.labor.demolition === customRates.labor.demolition,
    '기본 단가표 스냅샷이 맞춤 단가로 채워짐');
  ok(m.waste.heavy === true && m.waste.assignMode === 'combined', '폐기물 중량·배정 채움');
  ok(m.demolition.exterior && m.demolition.scopeConfirmed && m.demolition.bathIncluded,
    '철거 식별 표시 채움');
  ok(m.bathroom.partialWaterproof && m.wallpaper.moldRemoval, '부분방수·곰팡이제거 채움');
  ok(m.asbestos.insulation === 'yes' && Number(m.asbestos.areaSqm) === 40, '석면 단열·면적 채움');
  ok(m.dispatch.time === '07:30' && m.dispatch.vehicle === '2.5톤'
    && m.dispatch.safetyEdu === false, '배차 기본값 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.region === '안동' && explicit.bufferRate === DEFAULT_RATES.buffer
    && explicit.waste.heavy === false, '명시 선택 시 기본값 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.region === '안동' && newer.sizeUnit === '평' && newer.dispatch.time === '08:00',
    '더 최신인 고른 쪽 기본값 존중');
}

// 4. 삭제 표시 접미사 겹침·인부 별칭
{
  const variants = [
    { list: '입금내역서', id: 'p1' }, { list: '입금기록부', id: 'p1' },
    { list: 'paymentRecords', id: 'p1' }, { list: 'paymentsLogList', id: 'p1' },
  ];
  for (const t of variants) {
    const cur = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
      deletedRecords: [{ ...t, at: NEW }] };
    const inc = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
    ok(paidOf(M(cur, inc)) === 0, `삭제 표시 적용 ${JSON.stringify(t)}`);
    ok(paidOf(sanitizeStoredCase(cur)) === 0, `정화 삭제 표시 적용 ${JSON.stringify(t)}`);
  }
  const extra = { id: 'c1', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }],
    deletedRecords: [{ list: '추가작업줄', id: 'e1', at: NEW }] };
  ok(M(extra, { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: true }] })
    .extraLines.length === 0, '추가작업줄 삭제 표시 적용');
  for (const list of ['인부', '인건비', '출역']) {
    const cur = { id: 'c1', title: 'A',
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }],
      deletedRecords: [{ list, id: 'cr1', at: NEW }] };
    const inc = { id: 'c1', title: 'A', crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: true }] };
    ok(M(cur, inc).crewLog.length === 0, `${list} 삭제 표시 적용`);
    ok(sanitizeStoredCase(cur).crewLog.length === 0, `정화 ${list} 삭제 표시 적용`);
  }
}

// 5. 정화 — 승인/동의 불리언·철거인테리어·완공·폐기물포함·퍼센트
{
  const c = sanitizeStoredCase({ id: 'c1', title: 'A', trade: '철거/인테리어',
    stage: '완공', collection: '완납', marginRate: '25퍼센트', bufferRate: '8프로',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, clientDelta: 10, agreed: '승인' }],
    changeLogs: [{ id: 'ch1', amount: 10, type: 'increase', agreed: '동의함' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '입금완료' }],
    taxInvoice: '발행완료', includeVat: '부가세포함',
    survey: { wasteBasis: '폐기물포함' } });
  ok(c.trade === 'combined' && c.stage === 'closed' && c.collection === 'settled',
    '철거인테리어·완공·완납 복구');
  ok(c.marginRate === 25 && c.bufferRate === 8, '퍼센트·프로 비율 복구');
  ok(c.extraLines[0].agreed === true && c.changeLogs[0].agreed === true
    && c.crewLog[0].paid === true, '승인·동의·입금완료 표시 복구');
  ok(c.taxInvoice === true && c.includeVat === true, '발행완료·부가세포함 복구');
  ok(c.survey.wasteBasis === 'included' && c.survey.wasteIncluded === true,
    '폐기물포함 기준 복구');
  const no = sanitizeStoredCase({ id: 'c2', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: '미승인' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '입금전' }],
    taxInvoice: '발행전', includeVat: '부가세별도',
    survey: { wasteBasis: '폐기물별도' } });
  ok(no.extraLines[0].agreed === false && no.crewLog[0].paid === false
    && no.taxInvoice === false && no.includeVat === false, '미승인·입금전·발행전 거짓 복구');
  ok(no.survey.wasteBasis === 'excluded' && no.survey.wasteExcluded === true,
    '폐기물별도 기준 복구');
}

// 6. 지역·예비비·규모·철거표시·석면만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ region: '포항' }, { bufferRate: 10 }, { demolition: { exterior: true } }, { asbestos: { areaSqm: 40 } }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  const shell = { id: 'c9', title: 'A', trade: 'demolition', region: '안동',
    bufferRate: DEFAULT_RATES.buffer, demolition: { exterior: false },
    asbestos: { insulation: 'no' } };
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 0,
    '기본값 빈 껍데기 삭제 전파 유지');
}

// 7. 감싼 백업 배열 모양
{
  ok(parseBackupText(JSON.stringify({ items: [{ id: 'c1', title: 'A', paymentsLog: [{ amount: 1 }] }] }))?.rawCases.length === 1,
    'items 감싼 백업 복구');
  ok(parseBackupText(JSON.stringify({ 현장목록: [{ id: 'c1', title: 'A' }] }))?.rawCases.length === 1,
    '현장목록 감싼 백업 복구');
  ok(parseBackupText(JSON.stringify({ records: [{ id: 'c1', title: 'A' }] }))?.rawCases.length === 1,
    'records 감싼 백업 복구');
  ok(parseBackupText(JSON.stringify({ items: [{ name: 'x' }] })) === null,
    '현장 모양 아닌 items 거절 유지');
}

console.log(`round832 저장·병합 축 ${n}개 통과`);
