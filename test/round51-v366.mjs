// 라운드51 — 인테리어 원가 쌓기 개선 회귀
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { makeGateBypass } from '../src/lib/gateBypass.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const base = { calibrationVersion: 3 };

// P0 미장+타일 크래시
const plaster = computeEstimate({ ...base, trade: 'plaster', sizeValue: '33', sizeUnit: '㎡', notes: '바닥 미장 타일 33㎡' });
ok(plaster.clientPrice > 0 && plaster.items.some((i) => i.id === 'tile'), '미장+타일 크래시 해소');
ok(plaster.calendarDays === plaster.workDays + 2, '미장 양생 2일 달력일 분리');

// P0 복합 공과잡비 중복 (3공종 + overhead 10 → 1회만)
const combined = computeEstimate({ ...base, trade: 'combined', subScopes: ['wallpaper', 'bathroom', 'kitchen'], sizeValue: '24', sizeUnit: '평', notes: '24평 도배 욕실 주방', unitPriceSnapshot: { site: { overhead: 10 } } });
ok(combined.items.filter((i) => i.id === 'overhead').length === 1, '복합 공과잡비 1회만 계상');
ok(combined.items.filter((i) => i.id === 'overhead')[0].amount === 10, '공과잡비 10만');

// 죽은 단가 연결
const tileBase = computeEstimate({ ...base, trade: 'tilewaterproof', sizeValue: '12', sizeUnit: '㎡', notes: '타일 방수 12㎡' });
const tileUp = computeEstimate({ ...base, trade: 'tilewaterproof', sizeValue: '12', sizeUnit: '㎡', notes: '타일 방수 12㎡', unitPriceSnapshot: { tile: { install: 9 } } });
ok(tileUp.totalDirectCost > tileBase.totalDirectCost, '타일 시공 단가 입력 반영');
const winBase = computeEstimate({ ...base, trade: 'window', sizeValue: '6', sizeUnit: '㎡', notes: '창호 6㎡ 교체' });
const winUp = computeEstimate({ ...base, trade: 'window', sizeValue: '6', sizeUnit: '㎡', notes: '창호 6㎡ 교체', unitPriceSnapshot: { window: { perSqm: 40 } } });
ok(winUp.totalDirectCost > winBase.totalDirectCost, '창호 ㎡단가 입력 반영');
const plasterUp = computeEstimate({ ...base, trade: 'plaster', sizeValue: '33', sizeUnit: '㎡', notes: '바닥 미장 33㎡', unitPriceSnapshot: { plaster: { mortar: 5 } } });
const plasterBase = computeEstimate({ ...base, trade: 'plaster', sizeValue: '33', sizeUnit: '㎡', notes: '바닥 미장 33㎡' });
ok(plasterUp.totalDirectCost > plasterBase.totalDirectCost, '미장 ㎡단가 입력 반영');
const sinkUp = computeEstimate({ ...base, trade: 'kitchen', sizeValue: '3.2', sizeUnit: 'm', notes: '주방 싱크대 3.2m 교체', unitPriceSnapshot: { material: { sinkPerM: 80 } } });
const sinkBase = computeEstimate({ ...base, trade: 'kitchen', sizeValue: '3.2', sizeUnit: 'm', notes: '주방 싱크대 3.2m 교체' });
ok(sinkUp.totalDirectCost > sinkBase.totalDirectCost, '싱크대 재료 단가 입력 반영');

// 품수 비례·생산성·규모 비례
const wall16 = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '16', sizeUnit: '평', notes: '16평 실크 도배만' });
const wall40 = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '40', sizeUnit: '평', notes: '40평 실크 도배만' });
ok(wall40.crew.days > wall16.crew.days, '도배 품수 평수 비례');
const film = computeEstimate({ ...base, trade: 'film', sizeValue: '24', sizeUnit: '㎡', notes: '필름 24㎡ 시공' });
ok(film.workDays >= 2, '필름 생산성 12㎡/일 (24㎡=2일)');
const bath1 = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리' });
const bath2 = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '2', sizeUnit: '칸', notes: '욕실 2칸 올수리' });
ok(bath2.workDays > bath1.workDays, '욕실 workDays 칸수 비례');
const kit6 = computeEstimate({ ...base, trade: 'kitchen', sizeValue: '6', sizeUnit: 'm', notes: '주방 싱크대 6m 교체' });
ok(kit6.workDays > sinkBase.workDays, '주방 workDays 길이 비례');
const floor5 = computeEstimate({ ...base, trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '24평 5.0T 장판만' });
ok(/5\.0T/.test(floor5.targetSummary), '5.0T 장판 분기');

// 안전선 3단계
ok(bath1.safetyLevel === 'unknown' && bath1.identifyComplete === false, '식별 미완이면 안전선 초록 금지');
const bathAnswered = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', bathroom: { methodAnswered: true, method: 'full', includeAnswered: true, extras: [], extrasAnswered: true }, survey: { materialGrade: 'mid', materialGradeAnswered: true }, calledPrice: '500' });
ok(bathAnswered.safetyLevel === 'safe' && bathAnswered.safeFloor > bathAnswered.floorPrice, '식별 완료+안전선 이상이면 초록');
const bathLow = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', bathroom: { methodAnswered: true, method: 'full' }, calledPrice: '200' });
ok(bathLow.safetyLevel === 'danger' && bathLow.belowFloor, '하한 아래면 빨강');
ok(Math.abs(bath1.safeBuffer - 0.6) < 1e-9, '욕실 안전 버퍼 60%');

// 무답 발송 게이트 (기존 identifyGate) — 철거 무답은 막힌다
const demoNoAnswer = { ...base, trade: 'demolition', sizeValue: '24', sizeUnit: '평', notes: '24평 상가 전체 철거 원상복구' };
const demoCalc = computeEstimate(demoNoAnswer);
ok(demoCalc.identifyComplete === false, '철거 무답 식별 미완');
const gate = docGate(demoNoAnswer, demoCalc, 'quote');
ok(gate.ok === false, '철거 무답 발송 차단');

console.log(`round51 total ${n} checks passed`);

// 수정 즉시 재계산 (라운드51) — 줄 수정·추가 작업·일수 변경
const bathEdit = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', bathroom: { methodAnswered: true, method: 'full' }, lineEdits: { tile: { amount: 100 } } });
ok(bathEdit.totalDirectCost > bathAnswered.totalDirectCost && bathEdit.safeFloor > bathAnswered.safeFloor, '줄 수정 시 원가·안전선 즉시 재계산');
ok(bathEdit.safetyExplain.bufferAmount > bathAnswered.safetyExplain.bufferAmount, '안전선 설명도 수정값 기준 갱신');
const bathExtra = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', bathroom: { methodAnswered: true, method: 'full' }, extraLines: [{ id: 'x1', name: '현장에서 추가한 수전', amount: 50, agreed: true, clientDelta: 70 }] });
ok(bathExtra.totalDirectCost >= bathAnswered.totalDirectCost + 50, '현장 추가 작업 원가 반영');
const bathDays = computeEstimate({ ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', scheduleEdit: { days: 8, mode: 'people' } });
ok(bathDays.workDays === 8 && bathDays.calendarDays >= 8, '일수 수정 시 일정 재계산');
ok(bathAnswered.safetyExplain.risks.length >= 3 && bathAnswered.safetyExplain.cost > 0, '안전선 근거 위험 요인 분해');
ok(bathAnswered.estimateStage.key === 'final' && bath1.estimateStage.key === 'tentative', '가견적→최종 단계 분리');
ok(bath1.customerQuestions.length > 0 && bath1.siteChecklist.length > 0, '손님 질문·현장 체크리스트 분리');
console.log(`round51 extra checks passed (total ${n})`);

// 시뮬레이션 7축 실행 검증 (확정 결함 수정)
const overlap = computeEstimate({ ...base, trade: 'combined', subScopes: ['demolition', 'bathroom'], sizeValue: '24', sizeUnit: '평', notes: '24평 전체 철거 욕실 올수리' });
ok(!overlap.items.some((i) => i.name === '철거 및 폐기'), '전체철거+욕실 겹침 철거비 중복 제거');
const lowCase = { ...base, trade: 'bathroom', sizeValue: '1', sizeUnit: '칸', notes: '욕실 1칸 올수리', bathroom: { methodAnswered: true, method: 'full' }, calledPrice: '200', finalQuote: true };
ok(docGate(lowCase, computeEstimate(lowCase), 'quote').ok === false, '하한 아래 확정 발송 차단');
const lowBypass = { ...lowCase, gateBypass: makeGateBypass(lowCase, computeEstimate(lowCase), '단골 손님이라 감수') };
ok(docGate(lowBypass, computeEstimate(lowBypass), 'quote').ok === true, '우회 사유 기록 시 허용');
console.log(`round51 sim checks passed (total ${n})`);
