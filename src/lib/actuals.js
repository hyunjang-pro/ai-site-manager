// 완료 현장 실측 기록 (라운드31 입력 → 라운드32 집계·내보내기 연결) —
// 발송가 vs 계약·정산가, 식별 답 정답 여부.
// 부모님 최소 입력: 금액 2칸(계약·정산, 발송가는 보낸 견적에서 자동) + 맞음/틀림 버튼.
// 손님 문서에는 절대 나가지 않는다. 가격 계수를 바꾸지 않고 축적만 한다.
export const IDENTIFY_AXES = [
  { id: 'waste', label: '폐기물 맡는지' },
  { id: 'subsidy', label: '지원금 총액/차감' },
  { id: 'baseline', label: '원복 기준선' },
  { id: 'scope', label: '철거 범위' },
  { id: 'duration', label: '걸린 기간' },
];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// 발송가 — 수동 입력이 있으면 그 값, 없으면 마지막으로 보낸 견적 스냅샷 금액.
export function sentPriceOf(c) {
  const manual = num(c?.actuals?.sentMan);
  if (manual) return { man: manual, source: 'manual' };
  const versions = Array.isArray(c?.quoteVersions) ? c.quoteVersions : [];
  const sent = [...versions].reverse().find((v) => v?.sent && num(v.finalPrice || v.clientPrice));
  if (sent) return { man: num(sent.finalPrice || sent.clientPrice), source: 'quoteVersion' };
  return { man: 0, source: '' };
}

// 이 현장에서 실제로 답했던 식별 축만 묻는다 (안 물은 축은 기록 대상 아님).
export function answeredAxes(c) {
  const has = {
    waste: c?.survey?.wasteIncluded === true || c?.survey?.wasteExcluded === true,
    subsidy: ['gross', 'net', 'none'].includes(c?.survey?.subsidyBasis),
    baseline: ['fixture', 'finish'].includes(c?.demolition?.restoreBaseline),
    scope: c?.demolition?.scopeConfirmed === true,
    duration: ['oneDay', 'twoDay', 'multiDay'].includes(c?.demolition?.durationKind),
  };
  return IDENTIFY_AXES.filter((a) => has[a.id]);
}

export function actualsSummary(c) {
  const sentInfo = sentPriceOf(c);
  const sent = sentInfo.man;
  const contract = num(c?.actuals?.contractMan);
  const settled = num(c?.actuals?.settledMan);
  // 수동 발송가 오입력 방어 (라운드32 P2): 계약·정산과 5배 넘게 어긋나는 수동값은
  // 자릿수 실수로 보고 차이율·집계에서 제외한다 (예: 1만 입력 → +44,900% 왜곡 방지).
  const reference = settled || contract;
  const sentSuspicious = sentInfo.source === 'manual' && !!reference
    && (sent < reference / 5 || sent > reference * 5);
  const diff = (to) => (sent && to && !sentSuspicious ? Math.round(((to - sent) / sent) * 1000) / 10 : null);
  const identify = c?.actuals?.identify || {};
  const axes = answeredAxes(c);
  const marked = axes.filter((a) => ['yes', 'no'].includes(identify[a.id]));
  return {
    sentMan: sent,
    sentSource: sentInfo.source,
    sentSuspicious,
    contractMan: contract,
    settledMan: settled,
    contractDiffPct: diff(contract),
    settledDiffPct: diff(settled),
    axesTotal: axes.length,
    axesMarked: marked.length,
    axesCorrect: marked.filter((a) => identify[a.id] === 'yes').length,
    // 실측 루프에 쓸 수 있는 최소 기록인지 (발송가+계약 또는 정산, 오입력 의심 제외)
    usable: !!sent && !!(contract || settled) && !sentSuspicious,
  };
}

// 완료 시점에 실측 입력을 유도할 현장인지 — 정산 완료인데 금액 기록이 없거나
// 답한 식별 축의 맞음/틀림이 남아 있으면 true.
export function needsActuals(c) {
  const done = c?.stage === 'closed' || c?.collection === 'settled';
  if (!done) return false;
  const s = actualsSummary(c);
  return !s.usable || s.axesMarked < s.axesTotal;
}

// 여러 완료 현장의 식별 답 정답률 — 축별 표본수와 함께 (표본 없으면 null).
// 답하지 않은 축에 심어 둔 기록은 집계하지 않는다 (라운드32 P2 오염 방지).
export function identifyAccuracy(cases = []) {
  const out = {};
  for (const axis of IDENTIFY_AXES) {
    let n = 0;
    let correct = 0;
    for (const c of cases || []) {
      if (!answeredAxes(c).some((a) => a.id === axis.id)) continue;
      const v = c?.actuals?.identify?.[axis.id];
      if (v === 'yes' || v === 'no') {
        n += 1;
        if (v === 'yes') correct += 1;
      }
    }
    out[axis.id] = { n, correct, rate: n ? Math.round((correct / n) * 1000) / 10 : null };
  }
  const list = cases || [];
  const usable = list.filter((c) => actualsSummary(c).usable).length;
  const diffs = list
    .map((c) => actualsSummary(c))
    .filter((s) => s.usable && s.settledDiffPct !== null)
    .map((s) => s.settledDiffPct);
  const contractDiffs = list
    .map((c) => actualsSummary(c))
    .filter((s) => s.usable && s.contractDiffPct !== null)
    .map((s) => s.contractDiffPct);
  const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  return {
    axes: out,
    usableCases: usable,
    totalCases: list.length,
    needsInput: list.filter((c) => needsActuals(c)).length,
    settledDiffMeanPct: mean(diffs),
    contractDiffMeanPct: mean(contractDiffs),
  };
}

// 실측 내보내기 (내부 전용 — 손님 문서 아님). 손님 이름·전화는 넣지 않는다.
export function actualsExportText(cases = []) {
  const acc = identifyAccuracy(cases);
  const lines = [
    `[실측 기록] 사용 가능 ${acc.usableCases}건 / 전체 ${acc.totalCases}건 · 입력 필요 ${acc.needsInput}건`,
    `계약가 차이 평균 ${acc.contractDiffMeanPct === null ? '표본 없음' : `${acc.contractDiffMeanPct}%`} · 정산가 차이 평균 ${acc.settledDiffMeanPct === null ? '표본 없음' : `${acc.settledDiffMeanPct}%`}`,
    '식별 답 정답률: ' + IDENTIFY_AXES.map((a) => {
      const x = acc.axes[a.id];
      return `${a.label} ${x.n ? `${x.rate}% (${x.correct}/${x.n})` : '표본 없음'}`;
    }).join(' · '),
    '',
  ];
  for (const c of cases || []) {
    const s = actualsSummary(c);
    if (!s.sentMan && !s.contractMan && !s.settledMan && !s.axesMarked) continue;
    const axesText = answeredAxes(c)
      .map((a) => `${a.label}:${c?.actuals?.identify?.[a.id] === 'yes' ? '맞음' : c?.actuals?.identify?.[a.id] === 'no' ? '틀림' : '미기록'}`)
      .join(' ');
    lines.push(
      `- ${c?.title || '현장'} | 보낸 ${s.sentMan || '-'}만${s.sentSuspicious ? '(오입력 의심)' : ''} · 계약 ${s.contractMan || '-'}만 · 정산 ${s.settledMan || '-'}만`
      + `${s.settledDiffPct !== null ? ` · 정산 차이 ${s.settledDiffPct}%` : ''}${axesText ? ` | ${axesText}` : ''}`
    );
  }
  return lines.join('\n');
}
