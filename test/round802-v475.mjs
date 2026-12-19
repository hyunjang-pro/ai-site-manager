// 전수 28차 저장·병합 축 회귀: 비밀 키·메모 비밀값 변형(식별번호·2차 인증·
// 출입 코드·서비스 키 접두사·URL 파라미터·띄어 쓴 계좌·CVC), id 없는 현장
// 병합 소실, 빈 칸이 채워진 값(연락처·규모·식별 답)을 덮는 병합, 규모·공종·
// 단가표 충돌 사유, 금액 표기 이중합산, 메타 복사본 이중합산, 극단값 상한,
// 초기화 잔존 사본, 다른 화면 설정 채택, 기록 순서 가짜 충돌.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, mergeDeletedCases } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseFingerprint } from '../src/lib/merge.js';
import { sanitizeStoredCase, dedupeCaseIds, loadState, resetState } from '../src/lib/storage.js';
import { STORAGE_KEY } from '../src/lib/constants.js';
import { paidOf } from '../src/lib/payments.js';
import { adoptExternalSettings, detectExternalChange, stateFingerprint } from '../src/lib/storageSync.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];

// 1. 비밀 키 변형 제거 + 정상 키 보존
{
  const secretKeys = ['residentId', 'nationalId', 'personalId', 'idNumber', 'licenseKey',
    'productKey', 'activationKey', 'twoFactorCode', '2faCode', 'mfaCode', 'securityAnswer',
    'authenticator', 'cryptoWallet', 'walletAddress', 'cardExpiryDate', '인증코드', '보안코드',
    '통장번호', '현관비번', 'totp', 'signingCert', 'lockCode', 'gateCode', 'entryCode',
    'accessCode', 'adminCode', 'masterCode', 'webhookUrl', 'databaseUrl', 'connectionString',
    'dsn', 'gpgKey', 'pgpKey', 'salt', 'hash'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['accountantName', 'secretaryName', 'tokenCount', 'keyLog', 'seedMoney',
    'backupDate', 'expiryDate', 'clientId', 'saltAmount', 'hashTag', 'gateCode2', 'entryDate',
    'accessLog', 'lockDate', 'cardName', 'bankName', 'licensePlate', 'productName',
    'walletName', 'clientName', 'serviceName', 'masterName', 'adminName', 'certDate'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 속 비밀값 형태
{
  const secretTexts = [
    'stripe sk_' + 'live_' + 'A'.repeat(24) + ' 입니다',
    'wh' + 'sec_' + 'b'.repeat(24),
    'gl' + 'pat-' + 'c'.repeat(20),
    'npm_abcdefghijklmnopqrstuvwxyz1234567890',
    'sh' + 'pat_' + 'd'.repeat(24),
    'SG.abcdefghijklmnopqrstuv.abcdefghijklmnopqrstuvwxyz1234567890abc',
    'https://example.com/cb?session_id=abc123secretvalue&x=1',
    'https://example.com/cb?code=authcodevalue123&x=1',
    'https://example.com/cb?pin=1234&x=1',
    '110 123 456789 로 입금하세요',
    '카드 유효기간 12/28 CVC 123',
    '비밀번호는 abc 입니다',
  ];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  ok(!redactSecretsInText('110 123 456789 로 입금하세요').includes('456789'), '띄어 쓴 계좌 숫자 제거');
  ok(!redactSecretsInText('카드 유효기간 12/28 CVC 123').includes('12/28'), '유효기간 제거');
  for (const t of ['전화 010-1234-5678 금액 300만원 날짜 2026-12-19',
    '전화 010 1234 5678 로 연락하세요',
    '비밀번호 변경일 2026-12-19, 비밀번호는 안 적음',
    '서류 만료일 2027-01-10, 공사보험 갱신']) {
    ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
  }
}

// 3. 백업 파일 인코딩 래핑
{
  const triple = JSON.stringify(JSON.stringify(JSON.stringify({ cases: [{ id: 'c1' }] })));
  ok(parseBackupText(triple)?.rawCases[0]?.id === 'c1', '삼중 인코딩 백업 복구');
  ok(parseBackupText('{"cases":null}') === null, '현장 없는 파일 거절');
}

// 4. id 없는 현장 병합 소실 방지
{
  const cur = [{ id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] }];
  const inc = [{ title: 'B현장', clientPhone: '010-1111-2222', paymentsLog: [{ id: 'p9', amount: 50 }] }];
  const merged = applyMerge(cur, inc);
  ok(merged.length === 2, 'id 없는 다른 쪽 현장 보존');
  ok(merged.some((c) => c.title === 'B현장' && paidOf(c) === 50), 'id 없는 현장 입금 보존');
  ok(analyzeMerge(cur, inc).added.length === 1, 'id 없는 현장 분석 표시');
  const again = applyMerge(merged, inc);
  ok(again.length === 2, 'id 없는 현장 재병합 중복 없음');
}

// 5. 빈 칸이 채워진 값을 덮지 않음 (고른 쪽이 더 오래된 본)
{
  const cur = { id: 'c1', title: '새 현장', clientName: '', clientPhone: '', location: '',
    notes: '', sizeValue: '', sizeUnit: '평', sizeUnknown: true, survey: {},
    bathroom: { mode: '', method: '', methodAnswered: false },
    wallpaper: { baseTier: '', baseTierAnswered: false },
    demolition: { scopeKind: '', items: [] }, dispatch: { meeting: '', date: '', dayPay: '' },
    waste: { trucks: '', scopes: {} }, startDate: '', workDays: '', paymentsLog: [],
    updatedAt: '2026-12-01' };
  const inc = { id: 'c1', title: '안동 24평 상가', clientName: '김사장',
    clientPhone: '010-1234-5678', location: '안동시', notes: '메모', sizeValue: '24',
    sizeUnit: '평', survey: { wasteIncluded: true, wasteBasis: 'included' },
    bathroom: { mode: 'fixtureOnly', method: 'full', methodAnswered: true },
    wallpaper: { baseTier: 'mid', baseTierAnswered: true },
    demolition: { scopeKind: 'strip', items: [] },
    dispatch: { meeting: '현장 앞', date: '2026-12-20', dayPay: '22' },
    waste: { trucks: 2, scopes: { floor: { on: true, area: 50 } } },
    startDate: '2026-12-21', workDays: 3, paymentsLog: [], updatedAt: '2026-12-10' };
  const m = M(cur, inc);
  ok(m.title === '안동 24평 상가' && m.clientName === '김사장' && m.clientPhone === '010-1234-5678',
    '손님 정보 빈 칸 채움');
  ok(m.sizeValue === '24' && m.sizeUnknown === false, '규모 빈 칸 채움');
  ok(m.survey.wasteBasis === 'included' && m.survey.wasteIncluded === true, '답사 답 빈 칸 채움');
  ok(m.bathroom.mode === 'fixtureOnly' && m.bathroom.methodAnswered === true, '욕실 식별 답+답함 표시 채움');
  ok(m.wallpaper.baseTier === 'mid' && m.wallpaper.baseTierAnswered === true, '도배 식별 답 채움');
  ok(m.demolition.scopeKind === 'strip', '철거 범위 답 채움');
  ok(m.dispatch.meeting === '현장 앞' && m.dispatch.date === '2026-12-20', '집결 정보 채움');
  ok(m.waste.trucks === 2 && m.waste.scopes.floor.on === true, '폐기물 계획 채움');
  ok(m.startDate === '2026-12-21' && m.workDays === 3, '일정 빈 칸 채움');
  // 명시 선택에서는 비운 값을 존중한다
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.clientPhone === '' && explicit.sizeValue === '', '명시 선택 시 비움 존중');
  // 고른 쪽에 값이 있으면 그 값이 남는다
  const filled = M({ ...cur, clientPhone: '010-9999-8888' }, inc);
  ok(filled.clientPhone === '010-9999-8888', '채워진 고른 쪽 값 유지');
}

// 6. 규모·공종·범위·단가표·연락처·식별 답 충돌 사유
{
  const a = { id: 'c1', title: 'A', sizeValue: '24', sizeUnit: '평', trade: 'demolition',
    excludedScopes: [], unitPriceSnapshot: { buffer: 6 }, customPlan: { people: '' },
    clientName: '김', clientPhone: '010-1', survey: {} };
  const b = { id: 'c1', title: 'A', sizeValue: '32', sizeUnit: '평', trade: 'interior',
    excludedScopes: ['wallpaper'], unitPriceSnapshot: { buffer: 20 },
    customPlan: { people: '4' }, clientName: '김', clientPhone: '010-2',
    survey: { wasteIncluded: true } };
  const kinds = analyzeMerge([a], [b]).conflicts[0].reasons.map((r) => r.kind);
  for (const k of ['size', 'scopes', 'snapshot', 'customPlan', 'client', 'identify']) {
    ok(kinds.includes(k), `충돌 사유 ${k}`);
  }
}

// 7. 금액 표기 변형 이중합산 방지
{
  const cur = { id: 'c1', title: 'A', paymentsLog: [{ amount: 100, date: '2026-12-01', memo: '계약금' }] };
  const inc = { id: 'c1', title: 'A', paymentsLog: [{ amount: '100만원', date: '2026-12-01', memo: '계약금' }] };
  ok(paidOf(M(cur, inc)) === 100, '입금 표기 변형 한 건');
  const cur2 = { id: 'c1', title: 'A', paymentsLog: [{ id: 'pay-0', amount: 100, date: '2026-12-01', memo: '계약금' }] };
  const inc2 = { id: 'c1', title: 'A', paymentsLog: [{ id: 'pay-0', amount: '1,000,000', date: '2026-12-01', memo: '계약금' }] };
  ok(paidOf(M(cur2, inc2)) === 100, '원 단위 표기 입금 한 건');
  const cur3 = { id: 'c1', title: 'A', extraLines: [{ name: '추가작업', amount: 10, agreed: true, clientDelta: 10 }] };
  const inc3 = { id: 'c1', title: 'A', extraLines: [{ name: '추가작업', amount: '10만원', agreed: true, clientDelta: '10만원' }] };
  ok(M(cur3, inc3).extraLines.length === 1, '추가작업 표기 변형 한 건');
  // 옛 삭제 표시(금액 표기 포함)도 새 키에 닿는다
  const withTomb = { id: 'c1', title: 'A',
    extraLines: [{ name: '추가작업', amount: 10, agreed: true, clientDelta: 10 }],
    deletedRecords: [{ list: 'extraLines', id: '추가작업|10만원', at: '2026-12-19' }] };
  ok(M(withTomb, { id: 'c1', title: 'A', extraLines: [] }).extraLines.length === 0,
    '옛 표기 삭제 표시 적용');
}

// 8. 메타만 다른 복사본 접기
{
  const base = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] };
  const tombCopy = { ...base, deletedRecords: [{ list: 'paymentsLog', id: 'p1', at: '2026-12-19' }] };
  const out = dedupeCaseIds([base, tombCopy]);
  ok(out.length === 1 && paidOf(out[0]) === 0, '삭제 표시 복사본 한 건으로 접고 표시 유지');
  const truncCopy = { ...base, truncatedRecords: [{ list: 'photos', dropped: 3 }], needsCheck: true };
  ok(dedupeCaseIds([base, truncCopy]).length === 1, '절단 표시 복사본 한 건');
  const different = { ...base, paymentsLog: [{ id: 'p2', amount: 50 }] };
  ok(dedupeCaseIds([base, different]).length === 2, '다른 내용 같은 id는 둘 다 보존');
}

// 9. 정화 극단값·타입
{
  const c = sanitizeStoredCase({ id: 'c1', title: 'A',
    lifting: { floor: '999층', carryDistance: 999999 },
    waste: { trucks: 9999, scopes: { floor: { on: true, area: 99999999 } } },
    distanceKm: '99999km',
    photos: [{ id: 'ph1', name: 'a', dataUrl: { evil: 1 } }, { id: 'ph2', name: 'b', dataUrl: 12345 }],
    preview: { before: 12345, after: { x: 1 } },
    crew: [{ role: '인부', people: '4명', days: '3일' }, { role: '인부', people: '99999명', days: '9999일' }] });
  ok(c.lifting.floor === 200 && c.lifting.carryDistance === 2000, '층수·반출거리 상한');
  ok(c.waste.trucks === 100 && c.waste.scopes.floor.area === 100000, '폐기물 대수·면적 상한');
  ok(c.distanceKm === 2000, '이동거리 상한');
  ok(c.photos.every((p) => p.dataUrl === '') && c.photos[0].name === 'a', '사진 본문 타입 정리·이름 보존');
  ok(c.preview.before === '' && c.preview.after === '', '미리보기 타입 정리');
  ok(c.crew[0].people === 4 && c.crew[0].days === 3, '인원 계획 단위 문자열 복구');
  ok(c.crew[1].people === 500 && c.crew[1].days === 365, '인원 계획 상한');
  const under = sanitizeStoredCase({ id: 'c2', title: 'B', lifting: { floor: '지하2층' } });
  ok(under.lifting.floor === -2, '지하 층수 복구');
}

// 10. 저장 복구·초기화 잔존
{
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const syncKeys = () => {
    for (const k of Object.keys(globalThis.localStorage)) {
      if (!['getItem', 'setItem', 'removeItem'].includes(k)) delete globalThis.localStorage[k];
    }
    for (const [k, v] of store) globalThis.localStorage[k] = v;
  };
  const origSet = globalThis.localStorage.setItem;
  const origDel = globalThis.localStorage.removeItem;
  globalThis.localStorage.setItem = (k, v) => { origSet(k, v); syncKeys(); };
  globalThis.localStorage.removeItem = (k) => { origDel(k); syncKeys(); };

  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    cases: [{ id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] }],
    deletedCases: [{ id: 'c1', at: '2026-12-19' }, { id: 'c9', at: '2026-12-19' }],
    settings: {},
  }));
  const loaded = loadState();
  ok(loaded.cases.length === 1 && loaded.deletedCases.length === 1
    && loaded.deletedCases[0].id === 'c9', '살아 있는 현장 삭제 기록 제거');

  localStorage.setItem(STORAGE_KEY, '{corrupt');
  loadState();
  ok([...store.keys()].some((k) => k.includes('.corrupt-')), '깨진 본 사본 보관');
  resetState();
  ok(store.size === 0, '초기화 후 장부 사본 잔존 없음');
  delete globalThis.localStorage;
}

// 11. 다른 화면 설정 채택
{
  const baseline = { region: '안동', agencyFeeRate: 10, useAi: false, apiKey: 'old', rates: { buffer: 6 } };
  const external = { region: '포항', agencyFeeRate: 5, useAi: true, apiKey: 'new', rates: { buffer: 12 } };
  const adopted = adoptExternalSettings(external, { ...baseline }, baseline);
  ok(adopted && adopted.region === '포항' && adopted.rates.buffer === 12 && adopted.apiKey === 'new',
    '다른 화면 설정 채택');
  const editedHere = { ...baseline, region: '구미' };
  ok(adoptExternalSettings(external, editedHere, baseline) === null,
    '이 화면에서 설정을 건드렸으면 유지');
  ok(adoptExternalSettings({ ...baseline }, { ...baseline }, baseline) === null, '같은 설정이면 채택 없음');
  ok(adoptExternalSettings(null, baseline, baseline) === null, '설정 없는 외부 본 무시');
  const emptyKey = adoptExternalSettings({ ...external, apiKey: '' }, { ...baseline }, baseline);
  ok(emptyKey.apiKey === 'old', '빈 키로 덮지 않음');
}

// 12. 기록 순서만 다른 본은 충돌 아님
{
  const a = { id: 'c1', title: 'A',
    paymentsLog: [{ id: 'p1', amount: 100 }, { id: 'p2', amount: 50 }],
    deletedRecords: [{ list: 'crewLog', id: 'x', at: '' }, { list: 'crewLog', id: 'y', at: '' }] };
  const b = { id: 'c1', title: 'A',
    paymentsLog: [{ id: 'p2', amount: 50 }, { id: 'p1', amount: 100 }],
    deletedRecords: [{ list: 'crewLog', id: 'y', at: '' }, { list: 'crewLog', id: 'x', at: '' }] };
  ok(caseFingerprint(a) === caseFingerprint(b), '기록 순서 무관 지문');
  ok(analyzeMerge([a], [b]).identical === 1, '순서만 다른 현장 동일 판정');
  const stateA = { cases: [a], settings: {}, deletedCases: [] };
  const stateB = { cases: [b], settings: {}, deletedCases: [] };
  ok(stateFingerprint(stateA) === stateFingerprint(stateB), '상태 지문 순서 무관');
  ok(detectExternalChange(JSON.stringify(stateB), stateA) === null, '순서만 다른 외부 본 충돌 아님');
}

// 13. 통째 교체에서도 삭제 기록 병합 (화면 연결 확인)
{
  const kept = mergeDeletedCases([{ id: 'cOld', at: '2026-12-01' }], [], new Set(['c1']));
  ok(kept.length === 1 && kept[0].id === 'cOld', '이 폰 삭제 기록 유지');
  const settingsSrc = readFileSync(new URL('../src/components/SettingsModal.jsx', import.meta.url), 'utf8');
  ok((settingsSrc.match(/mergeDeletedCases\(prev\.deletedCases/g) || []).length >= 2,
    '합치기·통째 교체 모두 삭제 기록 병합');
  const appSrc = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  ok(appSrc.includes('adoptExternalSettings('), '다른 화면 병합 시 설정 채택 연결');
}

console.log(`round802 저장·병합 축 회귀 ${n}건 통과`);
