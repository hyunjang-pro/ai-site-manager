// 전수 25차 축2 회귀: 저장·병합·백업 — 순번 id 입금·백업 가림 사각·선택 존중·
// 체크 해제 부활·스칼라 돈 소실·재생성 억제·hasMoney 사각·절단 우선순위·
// 용량초과 백업 삭제·editJournal 붕괴·0원 입금·날짜 재기록·지문.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, mergeDeletedCases } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseMoneySummary, purgeTombstoned } from '../src/lib/merge.js';
import { sanitizeStoredCase, saveStateDetailed } from '../src/lib/storage.js';
import { STORAGE_KEY } from '../src/lib/constants.js';
import { normalizePaymentLog, paidOf } from '../src/lib/payments.js';
import { detectExternalChange, stateFingerprint } from '../src/lib/storageSync.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };

// 1. id 없는 입금 순번 어긋남 — 내용키 합집합으로 150만
{
  const sc = sanitizeStoredCase({ id: 'c1', title: 'A', trade: 'demolition', paymentsLog: [{ amount: 100, date: '2026-12-02', memo: '잔금' }] });
  const si = sanitizeStoredCase({ id: 'c1', title: 'B', trade: 'demolition', paymentsLog: [{ amount: 50, date: '2026-12-01', memo: '계약금' }, { amount: 100, date: '2026-12-02', memo: '잔금' }] });
  const m = applyMerge([sc], [si], {})[0];
  ok(paidOf(m) === 150, 'id 없는 입금 내용키 합집합 150만');
  ok(new Set(m.paymentsLog.map((p) => p.id)).size === m.paymentsLog.length, '병합 입금 id 중복 없음');
  // 동일 내용 2건 vs 1건은 다중집합으로 2건 유지
  const two = applyMerge(
    [{ id: 'c1', title: 'A', paymentsLog: [{ id: 'pay-0', amount: 100, date: '2026-12-01', memo: '계약금' }, { id: 'pay-1', amount: 100, date: '2026-12-01', memo: '계약금' }] }],
    [{ id: 'c1', title: 'B', paymentsLog: [{ id: 'pay-0', amount: 100, date: '2026-12-01', memo: '계약금' }] }], {})[0];
  ok(paidOf(two) === 200, '동일 입금 다중집합 유지');
}

// 2. 백업 문장 비밀값 가림 8종 + 오탐 방지
{
  const cases = ['입금계좌 국민은행 110123456789', '계좌번호: 국민 110-1234-567890', '카드번호 1234.5678.9012.3456',
    '사업자번호 123.45.67890', 'https://x.test/?api_key=abcd1234efgh5678',
    'data:text/plain,계좌번호 110-123-456789', 'AI' + 'za\u200bSyA1234567890abcdefghijklmnopqrstu', '계 좌 번 호 110-123-456789'];
  ok(cases.every((s) => redactSecretsInText(s) !== s), '백업 문장 가림 8종');
  ok(redactSecretsInText('data:image/png;base64,iVBORw0KGgo=') === 'data:image/png;base64,iVBORw0KGgo=', '사진 dataUrl 면제');
  ok(redactSecretsInText('비밀번호는 안 적음') === '비밀번호는 안 적음', '서술 오탐 방지');
  ok(redactSecretsInText('전화 010-1234-5678 금액 500만원') === '전화 010-1234-5678 금액 500만원', '전화·금액 유지');
}

// 3. 백업 비밀 키이름 + 키이름 자체가 비밀값 + 배열 속 비밀값 검사
{
  const keys = ['cardNumber', 'creditCard', 'cvv', 'iban', 'passportNo', '여권번호', 'api.key', 'pass word', '인증 키', '비밀 번호'];
  ok(keys.every((k) => buildBackup({ cases: [{ id: 'c1', [k]: 'VAL123456789' }] }, {}).cases[0][k] === undefined),
    '비밀 키이름 10종 제거');
  const keyName = buildBackup({ cases: [{ id: 'c1', ['AI' + 'SyA1234567890abcdefghijklmnopqrstu']: 'x' }] }, {}).cases[0];
  ok(!Object.keys(keyName).some((k) => k.startsWith('AI' + 'za')), '키 이름 자체가 비밀값이면 제거');
  ok(backupHasSecrets({ pin: [1234] }) === true, '배열 속 비밀값 검사');
  ok(backupHasSecrets(buildBackup({ cases: [{ id: 'c1', title: '현장' }] }, {})) === false, '정상 백업 오탐 없음');
}

// 4. 같은 id 입금 정정 — 사용자 선택 존중 (늦은 updatedAt가 덮지 않음)
{
  const cur = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100, date: '2026-12-01', memo: '입금', updatedAt: '2026-12-10' }] };
  const inc = { id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 50, date: '2026-12-01', memo: '입금', updatedAt: '2026-12-20' }] };
  ok(paidOf(applyMerge([cur], [inc], {})[0]) === 100, '기본 선택(이 폰) 금액 유지');
  ok(paidOf(applyMerge([cur], [inc], { c1: 'incoming' })[0]) === 50, '다른 쪽 선택 금액 유지');
}

// 5. 지급·게이트·안전 체크 해제 부활 방지
{
  const cur = { id: 'c1', title: 'A', crewLog: [{ id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: false, updatedAt: '2026-12-20' }],
    gates: { deposit: false, lift: { notice: false } }, safetyChecks: {}, evidence: { floor: false } };
  const inc = { id: 'c1', title: 'B', crewLog: [{ id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 22, paid: true, paidDate: '2026-12-02', updatedAt: '2026-12-02' }],
    gates: { deposit: true, lift: { notice: true } }, safetyChecks: { ppe: { done: true, date: '2026-12-01' } }, evidence: { floor: true } };
  const m = applyMerge([cur], [inc], {})[0];
  ok(m.crewLog[0].paid === false && m.crewLog[0].wageMan === 25 && !m.crewLog[0].paidDate, '최신 지급 해제 존중');
  ok(m.gates.deposit === false && m.gates.lift.notice === false, '게이트 명시 해제 존중');
  ok(!m.safetyChecks.ppe?.done, '안전 전부 해제 존중');
  ok(m.evidence.floor === false, '증거 명시 해제 존중');
  // 시각 없는 완료 표시는 기존대로 살린다 (기록 소실 방지)
  const kept = applyMerge(
    [{ id: 'c1', title: 'A', defectLog: [{ id: 'd1', date: '2026-12-01', text: '줄눈', done: false }] }],
    [{ id: 'c1', title: 'B', defectLog: [{ id: 'd1', date: '2026-12-01', text: '줄눈', done: true, doneDate: '2026-12-02' }] }], {})[0];
  ok(kept.defectLog[0].done === true, '시각 없는 완료 표시 보존');
  ok(analyzeMerge([cur], [inc]).conflicts[0].reasons.some((r) => r.kind === 'checks'), '체크 상태 차이 사유 표시');
}

// 6. 스칼라·맵 돈값 — 빈 쪽 채움 + 충돌 사유
{
  const cur = { id: 'c1', title: 'A', lineEdits: { tile: { amount: 100 } }, surveyAmounts: { bath: 50 } };
  const inc = { id: 'c1', title: 'B', negotiation: { proposal: 480 }, waste: { actualCost: 30 }, dispatch: { dayPay: 22 },
    lineEdits: { tile: { amount: 999 } }, surveyAmounts: { bath: 999 } };
  const m = applyMerge([cur], [inc], {})[0];
  ok(m.negotiation.proposal === 480 && m.waste.actualCost === 30 && m.dispatch.dayPay === 22, '스칼라 돈값 빈 쪽 채움');
  ok(m.lineEdits.tile.amount === 100 && m.surveyAmounts.bath === 50, '맵 돈값 고른 쪽 유지');
  const kinds = analyzeMerge([cur], [inc]).conflicts[0].reasons.map((r) => r.kind);
  ok(kinds.includes('scalarMoney') && kinds.includes('mapMoney'), '스칼라·맵 돈 충돌 사유');
}

// 7. 삭제 뒤 재생성 현장 — createdAt 비교
{
  const a = analyzeMerge([], [{ id: 'c1', title: '재생성', createdAt: '2026-12-20', updatedAt: '2026-12-20' }],
    { deletedHere: [{ id: 'c1', at: '2026-12-01' }] });
  const b = analyzeMerge([{ id: 'c1', title: '재생성', createdAt: '2026-12-20' }], [],
    { deletedThere: [{ id: 'c1', at: '2026-12-01' }] });
  ok(a.suppressedDeleted.length === 0 && a.added.length === 1, '재생성 현장 억제 안 함');
  ok(b.removedByDelete.length === 0, '재생성 현장 삭제 전파 안 함');
  ok(applyMerge([], [{ id: 'c1', title: '재생성', createdAt: '2026-12-20' }],
    {}, { deletedHere: [{ id: 'c1', at: '2026-12-01' }] }).length === 1, '재생성 현장 병합 유지');
  // 삭제일보다 먼저 만든 현장은 기존대로 억제
  ok(analyzeMerge([], [{ id: 'c1', title: '옛현장', createdAt: '2026-11-01' }],
    { deletedHere: [{ id: 'c1', at: '2026-12-01' }] }).suppressedDeleted.length === 1, '옛 현장 삭제 억제 유지');
}

// 8. preview·survey·waste만 있는 현장 삭제 전파 차단
{
  const rows = [{ id: 'c1', preview: { before: 'data:image/png;base64,xxx' } }, { id: 'c1', survey: { wasteIncluded: true } },
    { id: 'c1', waste: { trucks: 3, scopes: { floor: { on: true, area: 45 } } } }];
  ok(rows.every((c) => caseMoneySummary(c).recordCount > 0), 'preview/survey/waste 기록으로 셈');
  ok(rows.every((c) => analyzeMerge([], [c], { deletedHere: [{ id: 'c1' }] }).suppressedDeleted.length === 0),
    'preview/survey/waste 현장 삭제 전파 차단');
}

// 9. 정화 절단 — legacy 입금·합의 감소 우선 보존
{
  const pays = Array.from({ length: 1000 }, (_, i) => ({ id: `p${i}`, amount: 1, date: '2026-12-01' }));
  const c = sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', createdAt: '2020-01-01', paidAmount: 500, paymentsLog: pays });
  ok(c.paymentsLog.some((p) => p.id === 'legacy-paid') && paidOf(c) === 1499, 'legacy 누적 입금 우선 보존');
  const cls = Array.from({ length: 301 }, (_, i) => ({ id: `ch${i}`, amount: i === 0 ? 500 : 1, type: i === 0 ? 'decrease' : 'increase', agreed: true, date: i === 0 ? '2020-01-01' : '2026-12-01' }));
  const c2 = sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', changeLogs: cls });
  ok(c2.changeLogs.some((x) => x.id === 'ch0'), '합의 감소 기록 우선 보존');
}

// 10. 용량 초과 저장 최종 실패 시 백업 사본 복원
{
  const prev = JSON.stringify({ cases: [{ id: 'c1', title: '이전본' }], settings: {} });
  const backup = JSON.stringify({ cases: [{ id: 'c1', title: '백업본' }], settings: {} });
  const store = new Map([[STORAGE_KEY, prev], [`${STORAGE_KEY}.backup`, backup]]);
  const quota = prev.length + backup.length + 10;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, removeItem: (k) => store.delete(k),
    setItem: (k, v) => { const total = [...store.entries()].reduce((sum, [kk, vv]) => sum + (kk === k ? 0 : vv.length), 0) + String(v).length;
      if (total > quota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } store.set(k, String(v)); } };
  const r = saveStateDetailed({ cases: [{ id: 'c1', title: '새본', notes: 'x'.repeat(5000) }], settings: {} });
  ok(r.ok === false && store.has(`${STORAGE_KEY}.backup`), '용량초과 실패 시 백업 사본 유지');
  ok(JSON.parse(store.get(STORAGE_KEY)).cases[0].title === '이전본', '용량초과 실패 시 본저장 옛 본 유지');
  delete globalThis.localStorage;
}

// 11. editJournal 붕괴 + 0원 입금 제외
{
  const cur = { id: 'c1', title: 'A', editJournal: [{ at: '2026-12-01', label: '금액 수정', before: 100, after: 120 }] };
  const inc = { id: 'c1', title: 'B', editJournal: [{ at: '2026-12-01', label: '금액 수정', before: 120, after: 150 }] };
  ok(applyMerge([cur], [inc], {})[0].editJournal.length === 2, 'editJournal 연속 수정 2건 유지');
  ok(normalizePaymentLog([{ id: 'p1', amount: 0.04 }]).length === 0, '0원 반올림 입금 제외');
  ok(caseMoneySummary({ id: 'c1', paymentsLog: [{ id: 'p1', amount: 0.04 }] }).paymentCount === 0, '0원 입금 돈 기록 제외');
}

// 12. 삭제 뒤 날짜만 재기록 면제 (단계 id 재사용 포함)
{
  const paid = paidOf({ paymentsLog: [{ id: 'pay-stage-deposit', amount: 100, date: '2026-12-20', memo: '계약금', kind: 'deposit' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'pay-stage-deposit', at: '2026-12-01' }] });
  ok(paid === 100, '삭제 뒤 날짜 재기록 입금 유지');
  const dead = paidOf({ paymentsLog: [{ id: 'pay-stage-deposit', amount: 100, date: '2026-11-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'pay-stage-deposit', at: '2026-12-01' }] });
  ok(dead === 0, '삭제 전 입금은 기존대로 삭제');
  const purged = purgeTombstoned({ id: 'c1', paymentsLog: [{ id: 'pay-stage-deposit', amount: 100, date: '2026-12-20' }],
    deletedRecords: [{ list: 'paymentsLog', id: 'pay-stage-deposit', at: '2026-12-01' }] });
  ok(purged.paymentsLog.length === 1, '병합 정화에서도 날짜 재기록 유지');
}

// 13. deletedCases 재삭제 절단 — lib 병합 헬퍼 (App 인라인 식 교체 필요)
{
  const prev = Array.from({ length: 2000 }, (_, i) => ({ id: i === 0 ? 'cX' : `d${i}`, at: '2026-01-01' }));
  const out = mergeDeletedCases(prev, [{ id: 'cX', at: '2026-12-19' }, { id: 'dNew', at: '2026-12-19' }], []);
  ok(out.length === 2000 && out.some((x) => x.id === 'cX') && out.some((x) => x.id === 'dNew'),
    '재삭제·새 삭제 상한 절단에서 보존');
  ok(!mergeDeletedCases(prev, [], ['cX']).some((x) => x.id === 'cX'), '살아 있는 현장 삭제 기록 제외');
}

// 14. 외부 변경 감지 지문 — 키 순서·객체맵
{
  const cur = { cases: [{ id: 'c1', title: 'A' }], settings: { region: '안동' }, lastSaved: 't1' };
  const reordered = JSON.stringify({ settings: { region: '안동' }, cases: [{ title: 'A', id: 'c1' }], lastSaved: 't2' });
  ok(detectExternalChange(reordered, cur) === null, '키 순서만 다르면 충돌 아님');
  const objectMap = detectExternalChange(JSON.stringify({ cases: { c1: { id: 'c1', title: 'B' } } }), cur);
  ok(objectMap !== null && Array.isArray(objectMap.cases) && objectMap.cases[0].title === 'B', '객체맵 cases 외부 변경 감지');
  ok(stateFingerprint(cur) === stateFingerprint({ settings: { region: '안동' }, cases: [{ title: 'A', id: 'c1' }] }),
    '지문 키 순서 무관');
}

console.log(`round772-v469 ${n} checks ok`);
