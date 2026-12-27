// 동결 검증셋 셀 중앙값 기준선 측정 v1 (라운드63)
// 주의(2026-12-20 측정 통일): 이 측정은 엔진 점추정 오차가 아니다.
// 공종·범위·장소 셀 평당 중앙값이라는 단순 기준선이 동결 행을 얼마나
// 맞히는지를 재는 값(51.1%, n=33)이며, 엔진 replay 오차는
// replayMeasure.js가 잰다. 두 수치를 같은 "정확도"로 섞어 읽지 않는다.
// 이 파일은 51.1% 시계열의 연속성을 위해 그대로 유지한다.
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
    decomposition: decomposeFrozen(results),
  };
}

// 동결 오차 분해 (라운드86) — MAPE 한 숫자가 표본 몇 건에 끌려가는지 드러낸다.
// 튜닝 근거가 아니라 보고용이다. 셀 기여(pp 합 = MAPE), 중앙 오차,
// 상위 2건 제외 시 MAPE, 한 건을 빼면 MAPE가 몇 pp 움직이는지(영향도).
export function decomposeFrozen(results) {
  const rs = (results || []).filter((r) => r && Number.isFinite(r.err));
  if (!rs.length) return { n: 0, cells: [], medianErrPct: null, trimmedTop2Mape: null, topInfluence: [] };
  const mape = rs.reduce((a, r) => a + r.err, 0) / rs.length * 100;
  const byCell = new Map();
  rs.forEach((r) => {
    const k = `${r.trade}|${r.scope}|${r.place}`;
    if (!byCell.has(k)) byCell.set(k, []);
    byCell.get(k).push(r);
  });
  const cells = [...byCell.entries()].map(([key, list]) => ({
    key,
    n: list.length,
    cellTrainN: list[0].cellN,
    fallback: list[0].fallback === true,
    mape: +(list.reduce((a, r) => a + r.err, 0) / list.length * 100).toFixed(1),
    bias: +(list.reduce((a, r) => a + r.signed, 0) / list.length * 100).toFixed(1),
    // 이 셀이 전체 MAPE에 보태는 몫(pp). 셀들을 다 더하면 MAPE와 같다.
    contributionPp: +(list.reduce((a, r) => a + r.err, 0) / rs.length * 100).toFixed(2),
  })).sort((a, b) => b.contributionPp - a.contributionPp);
  const sorted = [...rs].sort((a, b) => b.err - a.err);
  const trimmed = sorted.slice(2);
  const topInfluence = sorted.slice(0, 5).map((r) => {
    const rest = rs.filter((x) => x.id !== r.id);
    const without = rest.length ? rest.reduce((a, x) => a + x.err, 0) / rest.length * 100 : 0;
    return { id: r.id, errPct: +(r.err * 100).toFixed(0), signedPct: +(r.signed * 100).toFixed(0), mapeDropPp: +(mape - without).toFixed(2) };
  });
  return {
    n: rs.length,
    cells,
    medianErrPct: +(median(rs.map((r) => r.err)) * 100).toFixed(1),
    trimmedTop2Mape: trimmed.length ? +(trimmed.reduce((a, r) => a + r.err, 0) / trimmed.length * 100).toFixed(1) : null,
    topInfluence,
  };
}

// 두 풀 사이의 동결 MAPE 변화 분해 (라운드86) — 어느 셀 중앙값이 움직여
// 어느 동결 행 예측이 바뀌었는지, 신규 학습 행이 무엇인지 가른다.
// 동결 행 자체는 안 바뀌므로 변화는 전부 학습 셀 이동에서 온다.
export function compareFrozen(prevRows, curRows, frozenIds) {
  const prev = measureFrozen(prevRows, frozenIds);
  const cur = measureFrozen(curRows, frozenIds);
  const prevById = new Map(prev.results.map((r) => [r.id, r]));
  const changed = [];
  const cellDeltaPp = {};
  cur.results.forEach((r) => {
    const o = prevById.get(r.id);
    if (!o) return;
    const key = `${r.trade}|${r.scope}|${r.place}`;
    cellDeltaPp[key] = +(((cellDeltaPp[key] || 0) + (r.err - o.err) / cur.results.length * 100)).toFixed(3);
    if (Math.abs(r.err - o.err) > 0.0001) {
      changed.push({
        id: r.id, cell: key, predBefore: o.pred, predAfter: r.pred,
        errBeforePct: +(o.err * 100).toFixed(1), errAfterPct: +(r.err * 100).toFixed(1),
        cellTrainBefore: o.cellN, cellTrainAfter: r.cellN,
      });
    }
  });
  const prevIds = new Set((prevRows || []).map((r) => r[0]));
  const curIds = new Set((curRows || []).map((r) => r[0]));
  return {
    mapeBefore: prev.measured.mape,
    mapeAfter: cur.measured.mape,
    deltaPp: +((cur.measured.mape - prev.measured.mape)).toFixed(2),
    trainBefore: prev.trainN,
    trainAfter: cur.trainN,
    cellDeltaPp,
    changed,
    newRows: (curRows || []).filter((r) => !prevIds.has(r[0])).map((r) => r[0]),
    removedRows: (prevRows || []).filter((r) => !curIds.has(r[0])).map((r) => r[0]),
  };
}
