import { computeEstimate } from '../src/lib/pricing.js';
import { errorMetrics, funnelAggregate } from '../src/lib/metrics.js';
import { FROZEN_VALIDATION_IDS, FROZEN_VALIDATION_META } from '../src/lib/frozenValidation.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const base = { calibrationVersion: 3 };

const metrics = errorMetrics([
  { predicted: 90, actual: 100, identifyComplete: true, sent: true },
  { predicted: 130, actual: 100, identifyComplete: false, sent: true, bypass: true },
  { predicted: 100, actual: 100, identifyComplete: true, sent: false },
]);
ok(metrics.conditional.n === 2 && Math.abs(metrics.conditional.mape - 5) < 1e-9, '식별 완료 조건부 지표 분리');
ok(metrics.endToEnd.n === 2 && metrics.endToEnd.bypassRate === 50, '발송 end-to-end·우회율 분리');
ok(metrics.asymmetric.wMape2 > metrics.asymmetric.mape, '과소 가중 비대칭 손실');

const funnel = funnelAggregate([
  { type: 'identify', axis: 'waste', value: 'answered' },
  { type: 'identify', axis: 'waste', value: 'unknown' },
  { type: 'gate-bypass' },
]);
ok(funnel.byAxis.waste.answerRate === 50 && funnel.byAxis.waste.unknownRate === 50 && funnel.bypass === 1, '퍼널 축별 응답·모름·우회 집계');

const combined = computeEstimate({ ...base, trade: 'combined', subScopes: ['demolition', 'bathroom'], sizeValue: '24', sizeUnit: '평', notes: '24평 전체 철거 욕실 올수리' });
ok(combined.identifyComplete === false && combined.identifyMissing.includes('폐기물 책임') && combined.identifyMissing.includes('욕실 방식'), '복합 철거 식별 누락 축 표시');
const wallpaperUnknown = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '24평 도배', wallpaper: { baseTier: 'unknown', baseTierAnswered: false } });
ok(wallpaperUnknown.identifyComplete === false && wallpaperUnknown.safetyLevel === 'unknown', '도배 바탕 모름은 식별 완료 아님');
const bathroomUnknown = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸', bathroom: { method: 'unknown', methodAnswered: false } });
ok(bathroomUnknown.identifyComplete === false && bathroomUnknown.identifyMissing.includes('욕실 방식'), '욕실 방식 모름은 식별 완료 아님');

ok(FROZEN_VALIDATION_META.version === 'v1' && FROZEN_VALIDATION_META.poolAtFreeze.collected === 638 && FROZEN_VALIDATION_META.scopeConfirmedRows === 246, '동결 검증셋 v1 동결 시점 스냅샷 고정(현재 풀 아님)');
ok(FROZEN_VALIDATION_IDS.length === FROZEN_VALIDATION_META.frozenRows && FROZEN_VALIDATION_IDS.length >= 30, '동결 검증셋 표본 수');
const poolIds = new Set(POOL_ROWS.map((r) => r[0]));
ok(FROZEN_VALIDATION_IDS.every((id) => poolIds.has(id)), '동결 ID가 실제 풀에 존재');
ok(new Set(FROZEN_VALIDATION_IDS).size === FROZEN_VALIDATION_IDS.length, '동결 ID 중복 없음');

globalThis.localStorage = {
  m: new Map(),
  getItem(k) { return this.m.get(k) || null; },
  setItem(k, v) { this.m.set(k, v); },
  removeItem(k) { this.m.delete(k); },
};
const storage = await import('../src/lib/storage.js');
const state = storage.defaultState();
state.cases[0].title = '복구확인';
ok(storage.saveState(state) === true, '장부 저장');
state.cases[0].title = '최신';
ok(storage.saveState(state) === true, '장부 재저장 시 직전본 백업');
localStorage.setItem('aiSiteManager.v1', '{깨짐');
ok(storage.loadState().cases[0].title === '복구확인', '깨진 저장본에서 직전 정상본 복구');


const { docGate } = await import('../src/lib/docs.js');
const wpFinal = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '24평 도배' });
ok(docGate({ finalQuote: true, notes: '24평 도배' }, wpFinal, 'quote').ok === false, '최종 견적+바탕 무답 발송 차단');
const { makeGateBypass } = await import('../src/lib/gateBypass.js');
const wpCase = { finalQuote: true, notes: '24평 도배' };
ok(docGate({ ...wpCase, gateBypass: makeGateBypass(wpCase, wpFinal, '손님이 급하다고 함') }, wpFinal, 'quote').missing.every((m) => !m.includes('최종 견적으로')), '서명 우회 사유 기록 시 식별 게이트 통과');
ok(docGate({ ...wpCase, gateBypass: { reason: '손님이 급하다고 함' } }, wpFinal, 'quote').missing.some((m) => m.includes('최종 견적으로')), '서명 없는 옛 우회는 무효');
const floorPlain = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '24평 강마루만' });
const floorExtra = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '24평 강마루 걸레받이 교체 바닥 수평 보수' });
ok(floorExtra.items.some((i) => i.id === 'skirting') && floorExtra.items.some((i) => i.id === 'floor_leveling') && floorExtra.totalDirectCost > floorPlain.totalDirectCost, '마루 걸레받이·수평보수 조건부 줄 분리');
ok(!floorPlain.items.some((i) => i.id === 'skirting'), '걸레받이 미언급 시 무조건 가산 없음');
const bathOverlay = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸', bathroom: { method: 'overlay', methodAnswered: true } });
ok(bathOverlay.items.some((i) => /도기/.test(i.name)), '덧방 답변 시 도기비 포함');
const bathKeep = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 덧방 도기 그대로' });
ok(!bathKeep.items.some((i) => /도기/.test(i.name) && i.amount >= 40), '덧방 도기 그대로면 도기비 제외');
console.log(`round56-60 total ${n} checks passed`);

// 라운드56~60 추가 회귀 (파일 끝 실행 순서상 위 storage 뒤)
