// 정확도 3단계 기간 축 승격 회귀 — 철거 식별 완료 판정에 기간을 필수 축으로
// 넣는다(게이트만, 가격 계수·가격 반영 로직 불변).
// 결정: 무답·'모르겠어요'(unknown)는 미완료(초록 금지·최종 소프트 차단,
// 사유 우회 기록으로만 열림), 추측으로 고른 답은 완료로 인정하되 퍼널
// 스냅샷에 guessed로 남는다. 가견적(구간·확인 전 발송)은 막지 않는다.
// 부분철거는 철거 블록 전체 제외 현행 구조를 따른다.
import { readFileSync } from 'node:fs';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';
import { docGate, buildQuote, quoteText } from '../src/lib/docs.js';
import { makeGateBypass } from '../src/lib/gateBypass.js';
import { funnelSnapshotEvent } from '../src/lib/identifyStage.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

// 기간만 빼고 전 축 답한 철거 현장 (다른 축이 섞이지 않게 고정).
// 품수·차량·성상(착수 3탄)·벽·마감(착수 4탄)도 답해 둔다 — 안 그러면 기간 외 축이 섞인다.
const mk = (durationKind = '', extra = {}) => {
  const c = composeCase({
    trade: 'demolition',
    patch: {
      title: '24평 가게 철거', notes: '24평 가게 철거', sizeValue: '24', sizeUnit: '평',
      place: 'commercial', placeAnswer: 'commercial',
    },
  });
  c.demolition = {
    ...c.demolition, scopeKind: 'strip', scopeConfirmed: true,
    laborPeople: 3, laborDays: 2, laborAnswered: true,
    wasteVehicleCount: 2, wasteVehiclesAnswered: true,
    wasteCharacter: 'mixed', wasteCharacterAnswered: true,
    wallKind: 'partition', wallAnswered: true,
    finishKind: 'wallpaper', finishAnswered: true,
    ...(durationKind ? { durationKind } : {}),
  };
  c.survey = { ...c.survey, wasteIncluded: true, subsidyBasis: 'none' };
  c.lifting = { ...c.lifting, elevator: 'yes' };
  Object.assign(c, extra);
  return c;
};

// 1. 완료 판정 — 무답·모름 미완료, 하루/이틀/며칠·예상일수 완료
{
  ok(JSON.stringify(identifyMissingAxes(mk(''))) === JSON.stringify(['기간']),
    '기간 무답이면 남은 확인이 기간 하나 (거짓 완료 제거)');
  ok(identifyMissingAxes(mk('unknown')).includes('기간'),
    "'모르겠어요'(unknown)는 완료로 인정하지 않는다");
  for (const kind of ['oneDay', 'twoDay', 'multiDay']) {
    ok(identifyMissingAxes(mk(kind)).length === 0, `기간 ${kind} 답하면 식별 완료 가능`);
  }
  const days = mk('');
  days.demolition.expectedDays = '3';
  ok(identifyMissingAxes(days).length === 0, '예상일수 입력도 기간 답으로 인정');
  const zeroDays = mk('');
  zeroDays.demolition.expectedDays = '0';
  ok(identifyMissingAxes(zeroDays).includes('기간'), '예상일수 0은 답이 아니다');
}

// 2. 적용 범위 — 복합 철거 포함, 부분철거 제외 유지, 비철거 무관
{
  const combined = composeCase({ trade: 'combined', patch: { notes: '24평', sizeValue: '24', sizeUnit: '평' } });
  combined.subScopes = ['demolition'];
  ok(identifyMissingAxes(combined).includes('기간'), '복합 현장 철거 하위 공종도 기간 필수');
  ok(!identifyMissingAxes(mk(''), { partialDemolition: true }).includes('기간'),
    '부분철거는 철거 블록 제외 현행 구조 유지 (기간도 제외)');
  const wallpaper = composeCase({ trade: 'wallpaper', patch: { notes: '24평 아파트 도배', sizeValue: '24', sizeUnit: '평' } });
  ok(!identifyMissingAxes(wallpaper).includes('기간'), '비철거 공종에는 기간 축이 붙지 않는다');
}

// 3. 게이트 — 가견적 비차단, 최종만 소프트 차단, 사유 우회 출구
{
  const c = mk('');
  const calc = computeEstimate(c);
  ok(calc.identifyComplete === false && calc.identifyMissing.includes('기간')
    && calc.estimateStage?.key === 'tentative', '기간 무답은 확인 전 가견적 단계');
  ok(calc.clientPrice > 0 && calc.rangeMin > 0 && calc.rangeMax > calc.rangeMin,
    `가견적 구간은 기간 무답이어도 나간다 (${calc.rangeMin}~${calc.rangeMax}만)`);
  ok(docGate(c, calc, 'quote', quoteText(buildQuote(c, calc), calc)).ok === true,
    '확인 전 가견적 발송은 기간 무답으로 막히지 않는다');
  const fin = { ...c, finalQuote: true };
  ok(docGate(fin, calc, 'quote', quoteText(buildQuote(fin, calc), calc)).ok === false,
    '최종 견적 발송은 기간 무답이면 소프트 차단');
  const bypass = { ...fin, gateBypass: makeGateBypass(fin, calc, '손님이 급해 기간 확인 전 발송') };
  ok(docGate(bypass, calc, 'quote', quoteText(buildQuote(bypass, calc), calc)).ok === true,
    '사유 우회 기록이 있으면 최종 발송 출구가 있다');
  const unknownCalc = computeEstimate(mk('unknown'));
  const unknownFin = { ...mk('unknown'), finalQuote: true };
  ok(docGate(unknownFin, unknownCalc, 'quote', quoteText(buildQuote(unknownFin, unknownCalc), unknownCalc)).ok === false,
    "'모르겠어요'도 최종 발송은 막고 우회 사유를 요구한다");
  const doneCalc = computeEstimate(mk('oneDay'));
  const doneFin = { ...mk('oneDay'), finalQuote: true };
  ok(doneCalc.identifyComplete === true
    && docGate(doneFin, doneCalc, 'quote', quoteText(buildQuote(doneFin, doneCalc), doneCalc)).ok === true,
  '기간 답하면 최종 발송 가능 (막다른 길 없음)');
}

// 4. 안전선 초록 금지 — 금액이 안전선 위여도 기간 미답이면 초록이 아니다
{
  const hi = computeEstimate(mk('', { calledPrice: '999' }));
  ok(hi.clientPrice >= hi.safeFloor && hi.safetyLevel === 'unknown',
    `고가여도 기간 무답이면 안전선 초록 금지 (${hi.safetyLevel})`);
  ok(computeEstimate(mk('oneDay')).safetyLevel !== 'unknown',
    '기간 답하면 안전선 판정이 열린다');
}

// 5. 가격 불변 — 게이트만 바뀌고 무답·모름 금액은 같다
{
  const noAns = computeEstimate(mk(''));
  const unknown = computeEstimate(mk('unknown'));
  ok(noAns.clientPrice === unknown.clientPrice && noAns.rangeMin === unknown.rangeMin
    && noAns.rangeMax === unknown.rangeMax,
  `기간 무답·모름 금액·구간 동일 — 가격 로직 무변경 (${noAns.clientPrice}만)`);
  ok((noAns.interval.questions || []).some((q) => q.id === 'duration'),
    '기간 무답이면 가견적 탭 기간 질문이 떠 있다 (답할 출구)');
}

// 6. 퍼널 스냅샷 — 추측은 guessed로, 모름은 unknown으로, 무답은 skipped로 남는다
{
  const guessedCase = {
    ...mk('oneDay'),
    identifyFunnel: { v: 2, axes: { duration: { status: 'guessed', answer: 'oneDay' } }, snapshots: [] },
  };
  const guessedSnap = funnelSnapshotEvent({
    c: guessedCase, trade: 'demolition', finalQuote: true,
    identifyComplete: true, identifyMissing: [], amountMan: 234,
  });
  ok(guessedSnap.axes.duration === 'guessed' && guessedSnap.identifyComplete === true,
    '추측 답은 완료로 인정하되 스냅샷에 guessed로 남는다 (사후 분리 측정)');
  const unknownCase = {
    ...mk('unknown'),
    identifyFunnel: { v: 2, axes: { duration: { status: 'unknown', answer: 'unknown' } }, snapshots: [] },
  };
  const unknownSnap = funnelSnapshotEvent({
    c: unknownCase, trade: 'demolition', finalQuote: false,
    identifyComplete: false, identifyMissing: ['기간'], amountMan: 225,
  });
  ok(unknownSnap.axes.duration === 'unknown' && unknownSnap.missing.includes('기간'),
    '모름 답은 스냅샷에 unknown + 누락 라벨 기간으로 남는다');
  const skippedSnap = funnelSnapshotEvent({
    c: mk(''), trade: 'demolition', finalQuote: false,
    identifyComplete: false, identifyMissing: ['기간'], amountMan: 225,
  });
  ok(skippedSnap.axes.duration === 'skipped', '무답은 스냅샷에 skipped로 남는다');
}

// 7. 화면 배선 — 답사 기간 행·가견적 배지 거짓 완료 방지
{
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(survey.includes("rows.push({ id: 'duration'")
    && survey.includes("answered: ['oneDay', 'twoDay', 'multiDay'].includes(c.demolition?.durationKind)"),
  '답사 탭 기간 행이 하루/이틀/며칠만 답으로 센다 (모름은 미답 표시)');
  const est = src('../src/components/tabs/EstimateTab.jsx');
  ok(est.includes("calc.identifyComplete === false ? '가견적 가능' : '확인 끝'"),
    "질문 소진 후에도 식별 미완이면 배지가 '확인 끝'이 아니다");
}

console.log(`accuracy-duration-v513: ${n}건 통과`);
