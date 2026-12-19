// 전수 17차 회귀: 백업 비밀키 변형·병합 돈 판정·완료 플래그·입금 이중합산·규모 단위·원 단위 문자열
import assert from 'node:assert';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { normalizePaymentLog, paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };

// 백업 비밀키 한국어·변형
const bk = buildBackup({ cases: [{ id: 'a', 계좌번호: '110-1', 사업자번호: '123', 비밀번호: 'x', acctNo: '1', businessRegistrationNumber: '2', authKey: 'k', sessionId: 's', otp: '123456', businessName: '우리집' }] }, {});
const txt = JSON.stringify(bk);
ok(!txt.includes('110-1') && !txt.includes('businessRegistrationNumber') && !txt.includes('authKey'), '백업 비밀키 제거');
ok(txt.includes('우리집'), '업체명은 유지');
ok(backupHasSecrets({ a: { 계좌번호: '110' } }) === true, '검사 한국어');
ok(backupHasSecrets({ a: { acctNo: '110' } }) === true, '검사 acctNo');

// 병합 돈 판정: crewLog만 있는 현장 삭제 전파 차단
const cur = [{ id: 'x', title: '현장', crewLog: [{ id: 'c1', paid: true }] }];
const an = analyzeMerge(cur, [], { deletedThere: [{ id: 'x' }] });
ok(an.removedByDelete.length === 0 && an.conflicts.length === 1, 'crewLog 현장 삭제 차단');
const an2 = analyzeMerge([{ id: 'y', title: '현장', photos: [{ id: 'p' }] }], [], { deletedThere: [{ id: 'y' }] });
ok(an2.removedByDelete.length === 0, '사진 현장 삭제 차단');

// 완료 플래그 OR (같은 id, 다른 쪽만 paid)
const merged = applyMerge(
  [{ id: 'x', title: 'A', crewLog: [{ id: 'c1', paid: false }] }],
  [{ id: 'x', title: 'B', crewLog: [{ id: 'c1', paid: true }] }], {});
ok(merged[0].crewLog[0].paid === true, 'crewLog paid OR');
const merged2 = applyMerge(
  [{ id: 'x', title: 'A', deliveryLog: [{ id: 'd1', received: false }] }],
  [{ id: 'x', title: 'B', deliveryLog: [{ id: 'd1', received: true }] }], {});
ok(merged2[0].deliveryLog[0].received === true, 'deliveryLog received OR');

// 입금 이중합산 방지
const mp = applyMerge(
  [{ id: 'x', title: 'A', paidAmount: 100, paymentsLog: [] }],
  [{ id: 'x', title: 'B', paymentsLog: [{ id: 'legacy-paid', amount: 100 }, { id: 'p2', amount: 50 }] }], {});
ok(paidOf(mp[0]) === 150, `입금 이중합산 ${paidOf(mp[0])}`);

// 규모 단위 변형
ok(sanitizeStoredCase({ trade: 'demolition', sizeValue: '79 sqm' }).sizeUnit === '㎡', 'sqm');
ok(sanitizeStoredCase({ trade: 'demolition', sizeValue: '79평방미터' }).sizeUnit === '㎡', '평방미터');
ok(sanitizeStoredCase({ trade: 'demolition', sizeValue: '24', sizeUnit: '칸' }).sizeUnknown === true, '철거 칸 미정');
ok(sanitizeStoredCase({ trade: 'demolition', sizeValue: '24', subScopes: ['wallpaper', 'wallpaper'] }).subScopes.length === 1, 'subScopes 중복 제거');

// id 안정성
const id1 = sanitizeStoredCase({ trade: 'demolition', title: '같은 현장', sizeValue: '24' }).id;
const id2 = sanitizeStoredCase({ trade: 'demolition', title: '같은 현장', sizeValue: '24' }).id;
ok(id1 === id2, 'id 결정적');

// 원 단위 숫자 문자열
ok(sanitizeStoredCase({ trade: 'demolition', calledPrice: '5000000' }).calledPrice === '500', 'calledPrice 원 단위');
ok(normalizePaymentLog([{ id: 'p', amount: '1000000' }])[0].amount === 100, '입금 원 단위');

console.log(`round691-v450 ${n} checks ok`);
