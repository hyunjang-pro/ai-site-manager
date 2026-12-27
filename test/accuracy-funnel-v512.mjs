// 정확도 2단계 식별 퍼널 실측 회귀 — 응답 상태 4종(answered/guessed/
// unknown/skipped), 발송 스냅샷 금액 연결, 기간 축 강조 집계, 현장 미러의
// 백업·병합 보존과 이중합산 방지, 손님 문서 무누출.
// 가격 계수는 건드리지 않는다. 완료 판정은 3단계 기간 축 승격 반영(7번).
import { readFileSync } from 'node:fs';
import { funnelAggregate, funnelCaseAggregate } from '../src/lib/metrics.js';
import {
  normalizeFunnelEvent, funnelValue, funnelCasePatch, funnelSnapshotEvent, recordFunnel,
} from '../src/lib/identifyStage.js';
import { buildMetricsReport } from '../src/lib/metricsReport.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

// 1. 상태 세분화 집계 + 옛 기록 하위호환
{
  const f = funnelAggregate([
    { id: 'a1', type: 'identify', caseId: 'a', axis: 'duration', value: 'answered', answer: 'oneDay' },
    { id: 'b1', type: 'identify', caseId: 'b', axis: 'duration', value: 'guessed', answer: 'twoDay', expectedDays: 2 },
    { id: 'c1', type: 'identify', caseId: 'c', axis: 'duration', value: 'unknown', answer: 'unknown' },
    { id: 'd1', type: 'identify', caseId: 'd', axis: 'duration', value: 'skipped' },
    { type: 'identify', axis: 'waste', value: 'answered' }, // 옛 기록(현장 구분 없음)
    { type: 'identify', axis: 'waste', value: 'unknown' },
    { id: 'x1', type: 'identify', caseId: 'a', axis: 'duration', value: 'garbage' },
  ]);
  const d = f.byAxis.duration;
  ok(d.total === 4 && d.answered === 1 && d.guessed === 1 && d.unknown === 1 && d.skipped === 1, '기간 축 4상태 분리 집계');
  ok(d.answerRate === 50 && d.sureRate === 25 && d.guessedRate === 25 && d.unknownRate === 25 && d.skippedRate === 25,
    '응답률(추측 포함)·확실·추측·모름·무답률 분리');
  ok(f.byAxis.waste.answerRate === 50 && f.byAxis.waste.unknownRate === 50, '옛 answered/unknown 기록 하위호환');
  ok(f.duration.answers.oneDay === 1 && f.duration.answers.twoDay === 1 && f.duration.expectedDaysN === 1 && f.duration.expectedDaysMedian === 2,
    '기간 답 분포·예상일수 강조 집계');
  ok(f.dropped === 1, '깨진 상태값 제외');
}

// 2. 같은 현장 축 재답은 마지막만 (추측→확실 정정)
{
  const f = funnelAggregate([
    { id: '1', type: 'identify', caseId: 'a', axis: 'scope', value: 'guessed', answer: 'finish' },
    { id: '2', type: 'identify', caseId: 'a', axis: 'scope', value: 'answered', answer: 'strip' },
    { id: '2', type: 'identify', caseId: 'a', axis: 'scope', value: 'answered', answer: 'strip' },
  ]);
  ok(f.byAxis.scope.total === 1 && f.byAxis.scope.answered === 1 && f.byAxis.scope.guessed === 0 && f.superseded === 1 && f.dropped === 1,
    '같은 현장 축 마지막 답만·중복 기록 제외');
}

// 3. 발송 스냅샷: 완료율·추측 포함·금액 구간, sent 이중합산 없음
{
  const f = funnelAggregate([
    { id: 's1', type: 'sent', caseId: 'a', value: 'final' },
    { id: 'p1', type: 'snapshot', caseId: 'a', value: 'final', identifyComplete: true, axes: { scope: 'answered', duration: 'answered' }, amountMan: 450 },
    { id: 's2', type: 'sent', caseId: 'b', value: 'final' },
    { id: 'p2', type: 'snapshot', caseId: 'b', value: 'final', identifyComplete: true, axes: { scope: 'guessed', duration: 'guessed' }, amountMan: 900 },
    { id: 's3', type: 'gate-bypass', caseId: 'c', value: 'tentative' },
    { id: 'p3', type: 'snapshot', caseId: 'c', value: 'tentative', identifyComplete: false, bypass: true, axes: { waste: 'skipped', duration: 'skipped' }, amountMan: 150 },
    // 같은 현장 재발송 — 최신 스냅샷만 완료율에 센다
    { id: 'p3b', type: 'snapshot', caseId: 'c', value: 'final', identifyComplete: true, axes: { waste: 'answered', duration: 'answered' }, amountMan: 200 },
  ]);
  ok(f.sent === 3 && f.sentFinal === 2 && f.bypass === 1, '스냅샷이 발송 건수를 이중으로 세지 않음');
  ok(f.snapshot.cases === 3 && f.snapshot.events === 4, '스냅샷 현장당 최신 1건');
  ok(f.snapshot.identifyCompleteRate === 100 && f.snapshot.completeNoGuess === 2 && f.snapshot.completeWithGuess === 1,
    '식별완료율·추측 없는 완료·추측 포함 완료 분리');
  ok(Math.abs(f.snapshot.withGuessRate - 100 / 3) < 1e-9, '추측 포함 현장 비율');
  ok(f.snapshot.amountBands['300to500'] === 1 && f.snapshot.amountBands['500to1000'] === 1 && f.snapshot.amountBands['100to300'] === 1,
    '금액 구간별 분포');
  ok(f.snapshot.byGroup.completeNoGuess.medianAmountMan === 325 && f.snapshot.byGroup.completeWithGuess.medianAmountMan === 900
    && f.snapshot.byGroup.incomplete.n === 0, '그룹별 발송가 중앙값');
}

// 4. 정규화: 허용 칸만, 축 이름 통일, 모름은 추측 토글에도 unknown
{
  const e = normalizeFunnelEvent({
    type: 'identify', caseId: 'a', axis: 'baseline', value: 'guessed', answer: 'fixture',
    clientName: '홍길동', phone: '010-0000-0000', notes: '메모', amountMan: 300,
  });
  ok(e.axis === 'restoreBaseline' && e.value === 'guessed' && !('clientName' in e) && !('phone' in e) && !('notes' in e),
    '정규화: 축 이름 통일·손님 정보 칸 제거');
  ok(normalizeFunnelEvent({ type: 'identify', axis: 'duration', value: 'maybe' }) === null, '허용 밖 상태값 거절');
  ok(funnelValue('unknown', true) === 'unknown' && funnelValue('answered', true) === 'guessed'
    && funnelValue('answered', false) === 'answered' && funnelValue('skipped', true) === 'skipped',
    '추측 토글은 답한 경우에만 guessed');
}

// 5. 스냅샷 조립: 누락 축·기간 무답, 금액 연결
{
  let c = { id: 'case1', trade: 'demolition', subScopes: [] };
  c = { ...c, ...funnelCasePatch(c, { type: 'identify', caseId: 'case1', axis: 'scope', value: 'guessed', answer: 'finish', stage: 'prelim' }) };
  const snap = funnelSnapshotEvent({
    c, trade: 'demolition', finalQuote: false, identifyComplete: false,
    identifyMissing: ['폐기물 책임', '장소'], amountMan: 300, finalMan: 330,
    interval: { typicalLow: 250, typicalHigh: 380, wideLow: 200, wideHigh: 460 },
  });
  ok(snap.axes.scope === 'guessed' && snap.axes.waste === 'skipped' && snap.axes.place === 'skipped' && snap.axes.duration === 'skipped',
    '스냅샷: 답한 축 상태 + 누락·기간 축 무답 처리');
  ok(snap.amountMan === 300 && snap.finalMan === 330 && snap.rangeLowMan === 250 && snap.rangeHighMan === 380 && snap.wideHighMan === 460,
    '스냅샷: 가견적 구간·최종 금액 연결');
}

// 6. 현장 미러: 백업·저장 정화·병합 보존, 이중합산 방지
{
  let c = {
    id: 'case1', title: '현장', trade: 'demolition', sizeValue: '24', sizeUnit: '평',
    notes: '24평 철거', calibrationVersion: 3,
  };
  c = { ...c, ...funnelCasePatch(c, { type: 'identify', caseId: 'case1', axis: 'duration', value: 'guessed', answer: 'oneDay', stage: 'prelim' }) };
  const snap = funnelSnapshotEvent({
    c, trade: 'demolition', identifyComplete: false, identifyMissing: ['폐기물 책임'],
    amountMan: 300, finalMan: 330, interval: { typicalLow: 250, typicalHigh: 380 },
  });
  c = { ...c, ...funnelCasePatch(c, snap) };
  const backup = buildBackup({ cases: [c], settings: {} });
  ok(backup.cases[0].identifyFunnel?.axes?.duration?.status === 'guessed', '백업 파일에 퍼널 미러 보존');
  ok(backupHasSecrets(backup) === false, '퍼널 미러가 비밀 검사에 걸리지 않음');
  ok(sanitizeStoredCase(c)?.identifyFunnel?.snapshots?.length === 1, '저장 정화에서 퍼널 미러 보존');
  const mergedOnly = applyMerge([], [c]);
  ok(mergedOnly[0].identifyFunnel?.axes?.duration?.status === 'guessed', '병합: 한쪽에만 있는 현장 미러 보존');
  const other = { ...c, notes: '다른 메모', identifyFunnel: { v: 2, axes: { waste: { status: 'answered' } }, snapshots: [] } };
  const mergedConflict = applyMerge([c], [other], { case1: 'current' });
  ok(mergedConflict[0].identifyFunnel?.axes?.duration?.status === 'guessed', '병합 충돌: 고른 쪽 미러 유지');
  const agg = funnelCaseAggregate([mergedConflict[0], mergedConflict[0]]);
  ok(agg.snapshot.cases === 1 && agg.byAxis.duration.total === 1, '미러 집계 현장·축당 1건 (이중합산 없음)');
  // 손님 문서 무누출
  const calc = computeEstimate(c);
  const txt = quoteText(buildQuote(c, calc), calc);
  ok(!/identifyFunnel|guessed|추측으로 적/.test(txt), '손님 문서에 퍼널 내부 정보 없음');
}

// 7. 완료 판정 — 기간 축 승격(3단계): 무답·모름은 미완료, 추측 답은 완료로
// 인정하되 퍼널에는 guessed로 남는다 (상세 회귀는 accuracy-duration-v513).
{
  const base = {
    trade: 'demolition', sizeValue: '24', sizeUnit: '평', notes: '24평 가게 철거',
    place: 'commercial', placeAnswer: 'commercial',
    demolition: { scopeKind: 'strip', scopeConfirmed: true },
    survey: { wasteIncluded: true, subsidyBasis: 'none' },
    lifting: { elevator: 'yes' },
  };
  const missingNoDuration = identifyMissingAxes(base);
  const missingUnknown = identifyMissingAxes({
    ...base, demolition: { ...base.demolition, durationKind: 'unknown' },
  });
  const missingGuessed = identifyMissingAxes({
    ...base,
    demolition: { ...base.demolition, durationKind: 'oneDay' },
    identifyFunnel: { v: 2, axes: { duration: { status: 'guessed' } }, snapshots: [] },
  });
  ok(missingNoDuration.includes('기간') && missingUnknown.includes('기간')
    && !missingGuessed.includes('기간'),
  '기간 무답·모름은 미완료, 추측 답은 완료 인정 (3단계 승격)');
}

// 8. recordFunnel 로컬 기록 + 보고 문구
{
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) || null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
  recordFunnel({ type: 'identify', caseId: 'a', axis: 'duration', value: 'guessed', answer: 'oneDay', stage: 'prelim', amountMan: 300 });
  recordFunnel({ type: 'identify', caseId: 'a', axis: 'duration', value: 'bogus' });
  const rows = JSON.parse(store.get('hyunjang-funnel-v1'));
  ok(rows.length === 1 && rows[0].value === 'guessed' && rows[0].id && rows[0].at, '로컬 퍼널 기록·깨진 값 미기록');
  const report = buildMetricsReport({
    cases: [],
    funnelRows: [
      ...rows,
      { id: 'p1', type: 'snapshot', caseId: 'a', value: 'tentative', identifyComplete: false, axes: { duration: 'guessed', waste: 'skipped' }, amountMan: 300 },
    ],
  });
  ok(report.includes('기간 축(강조)') && report.includes('추측 1') && report.includes('발송 스냅샷')
    && report.includes('식별완료율') && report.includes('금액 구간'), '지표 보고에 기간 강조·스냅샷·금액 구간');
}

// 9. UI 배선 (소스 고정) — 철거 질문 기록·추측 토글·건너뛰기·발송 스냅샷
{
  const est = src('../src/components/tabs/EstimateTab.jsx');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  const doc = src('../src/components/tabs/DocTab.jsx');
  ok(est.includes("applyAnswer('duration'") && est.includes("applyAnswer('scope'") && est.includes("applyAnswer('waste'")
    && est.includes('대충 골랐어요') && est.includes('이 질문은 건너뛰기'), '가견적 탭 철거 질문 기록·추측 토글·건너뛰기 배선');
  ok(survey.includes("tap('duration'") && survey.includes('대충 골랐어요') && survey.includes("stage: 'survey'"),
    '답사 탭 기간 행·추측 토글 배선');
  ok(doc.includes('funnelSnapshotEvent') && doc.includes('funnelCasePatch'), '발송 스냅샷 배선');
}

console.log(`accuracy-funnel-v512: ${n}건 통과`);
