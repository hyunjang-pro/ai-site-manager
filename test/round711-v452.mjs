// 전수 19차 회귀: 계약서 게이트·보여주기 필드 정화·보양 상한·객체맵 기록 복구
import assert from 'node:assert';
import { docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { sanitizeStoredCase, composeCase } from '../src/lib/storage.js';
import { classifyRequest } from '../src/lib/classify.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = () => {
  const r = classifyRequest('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
// 계약서 식별 미완 차단
const c1 = mk();
Object.assign(c1, { clientName: '홍길동', contractDate: '2026-12-20', businessName: '우리집' });
const calc1 = computeEstimate(c1);
ok(calc1.identifyComplete === false, '식별 미완 전제');
ok(docGate(c1, calc1, 'contract').ok === false, '계약서 식별 게이트');
// 보여주기 필드 정화
const c2 = mk();
c2.clientName = '원가300 마진40';
c2.excludedScopes = ['x:하한350'];
const calc2 = computeEstimate(c2);
const model = buildShowModel(c2, calc2, null, null);
ok(showModelLeaks(model).length === 0, `보여주기 누출 ${showModelLeaks(model)}`);
ok(!JSON.stringify(model).includes('원가300'), '보여주기 원문 차단');
// 보양 상한
ok(sanitizeStoredCase({ trade: 'demolition', protectSpots: 99999 }).protectSpots === 30, '보양 곳수 상한');
// 객체맵 기록 복구
const c3 = sanitizeStoredCase({ trade: 'demolition', paymentsLog: { p1: { id: 'p1', amount: 100, memo: '계약금' } }, extraLines: { e1: { id: 'e1', name: '추가', amount: 10, agreed: true } } });
ok(paidOf(c3) === 100, `객체맵 입금 복구 ${paidOf(c3)}`);
ok(c3.extraLines.length === 1, '객체맵 추가작업 복구');

console.log(`round711-v452 ${n} checks ok`);
