// 구간 추정 — "비슷한 현장에서 실제 금액이 우리 견적의 몇 배였나"의 분포로 범위를 만든다.
// ─────────────────────────────────────────────────────────────
// 예전 예상 범위(원가 ×0.96~1.18)는 실제 DB 금액이 안에 드는 비율이 15.7%뿐이었고
// 방향도 반대였다(실제는 견적보다 아래가 많은데 구간은 위로 벌어짐).
// 이제는 실제/예측 비율 분위수로 두 층을 보여준다.
//   자주 나오는 범위 = 견적 × [P25, P75]
//   드문 경우까지 넓힌 범위 = 견적 × [P10, P90]
// 화면 문구는 숫자 약속(몇 곳 중 몇 곳)을 하지 않는다 — 커버리지는 표본·상태에
// 따라 흔들리고, 며칠형처럼 목표에 못 미치는 구간이 남아 있기 때문이다 (라운드34).
// 재보정 (라운드34, interval-coverage-r34.md): 전체철거 102건 식별 완료 가정에서
// 현행 커버리지 보통 49.0% / 넓은 76.5%(목표 50/80)라 전역 대칭 로그확장
// conformal δ(보통 0.028 / 넓은 0.038)를 기간 답이 있는 전체철거 구간에만 얹는다.
// in-sample 50.0/80.4%, 교차적합(5-fold×20) 50.7/80.7%. 점추정 가격은 안 바꾼다.
// 재보정 2차 (라운드36): 며칠형만 기간별 δ를 전역 쪽으로 축소(n/(n+15), n=29)해
// 교체한다 — 며칠형 원시 δ 보통 0.045/넓은 0.103, 전역 0.017/0.031(반올림 후 구간
// 기준 재추정) → 축소 δ 0.036/0.079. 하루·이틀형은 전역 δ 그대로다. 식별 완료
// 102건 in-sample: 전체 보통 51.0→52.0%·넓은 81.4→83.3%, 며칠형 보통 44.8→48.3%·
// 넓은 72.4→79.3%. 교차적합(5-fold×20, δ는 train에서만 추정): 전체 50.0/79.2→
// 50.3/81.8%, 며칠형 45.0/69.8→46.1/79.0%. 며칠형 넓은 폭배율은 1.94→2.11로
// 하루(2.53)·이틀(2.41)보다 여전히 좁다 — 명목 초과 과커버가 아니라 격차 해소다.
// 전체 넓은이 80을 넘는 건 이틀형 과커버(90.9%, n=22) 때문이며 이번 범위 밖이다.
// 며칠형 보통 구간은 교차적합 46.1%로 여전히 목표 아래라 숫자 약속은 계속 안 한다.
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
// 폐기물 별도 식별 완료 조건부 분위수 (재라벨 반영, 2026-12-16) — 전체철거 102건 중
// 저가 산술 식별 15건(폐기물 별도/지원금 차감 추정)의 실제÷폐기물제외예측 비율을
// 전체 식별 분포 쪽으로 n/(n+15) 축소한 값. 저가 절단 표본이라 중앙값이 1보다 낮게
// 나오는 선택편향이 있어 축소를 세게 걸었다. holdout(5-fold×20, 분위수는 train에서만
// 추정)에서 이 조건부 구간은 기존 구간 대비 제외 그룹 Winkler(보통) 0.87→0.72,
// 넓은 구간 폭 log 1.02→0.67로 개선됐고, 포함 그룹은 기존 DURATION_Q가 더 나아
// 조건부는 제외 식별 때만 쓴다. 원자료·검증: ai-site-manager/relabel-apply-2026-12-16.md
const WASTE_EXCLUDED_Q = [0.73, 0.77, 0.92, 1.21, 1.41];
const FIXTURE_Q = [0.5, 0.7, 0.95, 1.3, 1.75]; // 집기만 (라운드29)
const STRUCTURAL_Q = [0.4, 0.6, 0.9, 1.4, 2.0];
// 전역 conformal 재보정 폭 (라운드34) — 기간 답이 있는 전체철거에만 적용한다.
export const CONFORMAL_DELTA = { typical: 0.028, wide: 0.038 };
// 며칠형 전용 축소 δ (라운드36) — 기간별 원시 δ를 전역 쪽으로 n/(n+15) 축소한 값.
// 측정 표본의 며칠형 29건은 전부 폐기물 포함 식별이라, 폐기물 별도 조건부 구간에는
// 적용하지 않는다(전역 δ 유지).
export const CONFORMAL_DELTA_MULTIDAY = { typical: 0.036, wide: 0.079 };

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
  // 식별 완료 = 폐기물 축 답 + (지원금 축이 필요한 현장이면) 지원금 답까지 받은 상태.
  // 저가 혼합 구간 확대·신뢰도 낮음은 "모르는 상태"의 표시라, 답을 받으면 걷어낸다.
  const identificationResolved = !!ctx.wasteKnown && (!ctx.subsidyNeeded || !!ctx.subsidyKnown);
  const wasteExcludedIdentified = identificationResolved && ctx.wasteExcluded === true;
  // 범위를 확인한 마감·뜯기·집기 전용 현장은 전용 분위수가 기간 분위수에 가려지면
  // 안 된다 (라운드34). 기간 답으로 강등된 finish/strip(범위 미확인)은 전체철거
  // 기간 분포가 맞으므로 그대로 둔다.
  // 단 폐기물 별도 식별 완료면 실측 조건부 분위수(15건)가 전용 분위수보다 우선한다
  // (relabel-apply-v350 회귀 — 라운드34에서 확인).
  const dedicatedScopeQ = ctx.scopeConfirmed && ['finish', 'strip', 'fixture'].includes(kind) && !wasteExcludedIdentified;
  let conformal = false;
  if (trade === 'demolition' && DURATION_Q[ctx.durationKind] && !['restore', 'partial', 'structural'].includes(kind) && !dedicatedScopeQ) {
    conformal = true;
    sample = 102;
    if (wasteExcludedIdentified) {
      q = [...WASTE_EXCLUDED_Q];
      basis = '폐기물 별도로 식별된 전체철거 실사례의 실제/예측 비율 (저가 식별 15건, 전체 분포 쪽 축소)';
    } else {
      q = [...DURATION_Q[ctx.durationKind]];
      basis = '기간 성격까지 확인한 전체철거 실사례 102건의 실제/예측 비율';
      // 저가 라벨 노이즈(평당 6만 미만 15건: 전부 20평 이상·2일 이하·서울 12건, 지원금 차감·
      // 폐기물 별도 추정) — 점추정을 그쪽으로 끌어내리지 않고 아래쪽 구간만 넓혀 드러낸다.
      // 폐기물 포함으로 식별이 끝나도 이 확대는 유지한다: 재라벨 holdout에서 확대를
      // 걷어내면 포함 그룹 보통구간 커버리지가 49→43%로 떨어졌다(잔차 하단이 원래 넓음).
      if (['oneDay', 'twoDay'].includes(ctx.durationKind) && Number(ctx.pyung) >= 20) {
        q[0] = +(q[0] * 0.8).toFixed(2);
        q[1] = +(q[1] * 0.9).toFixed(2);
      }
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
  // 순서 고정 (라운드33): 장소→범위→원복 기준선→폐기물→지원금→기간→파쇄.
  // '아직 몰라요'(unknown) 답은 질문을 지우되 구간을 넓힌다(축당 ×1.05, 실측 전
  // 임시값) — 모르는 값을 확정처럼 표시하지 않는다.
  let factor = 1;
  const unknownAxes = ['placeUnknown', 'scopeUnknown', 'baselineUnknown', 'wasteUnknown', 'subsidyUnknown', 'breakingUnknown']
    .filter((k) => ctx[k]).length;
  if (trade === 'demolition' && kind !== 'partial' && kind !== 'fixture') {
    if (!ctx.placeKnown && !ctx.placeUnknown) questions.push({ id: 'place', label: '이 현장은 가게인가요, 사람이 사는 집인가요?', shrinkPct: 8 });
    else if (ctx.placeKnown) factor *= 0.96;
    // 범위 답은 구간 폭을 바꾸지 않는다 — shrinkPct로 좁아진다고 약속하지 않는다 (라운드34)
    if (!ctx.scopeConfirmed && !ctx.scopeUnknown) questions.push({ id: 'scope', label: '어디까지 해드리는 일인가요?', shrinkPct: 0 });
    // 식별 축 분리 (라운드29): 지원금은 상가·원복·저가 구간에서만, 원복 기준선은 복구 확정 때만 묻는다
    if (ctx.restoreBaselineNeeded && !ctx.restoreBaselineKnown && !ctx.baselineUnknown) questions.push({ id: 'restoreBaseline', label: '원래대로 돌려놓을 때, 어디까지 맞춰야 하나요?', shrinkPct: 12 });
    else if (ctx.restoreBaselineKnown) {
      // 원복 기준선 구간 차등 (라운드30): 설비 원위치는 일이 더 커 구간이 위로,
      // 마감 복구는 좁아진다. 가격 계수는 Don 결정 대기라 점추정은 그대로다.
      if (ctx.restoreBaseline === 'fixture') { q = q.map((v) => v * 1.08); factor *= 0.98; }
      else if (ctx.restoreBaseline === 'finish') { q = q.map((v) => v * 0.97); factor *= 0.94; }
      else factor *= 0.96;
    }
    if (!ctx.wasteKnown && !ctx.wasteUnknown) questions.push({ id: 'waste', label: '뜯은 쓰레기(폐기물)는 누가 치우나요?', shrinkPct: 6 });
    else if (ctx.wasteKnown) factor *= 0.97;
    if (ctx.subsidyNeeded && !ctx.subsidyKnown && !ctx.subsidyUnknown) questions.push({ id: 'subsidy', label: '손님이 나라 지원금(점포철거비)을 받을 예정인가요?', shrinkPct: 10 });
    else if (ctx.subsidyKnown && ctx.subsidyNeeded) {
      factor *= 0.97;
      // 지원금 답 구간 차등 (라운드30): 차감 후 금액(net)은 총액 기준 시장 분포보다
      // 아래에 있어 구간을 위로, 총액/없음은 그대로 둔다. 점추정 가격은 바꾸지 않는다.
      // 단 폐기물 별도 식별 완료면 조건부 분위수가 이미 그 분포라 이중 이동 금지
      // (holdout에서 net 이동을 얹은 쪽이 Winkler 악화 — relabel-apply 보고서).
      // 적용 대상(applicable)이 아닌 주거·집기만 답은 구간을 움직이지 않는다 (라운드33 P2-7).
      if (ctx.subsidyBasis === 'net' && !wasteExcludedIdentified) q = q.map((v) => v * 1.12);
    }
    if (!ctx.durationKnown) {
      if (!ctx.durationUnknown) questions.push({ id: 'duration', label: '이 일은 며칠쯤 걸릴 것 같나요? (뜯는 범위와는 별개예요)', shrinkPct: 30 });
      factor *= 1.12; // 기간 무응답·모름 — 구간을 넓히고 신뢰도에 드러낸다 (라운드10)
    } else factor *= 0.9;
    if (!ctx.breakingKnown && !ctx.breakingUnknown) questions.push({ id: 'breaking', label: '콘크리트 벽이나 바닥을 깨야 하나요?', shrinkPct: 8 });
    else if (ctx.breakingKnown) factor *= 0.96;
    factor *= Math.pow(1.05, unknownAxes);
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
  if (wasteExcludedIdentified && DURATION_Q[ctx.durationKind]) {
    // 조건부 분위수는 원비율 분위수라 확인 답 좁힘(factor≈0.77)을 또 얹으면 이중
    // 좁힘이 된다(holdout 커버리지 35/60%로 붕괴). 모르는 축의 확대만 남기고
    // 기본 폭은 holdout에서 커버리지 목표(50/80)에 가장 가까운 1.05를 쓴다.
    let unknownFactor = 1.05 * Math.pow(1.05, unknownAxes);
    if (!ctx.durationKnown) unknownFactor *= 1.12;
    if (ctx.sizeUnknown) unknownFactor *= 1.25;
    if (!ctx.floorKnown) unknownFactor *= 1.05;
    q = narrow(q, unknownFactor);
  } else {
    q = narrow(q, Math.max(0.45, factor));
  }

  const median = round5(price * q[2]);
  let typicalLow = Math.min(round5(price * q[1]), median);
  let typicalHigh = Math.max(round5(price * q[3]), median);
  let wideLow = Math.min(round5(price * q[0]), typicalLow);
  let wideHigh = Math.max(round5(price * q[4]), typicalHigh);
  if (conformal) {
    // δ는 5만 단위 반올림 뒤에 얹는다 — 반올림 전에 얹으면 반올림 폭이 δ와
    // 겹쳐 커버리지가 목표(50/80)를 크게 넘는다(54.9/84.3 실측, 라운드34).
    // 며칠형(폐기물 포함 식별)만 축소 δ로 교체한다 (라운드36, 위 주석 참조).
    const delta = ctx.durationKind === 'multiDay' && !wasteExcludedIdentified
      ? CONFORMAL_DELTA_MULTIDAY
      : CONFORMAL_DELTA;
    typicalLow = Math.round(typicalLow * Math.exp(-delta.typical));
    typicalHigh = Math.round(typicalHigh * Math.exp(delta.typical));
    wideLow = Math.min(Math.round(wideLow * Math.exp(-delta.wide)), typicalLow);
    wideHigh = Math.max(Math.round(wideHigh * Math.exp(delta.wide)), typicalHigh);
  }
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
  } else if (trade === 'demolition' && !identificationResolved && ['oneDay', 'twoDay'].includes(ctx.durationKind) && Number(ctx.pyung) >= 20) {
    // 저가 라벨 구간(20평+·하루/이틀) — 식별이 끝나기 전에는 신뢰도 낮음으로
    // 표시한다 (라운드11). 이 구간 실사례 오차가 제일 크다(MAPE 70%대).
    // 폐기물·지원금 답을 받으면(재라벨 반영) 혼합 이유가 사라져 이 표시는 걷어낸다.
    level = 'low';
    reason = ctx.wasteKnown
      ? '이 평수·기간 구간은 지원금을 빼고 적었거나 폐기물이 별도인 저가 사례가 섞여 있어, 실제 금액이 견적보다 훨씬 낮게 나올 수 있어요. 아래쪽 범위를 넓혀 뒀으니 답사 뒤 금액을 다시 보세요.'
      : '지원금을 빼고 적었거나 폐기물이 별도인 저가 사례가 이 구간에 섞여 있어 아래쪽 범위를 넓혔어요. 폐기물까지 맡는지 확인하세요.';
  } else if (trade === 'demolition' && wasteExcludedIdentified) {
    level = 'mid';
    reason = '폐기물 별도로 확인했어요. 구간은 폐기물 별도 사례 분포로 봤고, 폐기물 처리비는 견적에 들어 있지 않아요.';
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

  // 상태 연동 문구 (라운드34 권고안 3) — 숫자 약속 대신 지금 상태가 범위에
  // 어떤 뜻인지 말한다.
  const notes = [];
  if (questions.some((qq) => qq.id !== 'floor')) {
    notes.push('아직 확인 안 된 조건이 있어 범위가 넓어요. 위 ‘보내기 전 확인할 것’에서 답하면 금액을 더 정확히 볼 수 있어요.');
  }
  if (sample === 0 && !['waste', 'labor'].includes(trade)) {
    notes.push('실사례 표본이 적어 참고 범위로만 보세요.');
  }
  if (trade === 'demolition' && ctx.durationKind === 'multiDay') {
    notes.push('며칠 걸리는 현장은 금액 편차가 커서 범위를 넓게 봤어요.');
  }
  // 라운드46: 계약가 유도 목표 — 점추정 +8%를 보통 범위 안으로 클램프.
  // 비대칭 손실(과소 가중) 측정에서 +5~10%가 적정, 상단 전액은 과했다.
  // 신뢰도 낮음이면 숨긴다. 손님 문서 비노출, 자동 확정 없음.
  const targetPrice = level === 'low' ? null
    : Math.round(Math.max(median, Math.min(typicalHigh, price * 1.08)));
  return {
    notes,
    targetPrice,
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
