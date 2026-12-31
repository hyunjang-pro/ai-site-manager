// 라운드66~70 회귀: 식별 단일 표·우회 서명·보여주기 게이트·석면·저장 충돌·
// 단가 유도·지표 보고·줄편집 하한·단가 0·사진 예산 (crossreview-r66 반영)
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { makeGateBypass, gateBypassValid } from '../src/lib/gateBypass.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { constructionPatch, applyConstructionPatch } from '../src/lib/construction.js';
import { SURVEY_QUICK_EXTRAS, addQuickExtra } from '../src/lib/surveyQuick.js';
import { rateGuideStatus, confirmRateDefaults } from '../src/lib/rateGuide.js';
import { DEFAULT_RATES, cloneRates, mergeRates, normalizeRates, setRate } from '../src/lib/rates.js';
import { detectExternalChange, stateFingerprint, storageUsage } from '../src/lib/storageSync.js';
import { photoChars, prunePhotosForStorage, saveStateDetailed } from '../src/lib/storage.js';
import { buildMetricsReport } from '../src/lib/metricsReport.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { FROZEN_VALIDATION_IDS } from '../src/lib/frozenValidation.js';
import { measureFrozen } from '../src/lib/frozenMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const base = { calibrationVersion: 3 };

// P0-1 복합·부분 철거: 다 답하면 완료된다 (영원 미완 해소)
{
  // 정확도 3단계: 기간도 필수 축이라 다 답한 픽스처에 기간 답 포함
  const comp = computeEstimate({ ...base, trade: 'combined', subScopes: ['demolition', 'wallpaper'], sizeValue: '24', sizeUnit: '평', notes: '24평 아파트 전체 철거 도배', demolition: { scopeKind: 'strip', scopeConfirmed: true, durationKind: 'multiDay', laborPeople: 3, laborDays: 2, laborAnswered: true, wasteVehicleCount: 2, wasteVehiclesAnswered: true, wasteCharacter: 'mixed', wasteCharacterAnswered: true, wallKind: 'mixed', wallAnswered: true, finishKind: 'mixed', finishAnswered: true }, survey: { wasteIncluded: true, materialGrade: 'mid', materialGradeAnswered: true }, placeAnswer: 'residential', place: 'residential', wallpaper: { baseTier: 'basic', baseTierAnswered: true, rooms: 3, roomsAnswered: true, ceiling: 'included', ceilingAnswered: true, extras: [], extrasAnswered: true }, lifting: { floor: 2, elevator: 'yes' } });
  ok(comp.identifyComplete === true && comp.identifyMissing.length === 0, `복합 다 답하면 식별 완료 (${comp.identifyMissing})`);
  const part = computeEstimate({ ...base, trade: 'demolition', sizeValue: '2', sizeUnit: '개', notes: '간판 2개 철거' });
  ok(part.identifyComplete === true, `부분 철거 영원 미완 아님 (${part.identifyMissing})`);
  const compMissing = computeEstimate({ ...base, trade: 'combined', subScopes: ['demolition', 'kitchen'], sizeValue: '24', sizeUnit: '평', notes: '24평 전체 철거 주방 싱크대 교체' });
  ok(compMissing.identifyMissing.includes('주방 길이') && compMissing.identifyMissing.includes('싱크대 철거 겹침'), '복합 주방 길이·겹침 축 표시');
}

// P0-2 거짓 완료: 전용 축 없는 공종·미분류·주방 길이
{
  for (const t of ['tilewaterproof', 'plaster', 'film', 'window', 'carpentry', 'electric', 'plumbing', 'groundwork', 'waste', 'labor', 'repair']) {
    const x = computeEstimate({ ...base, trade: t, sizeValue: '12', sizeUnit: '㎡', notes: `${t} 공사` });
    ok(x.identifyComplete === false && x.safetyLevel !== 'safe', `${t} 규모만으로 최종 확정 아님 (${x.identifyMissing})`);
    const y = computeEstimate({ ...base, trade: t, sizeValue: '12', sizeUnit: '㎡', notes: `${t} 공사`, survey: { siteConditionAnswered: true } });
    ok(!y.identifyMissing.includes('현장 조건'), `${t} 현장 조건 확인하면 축 해소`);
  }
  const un = computeEstimate({ ...base, trade: 'unclassified', sizeValue: '24', sizeUnit: '평', notes: '문의' });
  ok(un.identifyComplete === false && un.identifyMissing.includes('공종 확인'), '미분류는 최종 견적 가능 아님');
  const kitchen = computeEstimate({ ...base, trade: 'kitchen', sizeValue: '', sizeUnit: 'm', notes: '주방 싱크대 교체' });
  ok(kitchen.identifyMissing.includes('주방 길이'), '주방 길이 미실측 거짓 완료 아님');
  const kitchenDone = computeEstimate({ ...base, trade: 'kitchen', sizeValue: '', sizeUnit: 'm', notes: '주방 싱크대 교체', kitchen: { lengthM: 4.2, lengthAnswered: true, shape: 'straight', shapeAnswered: true, extras: [], extrasAnswered: true }, survey: { materialGrade: 'mid', materialGradeAnswered: true } });
  ok(kitchenDone.identifyComplete === true && kitchenDone.clientPrice > kitchen.clientPrice, '주방 길이 답하면 완료+금액 반영');
  const floorOnly = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '24평 장판만 교체' });
  ok(!floorOnly.identifyMissing.includes('도배 바탕') && floorOnly.identifyMissing.includes('장판 바탕·수평'), '장판만 현장 도배 질문 없음');
}

// P0-3 우회 서명: 금액 더 깎으면 무효, 옛 서명 없는 우회 무효
{
  const c = { ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', bathroom: { methodAnswered: true, method: 'full', kans: 1, kansAnswered: true, extras: [], extrasAnswered: true }, survey: { materialGrade: 'mid', materialGradeAnswered: true }, calledPrice: '200', finalQuote: true };
  const calc = computeEstimate(c);
  const bypassed = { ...c, gateBypass: makeGateBypass(c, calc, '단골 손님이라 감수') };
  ok(gateBypassValid(bypassed, calc) && docGate(bypassed, calc, 'quote').ok === true, '서명 우회는 지금 금액에서 유효');
  const cheaper = { ...bypassed, calledPrice: '150' };
  const cheaperCalc = computeEstimate(cheaper);
  ok(!gateBypassValid(cheaper, cheaperCalc) && docGate(cheaper, cheaperCalc, 'quote').ok === false, '금액 더 깎으면 우회 무효·재사유 필요');
  const legacy = { ...c, gateBypass: { reason: '단골 손님이라 감수' } };
  ok(docGate(legacy, calc, 'quote').ok === false, '서명 없는 옛 우회 영구 면허 아님');
}

// P0-4 보여주기 게이트: 하한 아래·미완이면 단계와 무관하게 가견적
{
  const c = { ...base, trade: 'kitchen', sizeValue: '3.2', sizeUnit: 'm', notes: '주방 싱크대 3.2m 교체', calledPrice: '100', stage: 'quoted' };
  const calc = computeEstimate(c);
  const model = buildShowModel(c, calc, null, null);
  ok(calc.belowFloor === true && model.isPrelim === true, '하한 아래 보여주기는 가견적 표시 강제');
  ok(showModelLeaks(model).length === 0, '보여주기 금지어 없음 유지');
}

// P0-5 석면 기관조사: 최종 발송 차단, 우회로도 안 열림, 조사 완료 시 해소
{
  const c = { ...base, trade: 'demolition', sizeValue: '24', sizeUnit: '평', notes: '24평 상가 전체 철거', finalQuote: true,
    demolition: { scopeKind: 'strip', scopeConfirmed: true }, survey: { wasteIncluded: true, subsidyBasis: 'none' },
    placeAnswer: 'commercial', place: 'commercial', lifting: { elevator: 'yes' },
    asbestos: { builtYear: '1990', usage: 'nonhouse', ceiling: 'tex', areaSqm: '80' } };
  const calc = computeEstimate(c);
  ok(calc.identifyMissing.includes('석면 조사'), '석면 조사 축이 식별 미완에 표시');
  const bypassed = { ...c, gateBypass: makeGateBypass(c, calc, '손님이 급하다고 함') };
  ok(docGate(bypassed, calc, 'quote').missing.some((m) => m.includes('석면 기관조사')), '석면 게이트는 우회로도 안 열림');
  const done = { ...c, asbestos: { ...c.asbestos, surveyDone: true } };
  const doneCalc = computeEstimate(done);
  ok(!doneCalc.identifyMissing.includes('석면 조사'), '조사 완료 표시하면 석면 축 해소');
}

// 66 답사 단일화: 모름 전환이 덧방 잔존을 지우고, 단독도기·추가작업 큰 버튼
{
  const overlay = { bathroom: { method: 'overlay', methodAnswered: true }, tileRemain: true };
  const unknown = applyConstructionPatch(overlay, 'bathMethod:unknown');
  ok(unknown.tileRemain === false && unknown.bathroom.methodAnswered === false, '욕실 모름이면 계산도 모름 (tileRemain 잔존 없음)');
  const toilet = applyConstructionPatch({}, 'bathMethod:toiletOnly');
  ok(toilet.bathroom.mode === 'singleFixture' && toilet.bathroom.fixture === 'toilet', '변기만 버튼 전환');
  const first = addQuickExtra([], SURVEY_QUICK_EXTRAS[0], 1000);
  const second = addQuickExtra(first.lines, SURVEY_QUICK_EXTRAS[0], 2000);
  ok(first.added && !second.added && second.lines.length === 1, '추가작업 큰 버튼 중복 방지');
  ok(first.lines[0].agreed === false && first.lines[0].amount === 0, '추가작업은 합의 전 금액 미반영');
}

// 67 단가 유도: 미입력 목록·기본값 확인 완료·닫기
{
  const fresh = rateGuideStatus(cloneRates(DEFAULT_RATES));
  ok(fresh.show && fresh.pending.length === 6, '단가 미입력 6개 유도 표시');
  const confirmed = rateGuideStatus(cloneRates(DEFAULT_RATES), confirmRateDefaults({}));
  ok(!confirmed.show && confirmed.doneCount === 6, '기본값이 맞아요도 완료 인정');
  const changed = rateGuideStatus(setRate(cloneRates(DEFAULT_RATES), ['labor', 'demolition'], 25));
  ok(!changed.pending.some((r) => r.label === '기공 일당'), '값 바꾼 칸은 유도에서 빠짐');
  const snoozed = rateGuideStatus(cloneRates(DEFAULT_RATES), {}, Date.now() + 100000);
  ok(!snoozed.show, '나중에 닫으면 한동안 안 띄움');
}

// P1-2 단가 0 차단 (0이 '안 넣음'인 칸은 유지)
{
  const merged = mergeRates(DEFAULT_RATES, { labor: { demolition: 0, helper: 0 }, site: { protect: 0, overhead: 0 } });
  ok(merged.labor.demolition === DEFAULT_RATES.labor.demolition && merged.site.protect === DEFAULT_RATES.site.protect, '기공·보양 0은 기본값 복원');
  ok(merged.site.overhead === 0, '공과잡비 0은 안 넣음으로 유지');
  const normalized = normalizeRates(setRate(cloneRates(DEFAULT_RATES), ['labor', 'demolition'], 0));
  ok(normalized.labor.demolition === DEFAULT_RATES.labor.demolition, '저장 정리에서도 단가 0 복원');
}

// P1-1 줄 편집 자기참조 하한
{
  const c = { ...base, trade: 'demolition', sizeValue: '24', sizeUnit: '평', notes: '24평 아파트 전체 철거', placeAnswer: 'residential' };
  const edited = computeEstimate({ ...c, lineEdits: { labor: { amount: 30 }, waste: { amount: 30 } } });
  ok(edited.lineEditShrinkPct >= 30 && edited.effectiveFloorPrice >= edited.floorPrice && edited.effectiveFloorPrice > 100, '줄 편집 축소 시 엔진 하한 병기');
  ok(edited.belowFloor === true && edited.safetyLevel === 'danger', '편집으로 하한 경고가 사라지지 않음');
}

// P0-6/P1-4 저장 충돌 감지·미리보기 사진 예산·저장 실패 상세
{
  const mine = { cases: [{ id: 'a', title: '내 화면' }], settings: {} };
  const other = { cases: [{ id: 'a', title: '다른 화면' }], settings: {}, lastSaved: 'x' };
  ok(detectExternalChange(JSON.stringify(other), mine)?.cases[0].title === '다른 화면', '다른 화면 변경 감지');
  ok(detectExternalChange(JSON.stringify({ ...mine, lastSaved: 'y' }), mine) === null, '내 저장과 같은 내용은 충돌 아님');
  ok(stateFingerprint(mine) !== stateFingerprint(other), '상태 지문 구분');
  ok(storageUsage(mine).pct >= 0, '저장 용량 사용률 계산');
  const big = 'x'.repeat(900000);
  const state = { cases: [{ id: 'old', stage: 'closed', collection: 'settled', updatedAt: '2026-01-01', photos: [], preview: { before: big, after: big } }] };
  ok(photoChars(state) === 1800000, '미리보기 사진도 용량 예산에 포함');
  const pruned = prunePhotosForStorage(state, 500000);
  ok(photoChars(pruned.state) <= 500000 && pruned.stripped >= 1, '미리보기 사진도 예산 초과 시 비움');
  globalThis.localStorage = { m: new Map(), getItem(k) { return this.m.get(k) || null; }, setItem(k, v) { this.m.set(k, v); }, removeItem(k) { this.m.delete(k); } };
  ok(saveStateDetailed({ cases: [], settings: {} }).ok === true, '저장 상세 결과 반환');
}

// 69 동결 측정 반복 + 지표 3층 보고 (풀 현 상태 656 기준, extra8 통합 전)
{
  const frozen = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
  ok(frozen.measured.n === 33 && frozen.measured.mape === 55.2, `동결 측정 재현 n=33 MAPE 55.2 (extra234·235 임베딩 후 셀 중앙값 이동 54.7→55.2, 튜닝 안 함) (실제 ${frozen.measured.n}/${frozen.measured.mape})`);
  const report = buildMetricsReport({ frozen, cases: [], funnelRows: [] });
  ok(report.includes('A. 식별 완료 조건부') && report.includes('B. 발송 견적 end-to-end') && report.includes('C. 비대칭 손실'), '지표 3층 보고 생성');
  ok(report.includes('15%는 목표이며 달성 선언이 아닙니다'), '조건부 15% 과장 금지 문구');
}

console.log(`round66-70 total ${n} checks passed`);
