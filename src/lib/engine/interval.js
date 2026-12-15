// 구간 추정 — "비슷한 현장에서 실제 금액이 우리 견적의 몇 배였나"의 분포로 범위를 만든다.
// ─────────────────────────────────────────────────────────────
// 예전 예상 범위(원가 ×0.96~1.18)는 실제 DB 금액이 안에 드는 비율이 15.7%뿐이었고
// 방향도 반대였다(실제는 견적보다 아래가 많은데 구간은 위로 벌어짐).
// 이제는 실제/예측 비율 분위수로 두 층을 보여준다.
//   보통 범위 = 견적 × [P25, P75]  (열 곳 중 다섯 곳)
//   넓은 범위 = 견적 × [P10, P90]  (열 곳 중 여덟 곳)
// 검증: 전체철거 102건 leave-one-out 커버리지 보통 49.0% / 넓은 80.4% (목표 50/80).
// 구간은 견적가를 바꾸지 않는다 — 정보 표시 전용이다. 손님 문서에는 넣지 않는다.

// [P10, P25, 중앙, P75, P90] — 실제 금액 ÷ 앱 예측
const FULL_OVERALL = [0.42, 0.57, 0.81, 1.15, 1.46];
// 평수 구간별 (n이 작아 전체 분포 쪽으로 축소 추정한다: 구간값×n/(n+20) + 전체×20/(n+20), 로그 스케일)
const FULL_BUCKETS = [
  { max: 15, n: 10, q: [0.86, 0.97, 1.28, 1.81, 2.11] },
  { max: 25, n: 37, q: [0.42, 0.56, 0.7, 0.99, 1.26] },
  { max: 35, n: 14, q: [0.62, 0.8, 0.94, 1.25, 1.94] },
  { max: 60, n: 27, q: [0.41, 0.58, 0.78, 1.0, 1.29] },
  { max: Infinity, n: 14, q: [0.44, 0.52, 0.81, 1.12, 1.2] },
];
// 원복 — DB 10건+추가 4건, 하한 8만/평 적용 후 재산출 (accuracy-r6 4-2절)
const RESTORE_Q = [0.42, 0.71, 0.93, 1.28, 1.47]; // 현장 확인 분위수
// 마감재만·뜯기만·부분·건물 전체 — 전용 표본이 없어 전체 분포를 scope 성격만큼 좁히거나 넓힌 값
const FINISH_Q = [0.5, 0.68, 0.95, 1.3, 1.7];
const STRIP_Q = [0.48, 0.64, 0.9, 1.22, 1.62];
// 보정 v3 기간 성격별 비율 분위수 — 기간 답이 있는 전체철거 102건 재산출,
// 구간 표본수/(표본수+15)로 전체 분포 쪽 축소.
// 라운드11 재산출: 정점 평활+며칠형 계수 적용 뒤 잔차 기준이라 며칠형 중앙값이
// 1.18→1.09로 내려왔다(며칠형 편향 교정이 구간에도 반영됨).
// 라운드13 재산출: 번들A(축소 k25·정점평활 1.0·기울기 0.25%)+4일+ 계수 적용 뒤 잔차 기준,
// 구간 표본수/(표본수+15)로 전체 분포 쪽 축소. 저가 하단 확대(×0.8/×0.9)는 아래에서 유지.
const DURATION_Q = {
  oneDay: [0.59, 0.79, 1.03, 1.2, 1.6],
  twoDay: [0.63, 0.77, 1.01, 1.28, 1.45],
  multiDay: [0.71, 0.81, 1.04, 1.25, 1.52],
};
const PARTIAL_Q = [0.55, 0.75, 1.0, 1.35, 1.9];
const FIXTURE_Q = [0.5, 0.7, 0.95, 1.3, 1.75]; // 집기만 (라운드29)
const STRUCTURAL_Q = [0.4, 0.6, 0.9, 1.4, 2.0];

// 욕실·주방·도배는 행 단위 케이스가 없어 반셀끝 분포(중앙·P25·P75)를 사전분포로 쓴다.
// P10·P90은 로그정규 가정으로 IQR에서 외삽한다. scope 혼합 분포라 구간이 넓게 나온다.
function fromTriple(p25, median, p75) {
  const sigma = Math.log(p75 / p25) / (2 * 0.6745);
  return [
    (median * Math.exp(-1.2816 * sigma)) / median,
    p25 / median,
    1,
    p75 / median,
    (median * Math.exp(1.2816 * sigma)) / median,
  ];
}
const TRADE_Q = {
  bathroom: fromTriple(248, 350, 538),
  kitchen: fromTriple(262, 376, 518),
  wallpaper: fromTriple(270, 352, 410),
};

const shrinkBucket = (bucket) => {
  const w = bucket.n / (bucket.n + 20);
  return bucket.q.map((v, i) => Math.exp(Math.log(v) * w + Math.log(FULL_OVERALL[i]) * (1 - w)));
};

// 확인한 답이 늘수록 구간을 좁힌다 — 중앙값 쪽으로 로그 거리만 줄인다.
function narrow(q, factor) {
  if (!(factor > 0) || factor === 1) return q;
  const med = Math.log(q[2]);
  return q.map((v) => Math.exp(med + (Math.log(v) - med) * factor));
}

const round5 = (v) => {
  if (!(v > 0)) return 0;
  if (v < 1) return Math.round(v * 1000) / 1000; // 극소 금액에서도 구간 순서가 뒤집히지 않게
  return v >= 20 ? Math.max(5, Math.round(v / 5) * 5) : Math.max(1, Math.round(v));
};

export function estimateInterval(ctx = {}) {
  const price = Math.max(0, Number(ctx.price) || 0);
  const trade = ctx.trade || 'custom';
  const kind = ctx.kind || '';
  const questions = [];

  if (ctx.bidLocked || !(price > 0)) {
    return {
      typicalLow: Math.round(price),
      typicalHigh: Math.round(price),
      wideLow: Math.round(price),
      wideHigh: Math.round(price),
      median: Math.round(price),
      confidence: { level: 'mid', label: '보통', reason: ctx.bidLocked ? '공고 수주금액이 정해져 있어요.' : '금액이 아직 없어요.' },
      questions,
      basis: ctx.bidLocked ? '공고 수주금액 기준' : '',
      sample: 0,
    };
  }

  let q;
  let basis;
  let sample = 0;
  if (trade === 'demolition' && DURATION_Q[ctx.durationKind] && !['restore', 'partial', 'structural'].includes(kind)) {
    q = [...DURATION_Q[ctx.durationKind]];
    sample = 102;
    basis = '기간 성격까지 확인한 전체철거 실사례 102건의 실제/예측 비율';
    // 저가 라벨 노이즈(평당 6만 미만 15건: 전부 20평 이상·2일 이하·서울 12건, 지원금 차감·
    // 폐기물 별도 추정) — 점추정을 그쪽으로 끌어내리지 않고 아래쪽 구간만 넓혀 드러낸다.
    if (['oneDay', 'twoDay'].includes(ctx.durationKind) && Number(ctx.pyung) >= 20) {
      q[0] = +(q[0] * 0.8).toFixed(2);
      q[1] = +(q[1] * 0.9).toFixed(2);
    }
  } else if (trade === 'demolition' && kind === 'restore') {
    q = RESTORE_Q;
    sample = 14;
    basis = '원상복구 실사례 14건의 실제/예측 비율';
  } else if (trade === 'demolition' && kind === 'finish') {
    q = FINISH_Q;
    basis = '마감 철거 분포(전체철거 분포를 좁힌 값)';
  } else if (trade === 'demolition' && kind === 'strip') {
    q = STRIP_Q;
    basis = '뜯기만 철거 분포(전체철거 분포를 좁힌 값)';
  } else if (trade === 'demolition' && kind === 'fixture') {
    q = FIXTURE_Q;
    basis = '집기만 철거 분포(전체철거 분포를 좁힌 값)';
  } else if (trade === 'demolition' && kind === 'partial') {
    q = PARTIAL_Q;
    basis = '품목 철거 분포';
  } else if (trade === 'demolition' && kind === 'structural') {
    q = STRUCTURAL_Q;
    basis = '건물 전체 철거 분포(표본 적음)';
  } else if (trade === 'demolition') {
    const pyung = Number(ctx.pyung) || 0;
    const bucket = pyung > 0 ? FULL_BUCKETS.find((b) => pyung <= b.max) : null;
    q = bucket ? shrinkBucket(bucket) : FULL_OVERALL;
    sample = 102;
    basis = '전체철거 실사례 102건의 실제/예측 비율';
  } else if (TRADE_Q[trade]) {
    q = TRADE_Q[trade];
    basis = '반셀프 공사비 분포(scope 혼합이라 넓게 나옵니다)';
  } else if (ctx.band && ctx.band.avg > 0) {
    const b = ctx.band;
    q = [
      Math.max(0.3, Math.min(1, b.min / b.avg)),
      Math.max(0.4, Math.min(1, b.low / b.avg)),
      1,
      Math.max(1, Math.min(2.2, b.high / b.avg)),
      Math.max(1.1, Math.min(3, b.max / b.avg)),
    ];
    basis = '보통 시세 범위의 폭 기준';
  } else {
    q = [0.55, 0.75, 1, 1.3, 1.65];
    basis = '일반적인 견적 변동 폭';
  }

  // 확인 질문 — 답할수록 구간이 좁아진다. 아직 모르는 것만 질문으로 남긴다.
  let factor = 1;
  if (trade === 'demolition' && kind !== 'partial' && kind !== 'fixture') {
    if (!ctx.durationKnown) {
      questions.push({ id: 'duration', label: '며칠 걸리는 일인지 (뜯는 범위와는 별개예요)', shrinkPct: 30 });
      factor *= 1.12; // 기간 무응답 — 구간을 넓히고 신뢰도에 드러낸다 (라운드10)
    } else factor *= 0.9;
    if (!ctx.scopeConfirmed) questions.push({ id: 'scope', label: '어디까지 뜯고 복구하는지 (걸리는 날수와는 별개예요)', shrinkPct: 25 });
    if (!ctx.breakingKnown) questions.push({ id: 'breaking', label: '벽·바닥을 깨는 작업이 있는지', shrinkPct: 8 });
    else factor *= 0.96;
    if (!ctx.placeKnown) questions.push({ id: 'place', label: '상가인지, 집인지', shrinkPct: 8 });
    else factor *= 0.96;
    if (!ctx.wasteKnown) questions.push({ id: 'waste', label: '폐기물 반출까지 맡는지', shrinkPct: 6 });
    else factor *= 0.97;
    // 식별 축 분리 (라운드29): 지원금은 상가·원복·저가 구간에서만, 원복 기준선은 복구 확정 때만 묻는다
    if (ctx.subsidyNeeded && !ctx.subsidyKnown) questions.push({ id: 'subsidy', label: '지원금을 빼고 말한 금액인지, 빼기 전 총액인지', shrinkPct: 10 });
    else if (ctx.subsidyKnown) {
      factor *= 0.97;
      // 지원금 답 구간 차등 (라운드30): 차감 후 금액(net)은 총액 기준 시장 분포보다
      // 아래에 있어 구간을 위로, 총액/없음은 그대로 둔다. 점추정 가격은 바꾸지 않는다.
      if (ctx.subsidyBasis === 'net') q = q.map((v) => v * 1.12);
    }
    if (ctx.restoreBaselineNeeded && !ctx.restoreBaselineKnown) questions.push({ id: 'restoreBaseline', label: '원복 기준 — 설비까지 원래대로인지, 마감 복구까지인지', shrinkPct: 12 });
    else if (ctx.restoreBaselineKnown) {
      // 원복 기준선 구간 차등 (라운드30): 설비 원위치는 일이 더 커 구간이 위로,
      // 마감 복구는 좁아진다. 가격 계수는 Don 결정 대기라 점추정은 그대로다.
      if (ctx.restoreBaseline === 'fixture') { q = q.map((v) => v * 1.08); factor *= 0.98; }
      else if (ctx.restoreBaseline === 'finish') { q = q.map((v) => v * 0.97); factor *= 0.94; }
      else factor *= 0.96;
    }
  }
  if (ctx.sizeUnknown) {
    questions.push({ id: 'size', label: '몇 평인지(규모)', shrinkPct: 20 });
    factor *= 1.25; // 규모를 모르면 구간을 넓힌다
  }
  if (!ctx.floorKnown && !['waste', 'labor'].includes(trade)) {
    questions.push({ id: 'floor', label: '층수·엘리베이터', shrinkPct: 3 });
    factor *= 1.05; // 층·엘베를 모르면 양중비가 흔들린다 — 구간을 넓힌다
  } else if (ctx.floorKnown) {
    factor *= 0.99;
  }
  q = narrow(q, Math.max(0.45, factor));

  const median = round5(price * q[2]);
  let typicalLow = Math.min(round5(price * q[1]), median);
  let typicalHigh = Math.max(round5(price * q[3]), median);
  let wideLow = Math.min(round5(price * q[0]), typicalLow);
  let wideHigh = Math.max(round5(price * q[4]), typicalHigh);
  typicalLow = Math.max(0, typicalLow);
  wideLow = Math.max(0, wideLow);

  // 신뢰도 — 가짜 %를 만들지 않는다. 등급 + 이유 문장만.
  let level = 'mid';
  let reason = '비슷한 현장 분포로 본 범위예요. 현장 조건이 달라지면 금액도 달라져요.';
  if (trade === 'unclassified') {
    level = 'low';
    reason = '공종이 아직 확정되지 않아 범위가 넓어요. 어떤 공사인지 먼저 정하세요.';
  } else if (ctx.sizeUnknown) {
    level = 'low';
    reason = '규모를 몰라서 범위가 넓어요. 몇 평인지 알면 범위가 좁아져요.';
  } else if (trade === 'demolition' && ['oneDay', 'twoDay'].includes(ctx.durationKind) && Number(ctx.pyung) >= 20) {
    // 저가 라벨 구간(20평+·하루/이틀) — 폐기물 확인 여부와 무관하게 신뢰도 낮음으로
    // 표시한다 (라운드11). 이 구간 실사례 오차가 제일 크다(MAPE 70%대).
    level = 'low';
    reason = ctx.wasteKnown
      ? '이 평수·기간 구간은 지원금을 빼고 적었거나 폐기물이 별도인 저가 사례가 섞여 있어, 실제 금액이 견적보다 훨씬 낮게 나올 수 있어요. 아래쪽 범위를 넓혀 뒀으니 답사 뒤 금액을 다시 보세요.'
      : '지원금을 빼고 적었거나 폐기물이 별도인 저가 사례가 이 구간에 섞여 있어 아래쪽 범위를 넓혔어요. 폐기물까지 맡는지 확인하세요.';
  } else if (trade === 'demolition' && ctx.restorePartialHint) {
    level = 'low';
    reason = '일부만 복구하는 현장으로 보여요. 전부 복구하는 게 맞는지 범위를 다시 확인하세요.';
  } else if (trade === 'demolition' && kind !== 'partial' && !ctx.scopeConfirmed) {
    level = 'low';
    reason = '어디까지 뜯고 복구하는지 아직 몰라서 범위가 넓어요.';
  } else if (trade === 'demolition' && kind !== 'partial' && !ctx.durationKnown) {
    // 범위는 확인됐지만 기간 무응답 — 구간은 넓히고 이유에 드러낸다 (등급은 보통 유지)
    level = 'mid';
    reason = '며칠 걸리는 일인지 아직 몰라서 범위를 넓게 봤어요. 하루인지 며칠인지 알면 좁아져요.';
  } else if (trade === 'demolition' && ctx.scopeConfirmed && ctx.breakingKnown && ctx.placeKnown && ctx.wasteKnown && ctx.floorKnown) {
    level = 'mid';
    reason = '범위·파쇄·장소·폐기물을 확인했어요. 완료 현장 답사이 쌓이면 더 정확해져요.';
  } else if (['waste', 'labor'].includes(trade)) {
    level = 'high';
    reason = trade === 'waste' ? '차량 실비 기준이라 금액이 크게 흔들리지 않아요.' : '사람 수와 일수 기준이라 금액이 크게 흔들리지 않아요.';
  } else if (questions.length === 0) {
    level = 'mid';
    reason = '확인할 조건은 다 확인했어요. 자재 등급·현장 상태에 따라 달라질 수 있어요.';
  }

  return {
    typicalLow,
    typicalHigh,
    wideLow,
    wideHigh,
    median,
    confidence: { level, label: level === 'high' ? '높음' : level === 'low' ? '낮음' : '보통', reason },
    questions,
    basis,
    sample,
  };
}
