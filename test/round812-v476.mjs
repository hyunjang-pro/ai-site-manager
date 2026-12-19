// 전수 29차 저장·병합 축 회귀: 출입/금고/카드/법인 비밀 키·메모 표지,
// 따옴표 JSON·환경변수식 대입·웹훅/쿠키/IBAN, 빈 범위·기본값이 채워진
// 값을 덮는 병합, 범위만 있는 현장 삭제 전파, 전각 숫자·yes/예 불리언·
// 한국어 공종/단계 정화, 금액 스칼라 상한·입금 비율 합, 감싼 백업·단일
// 현장 파일, 삭제 표시 목록명 별칭, 공유 참조 저장 소실, 순서 가짜 충돌.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, sanitizeImportedSettings } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseMoneySummary, caseFingerprint } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState, saveStateDetailed } from '../src/lib/storage.js';
import { stateFingerprint, detectExternalChange, storageUsage } from '../src/lib/storageSync.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];

// 1. 비밀 키 변형 제거 + 정상 키 보존
{
  const secretKeys = ['entranceCode', 'buildingCode', 'roomCode', 'safeCode', 'vaultCode',
    'alarmCode', 'keypadCode', 'verificationNumber', 'authPin', 'authNumber', 'businessId',
    'bizId', 'corpId', 'vatId', 'vatNumber', 'healthInsuranceNumber', 'decryptKey',
    'decryptionKey', 'hmacKey', 'sslKey', 'tlsKey', 'keyFile', 'certFile', 'seedWords',
    'accessValue', '카드번호', '신용카드번호', '체크카드번호', '법인번호', '법인등록번호',
    '금고번호', '현관코드', '출입코드', '보안번호', '공인인증서', '금융인증서', '건강보험번호'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['publicKey', 'entranceDate', 'entranceName', 'verificationStatus',
    'businessName', 'corpName', 'fileName', 'keyFileName', 'sslEnabled', '카드이름',
    '현관문', '출입구', '보안점검', '인증서종류'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 비밀값 형태 (키 모양 문자열은 런타임 조립)
{
  const secretTexts = [
    '현관 코드 1234 입니다', '출입 코드 1234# 입니다', '금고 번호 5678 입니다',
    '보안 번호 123456 입니다', '보안답변 abc123 입니다', '접근 키 abcdef123456 입니다',
    '액세스 키 abcdef123456 입니다', '"password": "abc123secret"',
    '"apiKey": "xyzsecret123"', '"비밀번호": "1234"', '비밀번호는 "abc" 입니다',
    'aws_secret_access_key = abcdef123456secret',
    'https://example.com/cb?signature=abc123secretvalue&x=1',
    'https://example.com/cb?sig=abc123secretvalue',
    'https://example.com/cb?accessKey=abc123secretvalue',
    'Cookie: session=abc123secretvalue; theme=dark',
    'Set-Cookie: sid=abc123secretvalue; Path=/',
    'https://hooks.' + 'slack.com/services/T12345678/B12345678/' + 'a'.repeat(24),
    'https://discord' + '.com/api/webhooks/123456789012345678/' + 'b'.repeat(60),
    '123456789:' + 'A'.repeat(35),
    'DE89' + '370400440532013000' + ' 로 송금',
    '계좌번호: "12-34-5678" 입니다', '카드번호는 1234 입니다',
    'gsk' + '_' + 'a'.repeat(30), 'xai' + '-' + 'b'.repeat(30),
    'sbp' + '_' + 'c'.repeat(30), 'pplx' + '-' + 'd'.repeat(30),
  ];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  ok(!redactSecretsInText('현관 코드 1234 입니다').includes('1234'), '현관 코드 숫자 제거');
  ok(!redactSecretsInText('"password": "abc123secret"').includes('abc123secret'), '따옴표 비밀번호 제거');
  const normalTexts = ['현관문 교체 30만원', '출입구 넓이 2m', '보안점검 완료',
    '카드 이름 국민카드', '입금 100만원 2026-12-20', '전화 010-1234-5678',
    '회의 코드명 알파', 'tokenCount=5', 'passwordChangedAt=2026-12-01',
    'secretaryName=김비서', 'apiKeyName=메인키', 'cookie: chocolate chip',
    'DE12' + '370400440532013000' + ' 주문번호'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
  const bk = buildBackup({ cases: [{ id: 'c1', title: 'A', notes: 'https://x.example/cb?accessKey=abc123secretvalue 현관 코드 1234' }], settings: {} });
  ok(backupHasSecrets(bk) === false, '가린 백업은 비밀 검사 통과');
}

// 3. 빈 범위·기본값이 채워진 값을 덮지 않음 (고른 쪽이 더 오래된 본)
{
  const cur = { id: 'c1', title: 'A', updatedAt: '2026-12-01', subScopes: [], excludedScopes: [],
    excludedWorks: [], taxInvoice: false, includeVat: false, fullInterior: false,
    finalQuote: false, wasteVehicle: '', protectSpots: 0, laborDays: 1,
    plaster: { heating: false, tile: false }, tileWork: { mode: 'both' },
    scheduleEdit: { days: '', mode: '' }, bid: null, subsidyCheck: {}, gateBypass: null,
    aiAnalysis: null, undoStack: [], smsStrength: true };
  const inc = { id: 'c1', title: 'A', updatedAt: '2026-12-10', subScopes: ['wallpaper'],
    excludedScopes: ['kitchen'], excludedWorks: ['몰딩'], taxInvoice: true, includeVat: true,
    fullInterior: true, finalQuote: true, wasteVehicle: '집게차', protectSpots: 5,
    laborDays: 3, plaster: { heating: true, tile: true }, tileWork: { mode: 'wallOnly' },
    scheduleEdit: { days: 2, mode: 'people' }, bid: { amount: 300 }, subsidyCheck: { a: true },
    gateBypass: { reason: 'x' }, aiAnalysis: { score: 1 }, undoStack: [{ at: 'x' }],
    smsStrength: false };
  const m = M(cur, inc);
  ok(m.subScopes.includes('wallpaper') && m.excludedScopes.includes('kitchen')
    && m.excludedWorks.includes('몰딩'), '빈 범위 목록 채움');
  ok(m.taxInvoice && m.includeVat && m.fullInterior && m.finalQuote, '세금·부가세·올수리·최종 표시 채움');
  ok(m.wasteVehicle === '집게차' && m.protectSpots === 5 && m.laborDays === 3, '차량·보양·인력 채움');
  ok(m.plaster.heating && m.plaster.tile && m.tileWork.mode === 'wallOnly', '미장·타일 답 채움');
  ok(m.scheduleEdit.days === 2 && m.bid.amount === 300 && m.subsidyCheck.a === true, '일정·입찰·지원금 체크 채움');
  ok(m.gateBypass.reason === 'x' && m.aiAnalysis.score === 1 && m.undoStack.length === 1, '우회·분석·되돌리기 채움');
  ok(m.smsStrength === false, '문자 강도 끔 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.subScopes.length === 0 && explicit.taxInvoice === false, '명시 선택 시 비움 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.subScopes.length === 0 && newer.taxInvoice === false, '더 최신인 고른 쪽 비움 존중');
}

// 4. 범위만 있는 현장도 기록 있는 현장이다
{
  ok(caseMoneySummary({ id: 'c9', title: 'A', subScopes: ['wallpaper'] }).recordCount > 0,
    '선택 범위만 있어도 기록 있음');
  ok(applyMerge([{ id: 'c9', title: 'A', subScopes: ['wallpaper'] }], [], {},
    { deletedThere: [{ id: 'c9', at: '2026-12-10' }] }).length === 1, '범위 현장 삭제 전파 차단');
  ok(applyMerge([], [{ title: 'A', subScopes: ['wallpaper'] }]).length === 1,
    'id 없는 범위 현장 병합 보존');
  ok(caseMoneySummary({ id: 'c9', title: 'A', plaster: { heating: true } }).recordCount > 0,
    '미장 답만 있어도 기록 있음');
}

// 5. 정화 변형 — 전각 숫자·yes/예 불리언·한국어 공종/단계·금액 상한
{
  const c = sanitizeStoredCase({ id: 'c1', title: 'A', trade: 'demolition', sizeValue: '２４평',
    marginRate: '２５%', distanceKm: '３０km', workDays: '３일', laborDays: '３일',
    paymentPlan: { deposit: '５０%', mid: 30, balance: 20 }, protectSpots: '５곳',
    extraLines: [{ id: 'e1', name: '추가', amount: 10, clientDelta: 10, agreed: 'yes', qty: '２개' }],
    changeLogs: [{ id: 'ch1', amount: 10, type: 'decrease', agreed: 'Y' }],
    crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: '예' }],
    gates: { deposit: 'yes' }, survey: { wasteIncluded: 'yes' }, evidence: { floor: 'yes' },
    negotiation: { proposal: 999999999, finalMan: '500만원' }, dispatch: { dayPay: 999999 },
    waste: { actualCost: 999999999 },
    clientName: { x: 1 }, clientPhone: 123, location: ['a'], notes: 456, createdAt: '2026-02-30' });
  ok(c.sizeValue === '24' && c.marginRate === 25 && c.distanceKm === 30, '전각 규모·마진·거리 복구');
  ok(c.workDays === 3 && c.laborDays === 3 && c.protectSpots === 5, '전각 일수·보양 복구');
  ok(c.paymentPlan.deposit === 50, '전각 입금 비율 복구');
  ok(c.extraLines[0].agreed === true && c.extraLines[0].qty === 2, 'yes 합의·전각 수량 복구');
  ok(c.changeLogs[0].agreed === true && c.crewLog[0].paid === true, 'Y/예 합의·지급 복구');
  ok(c.gates.deposit === true && c.survey.wasteBasis === 'included' && c.evidence.floor === true,
    'yes 게이트·답사·증거 복구');
  ok(c.negotiation.proposal === '1000000' && c.negotiation.finalMan === '500', '협상가 상한·문자열 복구');
  ok(c.dispatch.dayPay === '1000' && c.waste.actualCost === 100000, '일당·실비 상한');
  ok(c.clientName === '' && c.clientPhone === '123' && c.location === '' && c.notes === '456',
    '문자열 칸 타입 정리');
  ok(c.createdAt === '', '없는 만든 날짜 비움');
  const pp = sanitizeStoredCase({ id: 'c2', title: 'A', paymentPlan: { deposit: 100, mid: 100, balance: 100 } });
  ok(Math.abs(pp.paymentPlan.deposit + pp.paymentPlan.mid + pp.paymentPlan.balance - 100) < 0.2,
    '입금 비율 합 100으로 축소');
  const legit = sanitizeStoredCase({ id: 'c2', title: 'A', paymentPlan: { deposit: 50, mid: 0, balance: 50 } });
  ok(legit.paymentPlan.deposit === 50 && legit.paymentPlan.balance === 50, '정상 입금 비율 유지');
  const tr = sanitizeStoredCase({ id: 'c3', title: 'A', trade: '철거', stage: '시공중', collection: '계약금받음' });
  ok(tr.trade === 'demolition' && tr.stage === 'working' && tr.collection === 'deposit_paid',
    '한국어 공종·단계·수금 복구');
  const no = sanitizeStoredCase({ id: 'c4', title: 'A',
    extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: '아니오' }],
    bathroom: { mode: 'fixtureOnly', includeDemolition: 'false', includeWaste: 'no' },
    kitchen: { includeDemolition: '0' }, gates: { deposit: 'off' } });
  ok(no.extraLines[0].agreed === false && no.gates.deposit === false, '아니오/off 거짓 복구');
  ok(no.bathroom.includeDemolition === false && no.bathroom.includeWaste === false
    && no.kitchen.includeDemolition === false, '문자열 제외 답 보존');
}

// 6. 백업 파일 모양·삭제 기록 epoch 맵·설정 변형
{
  ok(parseBackupText(JSON.stringify({ id: 'c1', title: 'A', paymentsLog: [{ amount: 10 }] }))?.rawCases.length === 1,
    '현장 한 건 파일 복구');
  ok(parseBackupText(JSON.stringify({ data: { cases: [{ id: 'c1' }] } }))?.rawCases.length === 1,
    'data 감싼 백업 복구');
  ok(parseBackupText(JSON.stringify({ state: { cases: [{ id: 'c1' }] } }))?.rawCases.length === 1,
    'state 감싼 백업 복구');
  ok(parseBackupText('{"settings":{}}') === null, '현장 없는 파일 거절 유지');
  ok(parseBackupText('{"cases":null}') === null, 'cases null 거절 유지');
  ok(sanitizeDeletedCases({ c1: 1766000000000 })[0].at !== '', '삭제 epoch 맵값 보존');
  ok(mergeDeletedCases({ c1: 1766000000000 }, [], [])[0].at !== '', '병합 삭제 epoch 맵값 보존');
  const imported = sanitizeImportedSettings({ region: '포항', agencyFeeRate: '５%', useAi: 'true' },
    { region: '안동', agencyFeeRate: 10, useAi: false, apiKey: 'k' });
  ok(imported.agencyFeeRate === 5 && imported.useAi === true, '전각 소개비 설정 복구');
}

// 7. 삭제 표시 목록명 별칭 + 정정 사유
{
  const cur = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100, date: '2026-12-01' }],
    deletedRecords: [{ list: 'paymentLog', id: 'p1', at: '2026-12-10' }] };
  ok(paidOf(M(cur, { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100, date: '2026-12-01' }] })) === 0,
    'paymentLog 별칭 삭제 표시 적용');
  const kor = { ...cur, deletedRecords: [{ list: '입금', id: 'p1', at: '2026-12-10' }] };
  ok(paidOf(M(kor, { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] })) === 0,
    '한국어 목록명 삭제 표시 적용');
  ok(sanitizeStoredCase(cur).paymentsLog.length === 0, '정화 단계 별칭 삭제 표시 적용');
  const a = { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: '추가', amount: 10, clientDelta: 10, agreed: false }],
    changeLogs: [{ id: 'ch1', amount: 10, type: 'increase', agreed: true }] };
  const b = { id: 'c1', title: 'A', extraLines: [{ id: 'e1', name: '추가', amount: 10, clientDelta: 20, agreed: true }],
    changeLogs: [{ id: 'ch1', amount: 10, type: 'decrease', agreed: true }] };
  const reasons = analyzeMerge([a], [b]).conflicts[0].reasons;
  ok(reasons.some((r) => r.kind === 'correction' && r.label.includes('손님 몫')), '손님 몫 정정 사유');
  ok(reasons.some((r) => r.kind === 'correction' && r.label.includes('종류')), '증감 종류 정정 사유');
}

// 8. 공유 참조 저장·용량, 순서 가짜 충돌
{
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    key: (i) => [...store.keys()][i],
    get length() { return store.size; },
  };
  const sharedPlan = { deposit: 30, mid: 40, balance: 30 };
  const sharedLines = [{ id: 'e1', name: '추가', amount: 10, agreed: true }];
  const state = { cases: [
    { id: 'c1', title: 'A', paymentPlan: sharedPlan, extraLines: sharedLines },
    { id: 'c2', title: 'B', paymentPlan: sharedPlan, extraLines: sharedLines },
  ], settings: {}, deletedCases: [] };
  ok(saveStateDetailed(state).ok, '공유 참조 저장 성공');
  const loaded = loadState();
  ok(loaded.cases[1].paymentPlan.deposit === 30 && loaded.cases[1].extraLines.length === 1,
    '공유 참조 두 번째 현장 값 보존');
  ok(storageUsage(state).chars === storageUsage(JSON.parse(JSON.stringify(state))).chars,
    '공유 참조 용량 정확히 셈');
  const cyc = { id: 'c1', title: 'A' }; cyc.self = cyc;
  ok(saveStateDetailed({ cases: [cyc], settings: {}, deletedCases: [] }).ok, '순환 참조 저장 성공 유지');

  const stateA = { cases: [{ id: 'c1', subScopes: ['a', 'b'], excludedWorks: ['x', 'y'],
    demolition: { items: [{ id: 'i1' }, { id: 'i2' }] }, design: { details: [{ id: 'd1' }, { id: 'd2' }] } }], settings: {} };
  const stateB = { cases: [{ id: 'c1', subScopes: ['b', 'a'], excludedWorks: ['y', 'x'],
    demolition: { items: [{ id: 'i2' }, { id: 'i1' }] }, design: { details: [{ id: 'd2' }, { id: 'd1' }] } }], settings: {} };
  ok(stateFingerprint(stateA) === stateFingerprint(stateB), '범위·항목 순서 무관 상태 지문');
  ok(detectExternalChange(JSON.stringify(stateB), stateA) === null, '순서만 다른 외부 본 충돌 아님');
  ok(caseFingerprint(stateA.cases[0]) === caseFingerprint(stateB.cases[0]), '범위 순서 무관 현장 지문');
}

console.log(`round812 저장·병합 축 ${n}개 통과`);
