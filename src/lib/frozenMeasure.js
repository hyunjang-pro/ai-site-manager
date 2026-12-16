// 동결 검증셋 공식 측정 v1 (라운드63)
// 예측 입력 정의(공종별 공통): 공종·범위·장소 셀의 평당 금액 중앙값.
// - 학습: 동결셋이 아닌 범위확인(detail=1)·평수>0·장소 기록 행만
// - 마진0 공종 소계(amountBasis margin0)는 손님가와 기준이 달라 학습·측정 모두 제외
// - 셀 표본이 5건 미만이면 공종 전체 중앙값으로 후퇴하고, 그 사실을 기록한다
// - 동결셋으로 튜닝하지 않는다. 이 측정은 라운드 간 비교 전용이다.
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function decodePoolRow(row) {
  const [id, trade, scope, size, low, high, grade, region, place, waste, subsidy, detail, tags, title, note, cluster] = row;
  return {
    id, trade, scope, size: Number(size) || 0,
    amount: ((Number(low) || 0) + (Number(high) || 0)) / 2,
    grade, region, place, waste, subsidy, detail: detail === 1,
    tags: tags ? String(tags).split(',') : [], title, note: note || '', cluster: cluster || '',
    margin0: /공종 소계\(마진0/.test(note || ''),
  };
}

export function measureFrozen(poolRows, frozenIds) {
  const frozen = new Set(frozenIds);
  const rows = poolRows.map(decodePoolRow)
    .filter((r) => r.detail && r.size > 0 && (r.place === 'c' || r.place === 'r') && !r.margin0 && r.amount > 0);
  // 평당 기준이 성립하는 공종만 공식 측정한다. 주방(m)·욕실(칸)은 풀의 size가
  // 아파트 평수라 평당으로 나누면 의미가 없다 — 제외 건수를 따로 센다.
  const PER_PYUNG_TRADES = ['demolition', 'wallpaper'];
  const excludedTrades = rows.filter((r) => frozen.has(r.id) && !PER_PYUNG_TRADES.includes(r.trade)).length;
  const train = rows.filter((r) => !frozen.has(r.id) && PER_PYUNG_TRADES.includes(r.trade));
  const test = rows.filter((r) => frozen.has(r.id) && PER_PYUNG_TRADES.includes(r.trade));
  const cellKey = (r) => `${r.trade}|${r.scope}|${r.place}`;
  const cells = new Map();
  const byTrade = new Map();
  train.forEach((r) => {
    const per = r.amount / r.size;
    if (!cells.has(cellKey(r))) cells.set(cellKey(r), []);
    cells.get(cellKey(r)).push(per);
    if (!byTrade.has(r.trade)) byTrade.set(r.trade, []);
    byTrade.get(r.trade).push(per);
  });
  const results = test.map((r) => {
    const cell = cells.get(cellKey(r)) || [];
    const useCell = cell.length >= 5;
    const base = useCell ? cell : (byTrade.get(r.trade) || []);
    const predPer = base.length ? median(base) : 0;
    const pred = predPer * r.size;
    const err = pred > 0 ? Math.abs(pred - r.amount) / r.amount : null;
    const signed = pred > 0 ? (pred - r.amount) / r.amount : null;
    return { id: r.id, trade: r.trade, scope: r.scope, place: r.place, size: r.size, actual: r.amount, pred: Math.round(pred), err, signed, cellN: cell.length, fallback: !useCell };
  }).filter((r) => r.err !== null);
  const agg = (rs) => rs.length ? {
    n: rs.length,
    mape: +(rs.reduce((a, r) => a + r.err, 0) / rs.length * 100).toFixed(1),
    bias: +(rs.reduce((a, r) => a + r.signed, 0) / rs.length * 100).toFixed(1),
    hit30: +(rs.filter((r) => r.err <= 0.3).length / rs.length * 100).toFixed(1),
    // 비대칭 손실: 과소(예측<실제)에 2배 가중
    wmape2: +(rs.reduce((a, r) => a + r.err * (r.signed < 0 ? 2 : 1), 0) / rs.length * 100).toFixed(1),
  } : { n: 0, mape: null, bias: null, hit30: null, wmape2: null };
  const byTradeOut = {};
  [...new Set(results.map((r) => r.trade))].forEach((t) => { byTradeOut[t] = agg(results.filter((r) => r.trade === t)); });
  return {
    definition: '공종·범위·장소 셀 평당 중앙값 (셀 5건 미만이면 공종 중앙값 후퇴), 마진0 소계 제외',
    trainN: train.length,
    frozenEligibleN: test.length,
    measured: agg(results),
    byTrade: byTradeOut,
    fallbackN: results.filter((r) => r.fallback).length,
    excludedNonPyungN: excludedTrades,
    results,
  };
}
