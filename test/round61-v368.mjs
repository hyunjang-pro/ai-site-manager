// 라운드61~65 회귀: 보여주기 모드·저장 예산·백업 분리·공유 만료·동결 측정
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { prunePhotosForStorage, photoChars } from '../src/lib/storage.js';
import { buildBackup, backupHasSecrets, supplierFromBackup } from '../src/lib/backup.js';
import { buildSharePayload, encodeShare, decodeShare, SHARE_LINK_TTL_MS } from '../src/lib/share.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { FROZEN_VALIDATION_IDS } from '../src/lib/frozenValidation.js';
import { measureFrozen } from '../src/lib/frozenMeasure.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { newCase } from '../src/lib/storage.js';

let pass = 0; let fail = 0;
const ok = (cond, label) => { if (cond) { pass += 1; } else { fail += 1; console.error('FAIL', label); } };

// 61 보여주기 모드: 내부 필드·금지어가 모델에 없다
{
  const c = { ...newCase('demolition'), sizeValue: 24, sizeUnit: '평', title: '테스트 상가 철거', clientName: '김사장', location: '안동' };
  const calc = computeEstimate(c);
  const model = buildShowModel(c, calc, null, null);
  ok(model.total > 0, '보여주기 합계 있음');
  ok(showModelLeaks(model).length === 0, `보여주기 금지어 없음 (${showModelLeaks(model).join(',')})`);
  ok(!('supplierAccount' in model) && !JSON.stringify(model).includes('bizNo'), '계좌·사업자번호 필드 없음');
  ok(model.lines.length > 0, '손님 줄 있음');
}

// 62 사진 예산: 오래된 정산 현장부터 비우고 장부 숫자는 그대로
{
  const big = 'x'.repeat(900000);
  const state = { cases: [
    { id: 'old', stage: 'closed', collection: 'settled', updatedAt: '2026-01-01', customClientPrice: 300, photos: [{ name: 'a', dataUrl: big }, { name: 'b', dataUrl: big }] },
    { id: 'new', stage: 'prelim', updatedAt: '2026-12-16', customClientPrice: 500, photos: [{ name: 'c', dataUrl: big }, { name: 'd', dataUrl: big }] },
  ] };
  const { state: pruned, stripped } = prunePhotosForStorage(state, 2_000_000);
  ok(photoChars(pruned) <= 2_000_000, '예산 안으로 줄음');
  ok(stripped >= 2, '오래된 사진부터 비움');
  ok(pruned.cases[1].photos[0].dataUrl.length > 0, '새 현장 사진 유지');
  ok(pruned.cases[0].customClientPrice === 300 && pruned.cases[0].photos[0].name === 'a', '숫자·사진 이름 유지');
  const untouched = prunePhotosForStorage(state, 10_000_000);
  ok(untouched.stripped === 0 && untouched.state === state, '예산 안이면 무변경');
}

// 62 백업 분리: apiKey·계좌·사업자번호 제외, 불러오기 시 기존 비밀값 유지
{
  const backup = buildBackup(
    { cases: [], settings: { apiKey: 'TESTKEY-round61', region: '안동' } },
    { name: '업체', owner: '대표', phone: '010', address: '안동', account: '농협 123', bizNo: '123-45' },
  );
  ok(!backupHasSecrets(backup), '백업에 비밀값 없음');
  ok(backup.supplierPublic.name === '업체', '공개 업체 정보 포함');
  const restored = supplierFromBackup(backup, { name: '', account: '기존계좌', bizNo: '기존번호' });
  ok(restored.account === '기존계좌' && restored.bizNo === '기존번호' && restored.name === '업체', '불러오기 시 기존 계좌·번호 유지');
}

// 62 공유 링크 만료: 7일 지난 링크는 적용 안 됨
{
  const payload = buildSharePayload({ region: '안동', rates: {} }, { name: '업체' });
  ok(decodeShare(encodeShare(payload))?.s?.region === '안동', '새 링크 적용 가능');
  const old = { ...payload, t: Date.now() - SHARE_LINK_TTL_MS - 1000, exp: Date.now() - 1000 };
  ok(decodeShare(encodeShare(old)) === null, '만료 링크 거부');
  const legacyOld = { v: 2, s: { region: '안동' }, t: Date.now() - SHARE_LINK_TTL_MS - 1000 };
  ok(decodeShare(encodeShare(legacyOld)) === null, 'exp 없는 옛 링크도 t 기준 만료');
}

// 63 동결 측정: 결정적 재현 + 표본 수 고정
{
  const r1 = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
  const r2 = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
  ok(JSON.stringify(r1.measured) === JSON.stringify(r2.measured), '동결 측정 결정적');
  ok(r1.measured.n === 33, `동결 측정 표본 33건 (실제 ${r1.measured.n})`);
  ok(r1.excludedNonPyungN === 5, '주방·욕실 등 비평당 공종 제외 5건');
  ok(r1.measured.mape > 0 && r1.measured.wmape2 >= r1.measured.mape, '비대칭 손실이 MAPE 이상');
  console.log('동결 측정 v1:', JSON.stringify(r1.measured), JSON.stringify(r1.byTrade));
}

console.log(`round61-v368: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
