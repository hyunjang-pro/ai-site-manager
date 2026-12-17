// 지표 3층 보고 (라운드69) — 내부 전용, 손님 문서 아님. 손님 이름·전화 없음.
// A 식별완료 조건부(동결셋 셀 중앙값 기준선) / B 발송 end-to-end(실측) /
// C 비대칭 손실(과소 가중). 세 숫자를 한 숫자로 뭉개지 않는다.
import { errorMetrics, funnelAggregate } from './metrics.js';
import { actualsSummary } from './actuals.js';

const fmt = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? '표본 없음' : `${Number(v).toFixed(1)}%`);

export function actualsMetricRows(cases = []) {
  return (cases || [])
    .map((c) => {
      const s = actualsSummary(c);
      const actual = s.settledMan || s.contractMan;
      const axes = c?.actuals?.identify || {};
      const marked = Object.values(axes).filter((v) => v === 'yes' || v === 'no');
      return {
        predicted: s.sentMan,
        actual,
        sent: s.sentMan > 0,
        bypass: !!(c?.gateBypass?.reason),
        // 식별 답을 전부 맞힌 현장만 조건부로 센다 (답 기록이 없으면 조건부 아님)
        identifyComplete: marked.length > 0 && marked.every((v) => v === 'yes'),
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
  } else {
    lines.push('- 동결 측정 결과 없음');
  }
  lines.push(
    '',
    'B. 발송 견적 end-to-end (완료 현장 실측: 발송가 vs 계약·정산가)',
    `- 표본 ${m.endToEnd.n}건 · MAPE ${fmt(m.endToEnd.mape)} · 중앙편향 ${fmt(m.endToEnd.medianBias)} · ±30% 적중 ${fmt(m.endToEnd.hit30)}`,
    `- 발송 비율 ${fmt(m.endToEnd.sentRate)} · 게이트 우회율 ${fmt(m.endToEnd.bypassRate)} (우회 사유 기록 건 기준)`,
    `- 식별 답 전부 맞힌 현장만: ${m.conditional.n}건 MAPE ${fmt(m.conditional.mape)}`,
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
  lines.push(`- 게이트 우회 기록 ${funnel.bypass}건`);
  return lines.join('\n');
}
