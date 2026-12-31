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

// 식별 퍼널 집계 (라운드51/79/104 + 정확도 2단계 세분화)
// 응답 상태 4종: answered(확실히 답함) / guessed(대충·추측으로 답함) /
// unknown(모른다고 답함) / skipped(무답·건너뜀). 옛 기록 answered/unknown은
// 그대로 읽는다(하위호환). snapshot 이벤트는 발송 시점의 축별 상태+금액을
// 현장당 최신 1건으로 접어 식별완료율·금액 구간을 낸다 — sent/gate-bypass
// 이벤트와 별도 타입이라 발송 건수를 이중으로 세지 않는다.
export const FUNNEL_VALUES = ['answered', 'guessed', 'unknown', 'skipped'];
const AMOUNT_BANDS = [
  { id: 'under100', label: '100만원 미만', max: 100 },
  { id: '100to300', label: '100~300만원', max: 300 },
  { id: '300to500', label: '300~500만원', max: 500 },
  { id: '500to1000', label: '500~1000만원', max: 1000 },
  { id: 'over1000', label: '1000만원 이상', max: Infinity },
];
const cleanAmount = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n) : 0;
};
const medianOf = (list) => {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export function funnelAggregate(rows = []) {
  const byAxis = {};
  let bypass = 0;
  let sent = 0;
  let sentFinal = 0;
  // 라운드104 퍼널 오염 차단: 깨진 행·같은 기록 중복·같은 현장 축을
  // 여러 번 눌러 쌓인 답은 집계에서 빼고, 뺀 건수를 그대로 돌려준다.
  let dropped = 0;
  let superseded = 0;
  const seenIds = new Set();
  const identifyRows = [];
  const identifyByCaseAxis = new Map();
  const snapshotByCase = new Map(); // 현장당 최신 발송 스냅샷 1건
  let snapshots = 0;
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row !== 'object' || !['identify', 'sent', 'gate-bypass', 'snapshot'].includes(row.type)) { dropped += 1; continue; }
    if (row.id) {
      if (seenIds.has(row.id)) { dropped += 1; continue; }
      seenIds.add(row.id);
    }
    if (row.type === 'gate-bypass') { bypass += 1; sent += 1; if (row.value === 'final') sentFinal += 1; continue; }
    if (row.type === 'sent') { sent += 1; if (row.value === 'final') sentFinal += 1; continue; }
    if (row.type === 'snapshot') {
      if (!row.caseId || typeof row.caseId !== 'string') { dropped += 1; continue; }
      snapshots += 1;
      if (snapshotByCase.has(row.caseId)) superseded += 1;
      snapshotByCase.set(row.caseId, row);
      continue;
    }
    if (!/^[A-Za-z][\w-]*$/.test(String(row.axis || '')) || !FUNNEL_VALUES.includes(row.value)) { dropped += 1; continue; }
    if (row.caseId) {
      const key = `${row.caseId}|${row.axis}`;
      if (identifyByCaseAxis.has(key)) superseded += 1;
      identifyByCaseAxis.set(key, row); // 마지막 답만 센다 (토글 반복 오염 방지)
    } else {
      identifyRows.push(row); // 옛 기록은 현장 구분이 없어 그대로 센다
    }
  }
  const durationAnswers = {};
  const expectedDaysList = [];
  const bathroomAreaAnswers = {};
  const bathroomAreaSqmList = [];
  // 규모 축 강조 (정확도 착수 2탄) — 답 분포 + 칸수·방 개수 값 분포
  const scaleAnswers = { bathroomKans: {}, wallpaperRooms: {}, wallpaperCeiling: {}, kitchenShape: {}, demolitionLabor: {}, wasteVehicles: {}, wasteCharacter: {}, demolitionWall: {}, demolitionFinish: {}, wallpaperExtras: {}, bathroomExtras: {}, kitchenExtras: {}, materialGrade: {} };
  const kansList = [];
  const roomsList = [];
  const manDaysList = [];
  const vehiclesList = [];
  for (const row of [...identifyRows, ...identifyByCaseAxis.values()]) {
    const bucket = byAxis[row.axis] || (byAxis[row.axis] = {
      answered: 0, guessed: 0, unknown: 0, skipped: 0, total: 0,
    });
    bucket.total += 1;
    bucket[row.value] += 1;
    if (row.axis === 'duration') {
      const ans = typeof row.answer === 'string' && /^[A-Za-z][\w-]*$/.test(row.answer) ? row.answer : '';
      if (ans) durationAnswers[ans] = (durationAnswers[ans] || 0) + 1;
      const days = Number(row.expectedDays);
      if (Number.isFinite(days) && days > 0 && days <= 30) expectedDaysList.push(days);
    }
    if (row.axis === 'bathroomArea') {
      // 선택 입력이라 입력 여부 자체가 실측 대상이다 (정확도 4단계).
      const ans = typeof row.answer === 'string' && /^[A-Za-z][\w:.-]*$/.test(row.answer) ? row.answer : '';
      if (ans) bathroomAreaAnswers[ans] = (bathroomAreaAnswers[ans] || 0) + 1;
      const sqm = Number(row.areaSqm);
      if (Number.isFinite(sqm) && sqm > 0 && sqm <= 30) bathroomAreaSqmList.push(sqm);
    }
    if (scaleAnswers[row.axis]) {
      const ans = typeof row.answer === 'string' && /^[A-Za-z][\w:.-]*$/.test(row.answer) ? row.answer : '';
      if (ans) scaleAnswers[row.axis][ans] = (scaleAnswers[row.axis][ans] || 0) + 1;
      if (row.axis === 'bathroomKans') {
        const kans = Number(row.kans);
        if (Number.isInteger(kans) && kans >= 1 && kans <= 20) kansList.push(kans);
      }
      if (row.axis === 'wallpaperRooms') {
        const rooms = Number(row.rooms);
        if (Number.isInteger(rooms) && rooms >= 1 && rooms <= 20) roomsList.push(rooms);
      }
      if (row.axis === 'demolitionLabor') {
        const md = Number(row.manDays);
        if (Number.isFinite(md) && md >= 0.5 && md <= 900) manDaysList.push(md);
      }
      if (row.axis === 'wasteVehicles') {
        const v = Number(row.vehicles);
        if (Number.isInteger(v) && v >= 1 && v <= 100) vehiclesList.push(v);
      }
    }
  }
  for (const bucket of Object.values(byAxis)) {
    const pct = (n) => (bucket.total ? n / bucket.total * 100 : null);
    bucket.answerRate = pct(bucket.answered + bucket.guessed); // 응답률(추측 포함)
    bucket.sureRate = pct(bucket.answered); // 확실히 답한 비율
    bucket.guessedRate = pct(bucket.guessed);
    bucket.unknownRate = pct(bucket.unknown);
    bucket.skippedRate = pct(bucket.skipped);
  }
  // 발송 스냅샷: 현장당 최신 1건 기준 식별완료율·추측 포함률·금액 구간.
  // 추측이 섞인 완료와 추측 없는 완료를 갈라야 나중에 조건부 오차를
  // "식별완료"와 "추측 포함"으로 나눠 잴 수 있다.
  const snapRows = [...snapshotByCase.values()];
  const snapAxes = (r) => (r.axes && typeof r.axes === 'object' && !Array.isArray(r.axes) ? r.axes : {});
  const hasGuess = (r) => Object.values(snapAxes(r)).includes('guessed');
  const completeRows = snapRows.filter((r) => r.identifyComplete === true);
  const completeNoGuess = completeRows.filter((r) => !hasGuess(r));
  const incompleteRows = snapRows.filter((r) => r.identifyComplete !== true);
  const amountBands = Object.fromEntries(AMOUNT_BANDS.map((b) => [b.id, 0]));
  for (const r of snapRows) {
    const amt = cleanAmount(r.amountMan);
    if (!amt) continue;
    const band = AMOUNT_BANDS.find((b) => amt < b.max) || AMOUNT_BANDS[AMOUNT_BANDS.length - 1];
    amountBands[band.id] += 1;
  }
  const groupAmount = (list) => ({
    n: list.length,
    medianAmountMan: medianOf(list.map((r) => cleanAmount(r.amountMan)).filter(Boolean)),
  });
  const snapshotAgg = {
    events: snapshots,
    cases: snapRows.length,
    identifyComplete: completeRows.length,
    identifyCompleteRate: snapRows.length ? completeRows.length / snapRows.length * 100 : null,
    completeNoGuess: completeNoGuess.length,
    completeNoGuessRate: snapRows.length ? completeNoGuess.length / snapRows.length * 100 : null,
    completeWithGuess: completeRows.length - completeNoGuess.length,
    withGuessRate: snapRows.length ? snapRows.filter(hasGuess).length / snapRows.length * 100 : null,
    bypassCases: snapRows.filter((r) => r.bypass === true).length,
    amountBands,
    amountBandLabels: Object.fromEntries(AMOUNT_BANDS.map((b) => [b.id, b.label])),
    byGroup: {
      completeNoGuess: groupAmount(completeNoGuess),
      completeWithGuess: groupAmount(completeRows.filter(hasGuess)),
      incomplete: groupAmount(incompleteRows),
    },
  };
  return {
    byAxis,
    // 기간 축 강조 집계 (정확도 3단계 승격 판단의 실측 근거)
    duration: byAxis.duration
      ? { ...byAxis.duration, answers: durationAnswers, expectedDaysN: expectedDaysList.length, expectedDaysMedian: medianOf(expectedDaysList) }
      : { answered: 0, guessed: 0, unknown: 0, skipped: 0, total: 0, answerRate: null, sureRate: null, guessedRate: null, unknownRate: null, skippedRate: null, answers: {}, expectedDaysN: 0, expectedDaysMedian: null },
    // 욕실 면적 강조 집계 (정확도 4단계 — 선택 입력 입력률·값 분포)
    bathroomArea: byAxis.bathroomArea
      ? { ...byAxis.bathroomArea, answers: bathroomAreaAnswers, areaSqmN: bathroomAreaSqmList.length, areaSqmMedian: medianOf(bathroomAreaSqmList) }
      : { answered: 0, guessed: 0, unknown: 0, skipped: 0, total: 0, answerRate: null, sureRate: null, guessedRate: null, unknownRate: null, skippedRate: null, answers: {}, areaSqmN: 0, areaSqmMedian: null },
    // 규모 축 강조 집계 (정확도 착수 2탄 — 응답률·답 분포·값 중앙값,
    // 칸수는 2칸 이상 비율이 1칸 가정 과소의 크기를 가늠하는 섀도 근거)
    ...Object.fromEntries(Object.keys(scaleAnswers).map((axis) => [axis,
      byAxis[axis]
        ? {
          ...byAxis[axis], answers: scaleAnswers[axis],
          ...(axis === 'bathroomKans' ? {
            kansN: kansList.length, kansMedian: medianOf(kansList),
            twoPlusRate: kansList.length ? kansList.filter((k) => k >= 2).length / kansList.length * 100 : null,
          } : {}),
          ...(axis === 'wallpaperRooms' ? { roomsN: roomsList.length, roomsMedian: medianOf(roomsList) } : {}),
          ...(axis === 'demolitionLabor' ? { manDaysN: manDaysList.length, manDaysMedian: medianOf(manDaysList) } : {}),
          ...(axis === 'wasteVehicles' ? {
            vehiclesN: vehiclesList.length, vehiclesMedian: medianOf(vehiclesList),
            vehiclesTwoPlusRate: vehiclesList.length ? vehiclesList.filter((v) => v >= 2).length / vehiclesList.length * 100 : null,
          } : {}),
        }
        : {
          answered: 0, guessed: 0, unknown: 0, skipped: 0, total: 0,
          answerRate: null, sureRate: null, guessedRate: null, unknownRate: null, skippedRate: null,
          answers: {},
          ...(axis === 'bathroomKans' ? { kansN: 0, kansMedian: null, twoPlusRate: null } : {}),
          ...(axis === 'wallpaperRooms' ? { roomsN: 0, roomsMedian: null } : {}),
          ...(axis === 'demolitionLabor' ? { manDaysN: 0, manDaysMedian: null } : {}),
          ...(axis === 'wasteVehicles' ? { vehiclesN: 0, vehiclesMedian: null, vehiclesTwoPlusRate: null } : {}),
        }])),
    snapshot: snapshotAgg,
    bypass, sent, sentFinal, dropped, superseded,
  };
}

// 현장에 미러링된 퍼널 스냅샷(c.identifyFunnel) 집계 — 백업·병합을 거쳐
// 살아남은 기록으로 실측(계약·정산가)과 조인하기 위한 것. 로컬 이벤트
// 로그(funnelAggregate)와 같은 발송을 가리키므로 둘을 합산하면 이중합산이다.
export function funnelCaseAggregate(cases = []) {
  const rows = [];
  for (const c of Array.isArray(cases) ? cases : []) {
    const snaps = Array.isArray(c?.identifyFunnel?.snapshots) ? c.identifyFunnel.snapshots : [];
    const last = snaps[snaps.length - 1];
    if (last && typeof last === 'object') rows.push({ type: 'snapshot', caseId: c.id, ...last });
    const axes = c?.identifyFunnel?.axes;
    if (axes && typeof axes === 'object') {
      for (const [axis, v] of Object.entries(axes)) {
        if (v && FUNNEL_VALUES.includes(v.status)) {
          rows.push({ type: 'identify', caseId: c.id, axis, value: v.status, answer: v.answer, expectedDays: v.expectedDays, areaSqm: v.areaSqm, kans: v.kans, rooms: v.rooms, laborPeople: v.laborPeople, laborDays: v.laborDays, manDays: v.manDays, vehicles: v.vehicles });
        }
      }
    }
  }
  return funnelAggregate(rows);
}
