// 지표 3층 보고 (라운드69) — 내부 전용, 손님 문서 아님. 손님 이름·전화 없음.
// A 식별완료 조건부(동결셋 셀 중앙값 기준선) / B 발송 end-to-end(실측) /
// C 비대칭 손실(과소 가중). 세 숫자를 한 숫자로 뭉개지 않는다.
import { errorMetrics, funnelAggregate } from './metrics.js';
import { actualsSummary, answeredAxes, isCompletedCase } from './actuals.js';

const fmt = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? '표본 없음' : `${Number(v).toFixed(1)}%`);

export function actualsMetricRows(cases = []) {
  return (cases || [])
    // 라운드91: 완료 현장만 표본이다. 진행 중 미리 적은 금액은 end-to-end가 아니다.
    .filter((c) => isCompletedCase(c))
    .map((c) => {
      const s = actualsSummary(c);
      const actual = (s.settledMan && !s.settledSuspicious) ? s.settledMan
        : (s.contractMan && !s.contractSuspicious) ? s.contractMan : 0;
      // 라운드91: 실제로 답했던 축을 전부 기록하고 전부 맞힌 경우만 조건부.
      // 안 답한 축에 심긴 기록·일부만 맞힌 기록을 조건부로 세지 않는다.
      const axes = answeredAxes(c);
      const identify = c?.actuals?.identify || {};
      const identifyComplete = axes.length > 0
        && axes.every((a) => identify[a.id] === 'yes');
      // 우회는 보낸 견적판에 남은 기록 기준 (지금 화면의 낡은 우회 사유 아님)
      const bypass = (Array.isArray(c?.quoteVersions) ? c.quoteVersions : [])
        .some((v) => v?.sent && v?.gateBypass?.reason);
      return {
        predicted: s.sentMan,
        actual,
        sent: s.sentMan > 0,
        bypass,
        identifyComplete,
        usable: s.usable,
      };
    })
    .filter((r) => r.usable && r.predicted > 0 && r.actual > 0);
}

export function buildMetricsReport({ frozen = null, cases = [], funnelRows = [], at = '' } = {}) {
  const rows = actualsMetricRows(cases);
  const m = errorMetrics(rows);
  const funnel = funnelAggregate(funnelRows);
  const lines = [
    `[지표 3층 보고${at ? ` ${at}` : ''}] 내부 전용 — 손님에게 보내지 마세요`,
    '',
    'A. 식별 완료 조건부 (동결 검증셋, 튜닝 금지·라운드 간 비교 전용)',
  ];
  if (frozen?.measured) {
    lines.push(
      `- 예측 정의: ${frozen.definition}`,
      `- 표본 ${frozen.measured.n}건 (학습 ${frozen.trainN}건, 셀 부족 후퇴 ${frozen.fallbackN}건, 비평당 공종 제외 ${frozen.excludedNonPyungN}건)`,
      `- MAPE ${fmt(frozen.measured.mape)} · 편향 ${fmt(frozen.measured.bias)} · ±30% 적중 ${fmt(frozen.measured.hit30)}`,
      '- 주의: 셀 중앙값 기준선이지 엔진 점추정이 아닙니다. 식별완료 조건부 15%는 목표이며 달성 선언이 아닙니다.',
    );
    Object.entries(frozen.byTrade || {}).forEach(([trade, v]) => {
      lines.push(`  · ${trade} ${v.n}건 MAPE ${fmt(v.mape)} 편향 ${fmt(v.bias)}`);
    });
    // 오차 분해 (라운드86) — 표본 한계와 셀 기여를 같이 적는다. 튜닝 금지.
    const dec = frozen.decomposition;
    if (dec?.n) {
      lines.push(`- 오차 분해: 중앙 오차 ${fmt(dec.medianErrPct)} · 오차 큰 2건 빼면 MAPE ${fmt(dec.trimmedTop2Mape)} (표본 ${dec.n}건이라 큰 오차 몇 건이 MAPE를 크게 움직입니다)`);
      dec.cells.forEach((cell) => {
        lines.push(`  · 셀 ${cell.key} 동결 ${cell.n}건(학습 ${cell.cellTrainN}건${cell.fallback ? ', 셀 부족 후퇴' : ''}) MAPE ${fmt(cell.mape)} 편향 ${fmt(cell.bias)} · 전체 MAPE 기여 ${cell.contributionPp}pp`);
      });
      if (dec.topInfluence?.length) {
        lines.push(`- 영향 큰 행: ${dec.topInfluence.map((t) => `${t.id} 오차 ${t.errPct}%(빼면 MAPE -${t.mapeDropPp}pp)`).join(' · ')}`);
      }
      lines.push('- 표본 한계: 동결 표본이 작고 철거 상가 셀에 몰려 있어, 신규 학습 사례 1~2건이 셀 중앙값을 움직이면 MAPE가 1pp 안팎 오르내립니다. 방향 판단은 셀 기여와 편향을 함께 보세요.');
    }
  } else {
    lines.push('- 동결 측정 결과 없음');
  }
  lines.push(
    '',
    'B. 발송 견적 end-to-end (완료 현장 실측: 발송가 vs 계약·정산가)',
    `- 표본 ${m.endToEnd.n}건 · MAPE ${fmt(m.endToEnd.mape)} · 중앙편향 ${fmt(m.endToEnd.medianBias)} · ±30% 적중 ${fmt(m.endToEnd.hit30)}`,
    // 라운드114: 표본 행은 이미 발송·실측이 있는 것만이라 '발송 비율'은 늘 100%로
    // 찍혀 거짓말이 됐다. 완료 현장 중 표본이 확보된 건수로 바꿔 적는다.
    `- 완료 현장 ${(cases || []).filter((c) => isCompletedCase(c)).length}건 중 실측 표본 ${m.endToEnd.n}건 확보 · 게이트 우회율 ${fmt(m.endToEnd.bypassRate)} (우회 사유 기록 건 기준)`,
    `- 답한 식별 축을 전부 기록·전부 맞힌 완료 현장만: ${m.conditional.n}건 MAPE ${fmt(m.conditional.mape)} (표본 적으면 판단 근거 아님)`,
    // 라운드104: 표본이 모자라면 숫자 옆에 판단 금지를 명시한다
    ...(m.endToEnd.n < 20
      ? [`- 표본 ${m.endToEnd.n}건(20건 미만) — 정확도 판단 금지. 숫자는 방향 참고만 하고 가격·게이트를 바꾸는 근거로 쓰지 마세요.`]
      : []),
    '',
    'C. 비대칭 손실 (과소가 과대보다 비싸다)',
    `- 과소 -30% 초과 비율 ${fmt(m.asymmetric.under30)} · wMAPE(과소2배) ${fmt(m.asymmetric.wMape2)} · wMAPE(과소3배) ${fmt(m.asymmetric.wMape3)}`,
    frozen?.measured ? `- 동결셋 wMAPE(과소2배) ${fmt(frozen.measured.wmape2)}` : '- 동결셋 비대칭 손실 없음',
    '',
    '식별 질문 응답 퍼널 (로컬 기록)',
  );
  const axes = Object.entries(funnel.byAxis || {});
  if (!axes.length) lines.push('- 기록 없음 (답사·가견적에서 답하면 쌓입니다)');
  axes.forEach(([axis, v]) => {
    lines.push(`- ${axis}: 답 ${v.answered} · 모름 ${v.unknown} · 응답률 ${fmt(v.answerRate)}`);
  });
  if (axes.length && axes.every(([, v]) => v.total < 10)) {
    lines.push('- 축별 표본이 10건 미만이라 응답률로 질문을 없애거나 바꾸는 판단은 금지입니다.');
  }
  if (funnel.dropped || funnel.superseded) {
    lines.push(`- 퍼널 오염 제외: 깨진·중복 기록 ${funnel.dropped || 0}건, 같은 현장 축의 옛 답 ${funnel.superseded || 0}건은 집계에서 뺐습니다.`);
  }
  lines.push(`- 게이트 우회 기록 ${funnel.bypass}건`);
  lines.push(`- 견적 발송 기록 ${funnel.sent || 0}건 (최종 ${funnel.sentFinal || 0}건 · 가견적 ${(funnel.sent || 0) - (funnel.sentFinal || 0)}건)`);
  return lines.join('\n');
}
