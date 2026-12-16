// 지표 3층 (라운드56) — 식별 완료 조건부 / 발송 end-to-end / 비대칭 손실.
// 같은 오차를 한 숫자로 뭉개면 게이트 선택효과와 적자 꼬리가 숨는다.
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function errorMetrics(rows = []) {
  const valid = (Array.isArray(rows) ? rows : [])
    .map((r) => ({ predicted: num(r?.predicted), actual: num(r?.actual), identifyComplete: r?.identifyComplete === true, sent: r?.sent === true, bypass: r?.bypass === true }))
    .filter((r) => r.predicted > 0 && r.actual > 0);
  const summarize = (list) => {
    if (!list.length) return { n: 0, mape: null, medianBias: null, hit30: null, under30: null, wMape2: null, wMape3: null };
    const errors = list.map((r) => (r.predicted - r.actual) / r.actual);
    const sorted = [...errors].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const weighted = (underWeight) => list.reduce((sum, r) => {
      const e = (r.predicted - r.actual) / r.actual;
      return sum + Math.abs(e) * (e < 0 ? underWeight : 1);
    }, 0) / list.length * 100;
    return {
      n: list.length,
      mape: errors.reduce((s, e) => s + Math.abs(e), 0) / list.length * 100,
      medianBias: median * 100,
      hit30: errors.filter((e) => Math.abs(e) <= 0.3).length / list.length * 100,
      under30: errors.filter((e) => e < -0.3).length / list.length * 100,
      wMape2: weighted(2),
      wMape3: weighted(3),
    };
  };
  const sent = valid.filter((r) => r.sent);
  return {
    conditional: summarize(valid.filter((r) => r.identifyComplete)),
    endToEnd: { ...summarize(sent), sentRate: valid.length ? sent.length / valid.length * 100 : null, bypassRate: sent.length ? sent.filter((r) => r.bypass).length / sent.length * 100 : null },
    asymmetric: summarize(valid),
  };
}

export function funnelAggregate(rows = []) {
  const byAxis = {};
  let bypass = 0;
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.type === 'gate-bypass') bypass += 1;
    if (row?.type !== 'identify' || !row.axis) continue;
    const bucket = byAxis[row.axis] || (byAxis[row.axis] = { answered: 0, unknown: 0, total: 0 });
    bucket.total += 1;
    if (row.value === 'unknown') bucket.unknown += 1;
    else bucket.answered += 1;
  }
  for (const bucket of Object.values(byAxis)) {
    bucket.answerRate = bucket.total ? bucket.answered / bucket.total * 100 : null;
    bucket.unknownRate = bucket.total ? bucket.unknown / bucket.total * 100 : null;
  }
  return { byAxis, bypass };
}
